# Rapport de recette — 6 décembre 2026

## Environnement réellement utilisé

Windows / Docker Desktop, conteneurs Linux ; Spring Boot 3.5.14, Java 17, React 19.3.1, Vite 8.4.1. **Microsoft SQL Server 2022, version 16.0.4315.2** vérifiée par `SERVERPROPERTY('ProductVersion')`. Migrations Flyway V1, V2 et V3 appliquées avec succès. Aucun moteur de substitution.

## Vérifications exécutées

| Vérification | Résultat |
|---|---|
| `docker compose config --quiet` | Réussi |
| Construction Docker API (`mvn verify`) et frontend | Réussie |
| `docker compose up -d --build --wait` | Base et API saines, site disponible sur localhost:8080 |
| `./scripts/test.ps1` | **16 tests réussis**, 29,131 secondes |
| `npm run test:e2e` | **4 parcours réussis**, 55,3 secondes |
| `npm run build` | Build de production React réussi |
| `npm run format:check` | Réussi |
| `npm audit --omit=dev --audit-level=high` | 0 vulnérabilité signalée dans les dépendances de production au moment du test |
| `git diff --check` | Réussi |
| Contrôle SQL après parcours | Aucun disponible négatif, aucune réception dépassant le demandé, aucune réception dupliquée |

`mvn verify` constitue ici une vérification de compilation/packaging ; les tests fonctionnels et de concurrence sont exécutés par la suite HTTP contre SQL Server. Il n’y a pas de test H2 ni de résultat unitaire inventé.

## Recette HTTP sur SQL Server isolé

Le projet Compose `madrassa-recette` dispose de son propre conteneur SQL Server et volume. Le script `tests/test_acceptance.py` lance les requêtes et vérifie les états retournés par l’API après commit.

| Test | Comportement constaté |
|---|---|
| 01 — 100 cahiers, 40 puis 60 | 40 reçus → partiellement satisfait ; 100 reçus → satisfait ; 4 événements signés par don |
| 02 — Structure non validée | Publication refusée avec 403 ; aucun besoin créé |
| 03 — Propositions | 3 propositions de 150 sur un besoin de 100 ; disponible toujours 100, réservé 0 |
| 04 — Excès et effets transactionnels | Dépassement du proposé ou disponible : 409 ; statut, quantité acceptée et historique inchangés |
| 05 — Réception partielle | 100 acceptés, 40 reçus ; reliquat de 60 libéré et réservable |
| 06 — Double confirmation | Deuxième confirmation : 409 ; une seule réception et quatre événements |
| 07 — Propriété et rôles | Autre école, autre donateur, admin qui tente une réception, donateur qui tente une acceptation : refus |
| 08 — Quantités invalides | 0, négatif et hors borne : 400 ; reçu supérieur à accepté : 409 |
| 09 — Deux acceptations simultanées de 70 | Sur 100 disponibles : une 200, une 409 ; réservé 70, disponible 30 ; test répété 3 fois |
| 10 — Acceptations simultanées de 40 et 60 | Les deux réussissent ; total réservé 100 |
| 11 — Deux réceptions simultanées | Une 200 et une 409 ; quantité reçue comptée une seule fois |
| 12 — Administrateur interne | Inscription ADMIN et tentative de modifier son rôle refusées ; routes admin protégées |
| 13 — Désactivation | Session immédiatement inutilisable ; réactivation ne ressuscite pas l’ancien jeton |
| 14 — Profil et mot de passe | Mise à jour réussie ; changement révoque sessions et ancien mot de passe ; déconnexion effective |
| 15 — Filtres et tableaux de bord | Catégorie/région correctes ; sommes et portée bénéficiaire cohérentes |
| 16 — Ordre logistique | Réception prématurée, nouvelle acceptation et double réalisation refusées |

Les requêtes concurrentes sont déclenchées par une barrière `threading.Barrier`, depuis des threads et connexions HTTP distincts. Ce sont des tests de concurrence réelle sur la base, pas des séquences de requêtes ni une simulation de verrou.

## Vérifications navigateur

Chromium via Playwright 1.65.2 : ordinateur **1440 × 1000**, mobile **Pixel 7 émulé**. Les deux parcours suivants ont réussi sur chacun des formats :

1. Accueil chargé, filtre par région, absence de débordement horizontal de page, inscription donateur, connexion, modification de profil, absence d’exception JavaScript.
2. Inscription bénéficiaire ; bouton de publication désactivé avant validation ; validation par l’administrateur ; publication de 100 cahiers ; proposition/acceptation/collecte/distribution/réception de 40, puis de 60 ; vérification des deux statuts et absence d’exception JavaScript.

La première exécution a détecté une association de libellé ambiguë sur le sélecteur d’opération. Le composant de champ utilise désormais un `id` et un `htmlFor` explicites. La suite complète a ensuite été relancée : **4/4 réussis**. L’affichage des dates ISO avec décalage horaire a également été pris en compte avant la validation finale.

Le navigateur intégré n’a pas pu être utilisé à cause d’une erreur de configuration de l’outil (`sandboxPolicy` absent). La vérification a été effectuée avec Chromium local en remplacement. Safari, Firefox, appareils physiques, tests de charge et audit de sécurité externe n’ont pas été exécutés. L’émulation mobile n’est pas présentée comme un test sur téléphone réel.

Les captures partageables de l’accueil et de chaque réception sont dans [`docs/captures/recette/`](captures/recette/). Les traces d’échec et les captures brutes locales ne sont pas versionnées. Les parcours UI ajoutent des comptes/écoles fictifs distincts à chaque exécution et peuvent être rejoués sans effacer la base.

## Reproduction

Depuis la racine : `./scripts/test.ps1`. Avec le site démarré, depuis `frontend` : `npm ci`, `npx playwright install chromium`, puis `npm run test:e2e`. Les secrets sont lus depuis `.env`, jamais inscrits dans les tests ou le rapport.
