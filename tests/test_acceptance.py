"""Recette HTTP réelle contre Spring Boot et SQL Server. Aucun mock ni H2.
Les identifiants aléatoires permettent de relancer les tests sans effacer de données.
"""
import concurrent.futures
import json
import os
import threading
import unittest
import urllib.error
import urllib.parse
import urllib.request
import uuid

BASE = os.getenv('API_URL', 'http://localhost:8080/api')

def request(path, method='GET', body=None, token=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body is not None else None, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=40) as res:
            return res.status, json.load(res)
    except urllib.error.HTTPError as exc:
        return exc.code, json.load(exc)

class Acceptance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        code, admin = request('/auth/login', 'POST', {'email': os.environ['ADMIN_EMAIL'], 'password': os.environ['ADMIN_PASSWORD']})
        assert code == 200, (code, admin)
        cls.admin = admin['token']
        cls.password = 'Recette!9-' + uuid.uuid4().hex
        cls.category = request('/categories')[1][0]['id']
        cls.donor, cls.donor_user = cls.account('DONATEUR')
        cls.other_donor, _ = cls.account('DONATEUR')
        cls.school, cls.school_user = cls.account('BENEFICIAIRE', True)
        cls.other_school, cls.other_school_user = cls.account('BENEFICIAIRE', True)
        cls.pending, cls.pending_user = cls.account('BENEFICIAIRE')

    @classmethod
    def account(cls, role, validated=False):
        uid = uuid.uuid4().hex
        body = {'name': 'Recette ' + uid[:8], 'email': uid + '@example.test', 'password': cls.password, 'role': role}
        if role == 'BENEFICIAIRE':
            body.update(structureName='École recette ' + uid[:8], structureType='ETABLISSEMENT', region='Région recette ' + uid[:8], address='Adresse fictive de recette')
        code, user = request('/auth/register', 'POST', body)
        assert code == 201, (code, user)
        if validated:
            code, result = request(f"/admin/structures/{user['structure_id']}/validate", 'PUT', token=cls.admin)
            assert code == 200, (code, result)
        code, auth = request('/auth/login', 'POST', {'email': body['email'], 'password': cls.password})
        assert code == 200, (code, auth)
        return auth['token'], user

    def call(self, path, method='GET', body=None, token=None, expected=200):
        code, data = request(path, method, body, token)
        self.assertEqual(code, expected, (path, data))
        return data

    def need(self, quantity=100):
        return self.call('/needs', 'POST', {'categoryId': self.category, 'material': '100 cahiers — recette', 'description': 'Scénario de vérification automatique', 'requested': quantity}, self.school, 201)

    def propose(self, need, quantity):
        return self.call('/donations', 'POST', {'needId': need['id'], 'quantity': quantity}, self.donor, 201)

    def accept(self, donation, quantity):
        return self.call(f"/donations/{donation['id']}/accept", 'POST', {'quantity': quantity}, self.admin)

    def logistics(self, donation):
        for kind in ('COLLECTE', 'DISTRIBUTION'):
            d = self.call(f"/donations/{donation['id']}/operations", 'POST', {'type': kind, 'location': 'École de recette', 'scheduledAt': '2026-01-01T10:00:00Z'}, self.admin, 201)
            op = d['operations'][-1]
            d = self.call(f"/donations/{donation['id']}/operations/{op['id']}/complete", 'POST', token=self.admin)
        return d

    def get_need(self, need):
        return self.call(f"/needs/{need['id']}", token=self.school)

    def test_01_scenario_100_cahiers_40_puis_60(self):
        n = self.need()
        for quantity, status in ((40, 'PARTIELLEMENT_SATISFAIT'), (60, 'SATISFAIT')):
            d = self.propose(n, quantity)
            self.accept(d, quantity)
            self.logistics(d)
            result = self.call(f"/donations/{d['id']}/receive", 'POST', {'quantity': quantity}, self.school)
            self.assertEqual(result['status'], 'DISTRIBUE')
            self.assertEqual([e['new_status'] for e in result['events']], ['PROPOSE', 'ACCEPTE', 'EN_COLLECTE', 'DISTRIBUE'])
            self.assertIsNone(result['events'][0]['old_status'])
            self.assertTrue(all(e['created_at'] and e['author_id'] and e['author'] for e in result['events']))
            self.assertEqual(result['receipt'][0]['author_id'], self.school_user['id'])
            self.assertEqual(self.get_need(n)['status'], status)
        final = self.get_need(n)
        self.assertEqual((final['received'], final['reserved'], final['available']), (100, 0, 0))

    def test_02_publication_avant_validation_refusee(self):
        self.call('/needs', 'POST', {'categoryId': self.category, 'material': 'Interdit', 'description': '', 'requested': 10}, self.pending, 403)
        self.assertEqual(self.call('/needs?mine=true', token=self.pending), [])

    def test_03_propositions_ne_reservent_rien(self):
        n = self.need()
        for _ in range(3): self.propose(n, 150)
        current = self.get_need(n)
        self.assertEqual((current['reserved'], current['available'], current['status']), (0, 100, 'EN_ATTENTE'))

    def test_04_exces_refuse_sans_effet_transactionnel(self):
        n = self.need(); d = self.propose(n, 80)
        self.call(f"/donations/{d['id']}/accept", 'POST', {'quantity': 81}, self.admin, 409)
        self.accept(d, 60)
        second = self.propose(n, 60)
        self.call(f"/donations/{second['id']}/accept", 'POST', {'quantity': 41}, self.admin, 409)
        unchanged = self.call(f"/donations/{second['id']}", token=self.admin)
        self.assertEqual(unchanged['status'], 'PROPOSE')
        self.assertIsNone(unchanged['accepted']); self.assertEqual(len(unchanged['events']), 1)
        self.assertEqual(self.get_need(n)['reserved'], 60)
        self.assertEqual(self.get_need(n)['status'], 'EN_ATTENTE')

    def test_05_reception_partielle_libere_reliquat(self):
        n = self.need(); d = self.propose(n, 100); self.accept(d, 100); self.logistics(d)
        self.call(f"/donations/{d['id']}/receive", 'POST', {'quantity': 40}, self.school)
        current = self.get_need(n)
        self.assertEqual((current['received'], current['reserved'], current['available']), (40, 0, 60))
        second = self.propose(n, 100); self.accept(second, 60)
        self.assertEqual(self.get_need(n)['available'], 0)

    def test_06_double_confirmation_refusee(self):
        n = self.need(); d = self.propose(n, 40); self.accept(d, 40); self.logistics(d)
        self.call(f"/donations/{d['id']}/receive", 'POST', {'quantity': 40}, self.school)
        self.call(f"/donations/{d['id']}/receive", 'POST', {'quantity': 40}, self.school, 409)
        result = self.call(f"/donations/{d['id']}", token=self.admin)
        self.assertEqual(len(result['receipt']), 1); self.assertEqual(len(result['events']), 4)
        self.assertEqual(self.get_need(n)['received'], 40)

    def test_07_autre_structure_et_roles_refuses(self):
        n = self.need(); d = self.propose(n, 40); self.accept(d, 40); self.logistics(d)
        self.call(f"/donations/{d['id']}/receive", 'POST', {'quantity': 40}, self.other_school, 403)
        self.call(f"/donations/{d['id']}/receive", 'POST', {'quantity': 40}, self.admin, 403)
        self.call(f"/donations/{d['id']}", token=self.other_donor, expected=403)
        self.call(f"/donations/{d['id']}", token=self.other_school, expected=403)
        self.call(f"/donations/{d['id']}/accept", 'POST', {'quantity': 1}, self.donor, 403)
        self.assertNotIn(d['id'], [x['id'] for x in self.call('/donations', token=self.other_school)])
        self.assertEqual(self.get_need(n)['received'], 0)

    def test_08_quantites_invalides_et_reception_trop_grande(self):
        n = self.need(); d = self.propose(n, 40); self.accept(d, 40); self.logistics(d)
        for q in (0, -1, 1000001):
            self.call('/donations', 'POST', {'needId': n['id'], 'quantity': q}, self.donor, 400)
            self.call(f"/donations/{d['id']}/receive", 'POST', {'quantity': q}, self.school, 400)
        self.call(f"/donations/{d['id']}/receive", 'POST', {'quantity': 41}, self.school, 409)
        self.assertEqual(self.get_need(n)['reserved'], 40)

    def race(self, jobs):
        barrier = threading.Barrier(len(jobs))
        def run(job):
            barrier.wait(timeout=10)
            return request(*job)
        with concurrent.futures.ThreadPoolExecutor(max_workers=len(jobs)) as pool:
            return list(pool.map(run, jobs))

    def test_09_acceptations_concurrentes_ne_depassent_pas_100(self):
        for _ in range(3):
            n = self.need(); ds = [self.propose(n, 70) for _ in range(2)]
            results = self.race([(f"/donations/{d['id']}/accept", 'POST', {'quantity': 70}, self.admin) for d in ds])
            self.assertEqual(sorted(c for c, _ in results), [200, 409], results)
            self.assertEqual((self.get_need(n)['reserved'], self.get_need(n)['available']), (70, 30))
            histories = [self.call(f"/donations/{d['id']}", token=self.admin) for d in ds]
            self.assertEqual(sorted(len(d['events']) for d in histories), [1, 2])

    def test_10_acceptations_concurrentes_complementaires(self):
        n = self.need(); ds = [self.propose(n, q) for q in (40, 60)]
        results = self.race([(f"/donations/{d['id']}/accept", 'POST', {'quantity': d['proposed']}, self.admin) for d in ds])
        self.assertEqual([c for c, _ in results], [200, 200], results)
        self.assertEqual(self.get_need(n)['reserved'], 100)

    def test_11_double_reception_concurrente(self):
        n = self.need(); d = self.propose(n, 100); self.accept(d, 100); self.logistics(d)
        job = (f"/donations/{d['id']}/receive", 'POST', {'quantity': 40}, self.school)
        results = self.race([job, job])
        self.assertEqual(sorted(c for c, _ in results), [200, 409], results)
        current = self.get_need(n)
        self.assertEqual((current['received'], current['reserved'], current['available']), (40, 0, 60))

    def test_12_admin_interne_et_controle_acces(self):
        self.call('/auth/register', 'POST', {'name': 'Intrus', 'email': uuid.uuid4().hex + '@example.test', 'password': self.password, 'role': 'ADMIN'}, expected=400)
        self.call('/admin/users', expected=401)
        self.call('/admin/users', token=self.donor, expected=403)
        self.call('/donations', 'POST', {'needId': self.need()['id'], 'quantity': 1}, self.school, 403)
        self.call('/me', 'PUT', {'name': 'Intrus', 'phone': '', 'role': 'ADMIN'}, self.donor, 400)

    def test_13_desactivation_revoque_sessions(self):
        token, user = self.account('DONATEUR')
        self.call(f"/admin/users/{user['id']}/access", 'PUT', {'active': False}, self.admin)
        self.call('/me', token=token, expected=401)
        self.call('/auth/login', 'POST', {'email': user['email'], 'password': self.password}, expected=401)
        self.call(f"/admin/users/{user['id']}/access", 'PUT', {'active': True}, self.admin)
        self.call('/me', token=token, expected=401)
        self.call('/auth/login', 'POST', {'email': user['email'], 'password': self.password})

    def test_14_profil_mot_de_passe_et_deconnexion(self):
        token, user = self.account('DONATEUR')
        updated = self.call('/me', 'PUT', {'name': 'Nom modifié', 'phone': '+212600000000'}, token)
        self.assertEqual(updated['name'], 'Nom modifié'); self.assertNotIn('password_hash', updated)
        new = 'NewPassword!9-' + uuid.uuid4().hex
        self.call('/me/password', 'PUT', {'currentPassword': self.password, 'newPassword': new}, token)
        self.call('/me', token=token, expected=401)
        self.call('/auth/login', 'POST', {'email': user['email'], 'password': self.password}, expected=401)
        auth = self.call('/auth/login', 'POST', {'email': user['email'], 'password': new})
        self.call('/logout', 'POST', token=auth['token'])
        self.call('/me', token=auth['token'], expected=401)

    def test_15_filtres_et_statistiques(self):
        n = self.need()
        query = urllib.parse.urlencode({'categoryId': self.category, 'region': self.school_user['region']})
        result = self.call('/needs?' + query)
        self.assertIn(n['id'], [r['id'] for r in result])
        self.assertTrue(all(r['category_id'] == self.category and r['region'] == self.school_user['region'] for r in result))
        mine = self.call('/needs?mine=true', token=self.school)
        dashboard = self.call('/dashboard', token=self.school)
        self.assertEqual(dashboard['totals']['received'], sum(r['received'] for r in mine))
        self.assertEqual(dashboard['totals']['needs'], len(mine))
        self.assertTrue(all(row['label'] == self.school_user['structure_name'] for row in dashboard['structure_name']))

    def test_16_ordre_logistique_et_operation_unique(self):
        n = self.need(); d = self.propose(n, 40)
        self.call(f"/donations/{d['id']}/receive", 'POST', {'quantity': 40}, self.school, 409)
        self.accept(d, 40)
        self.call(f"/donations/{d['id']}/accept", 'POST', {'quantity': 40}, self.admin, 409)
        d = self.logistics(d)
        self.call(f"/donations/{d['id']}/operations/{d['operations'][0]['id']}/complete", 'POST', token=self.admin, expected=409)
        self.assertEqual(len(d['events']), 3)

if __name__ == '__main__':
    unittest.main(verbosity=2)
