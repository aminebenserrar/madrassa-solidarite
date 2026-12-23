# API REST

Base : `http://localhost:8080/api`. JSON UTF-8, `Authorization: Bearer <token>`. Erreur : `{"message":"Explication en français"}`. Codes : 400 formulaire invalide, 401 session absente/invalide, 403 accès interdit, 404 absent, 409 conflit métier. Création : 201 ; autres succès : 200.

| Méthode / route | Corps / paramètres | Autorisation |
|---|---|---|
| POST `/auth/register` | `name,email,password,role` ; structure : `structureName,structureType,region,address` | Public, DONATEUR ou BENEFICIAIRE |
| POST `/auth/login` | `email,password` → `token,user` | Public |
| POST `/logout` | — | Connecté |
| GET `/me` | — | Profil courant |
| PUT `/me` | `name,phone` | Profil courant |
| PUT `/me/password` | `currentPassword,newPassword` | Profil courant ; révoque ses sessions |
| GET `/categories` | — | Public |
| GET `/regions` | — | Public |
| GET `/needs` | `categoryId,region,status,mine,all,availableOnly` | Public (publiés seulement) ; mine : bénéficiaire, all : admin, archives comprises |
| GET `/needs/{id}` | — | Public si publié ; propriétaire/admin si archivé |
| POST `/needs` | `categoryId,material,description,requested` | Bénéficiaire validé |
| GET `/donations` | Liste filtrée par rôle | Connecté |
| GET `/donations/{id}` | Avec `need,events,operations,receipt` | Propriétaire/destinataire/admin |
| POST `/donations` | `needId,quantity,requestId?` | Donateur ; besoin publié et disponible > 0 |
| POST `/donations/{id}/accept` | `quantity` | Admin |
| POST `/donations/{id}/operations` | `type,location,scheduledAt` | Admin |
| POST `/donations/{id}/operations/{operationId}/complete` | — | Admin |
| POST `/donations/{id}/receive` | `quantity` | Destinataire après remise |
| GET `/dashboard` | Donateur : `totals` personnels ; autres : `totals,category,region,structure_name` ; admin : `attention` en plus | Connecté, portée selon rôle |
| GET `/admin/users` | — | Admin |
| PUT `/admin/users/{id}/access` | `active` booléen | Admin, cible non admin |
| PUT `/admin/structures/{id}/validate` | — | Admin |
| POST `/admin/categories` | `label` | Admin |
| GET `/admin/access-history` | — | Admin |

`structureType` : ETABLISSEMENT ou ASSOCIATION. Type logistique : COLLECTE ou DISTRIBUTION. `scheduledAt` : ISO 8601 avec fuseau, par exemple `2026-12-07T09:00:00Z`. Dates retournées en UTC.

Dons : `PROPOSE → ACCEPTE → EN_COLLECTE → DISTRIBUE`, avec sorties `REFUSE` et `ANNULE`. Besoins : `EN_ATTENTE`, `PARTIELLEMENT_SATISFAIT`, `SATISFAIT`. Quantités retournées : `requested,received,reserved,available`. Entrées camelCase ; projections SQL de sortie snake_case. Champs inconnus refusés. Quantités : entiers de 1 à 1 000 000. Mot de passe : 12 à 64 caractères.

## Extensions fonctionnelles du 17 décembre 2026

| Méthode / route | Corps / paramètres | Autorisation et règles |
|---|---|---|
| GET `/structures` | — | Public : id, nom, type et région des structures validées uniquement |
| GET `/me/structure` | — | Bénéficiaire, sa structure et le motif de refus éventuel |
| PUT `/me/structure` | `name,type,region,address` | Bénéficiaire, structure non validée uniquement |
| POST `/me/structure/resubmit` | — | Bénéficiaire, demande refusée → en attente |
| GET `/admin/structures` | — | Admin, toutes les demandes |
| PUT `/admin/structures/{id}/reject` | `reason` obligatoire, 1–1000 caractères non blancs | Admin, demande en attente |
| PUT `/needs/{id}` | `categoryId,material,description,requested` | Propriétaire bénéficiaire/admin ; publié, quantité ≥ reçu + réservé |
| POST `/needs/{id}/archive` | — | Propriétaire/admin ; aucun don PROPOSE, ACCEPTE ou EN_COLLECTE |
| POST `/donations/{id}/reject` | `reason` obligatoire | Admin ; PROPOSE → REFUSE |
| POST `/donations/{id}/cancel` | `reason` obligatoire | Donateur propriétaire : PROPOSE ; admin : PROPOSE ou ACCEPTE avant collecte effective |
| PUT `/donations/{id}/operations/{operationId}` | `type,location,scheduledAt` | Admin ; opération non réalisée, don actif, type immuable |

La validation d’une structure n’est possible que depuis `EN_ATTENTE`. `validation_status` vaut `EN_ATTENTE`, `VALIDEE` ou `REFUSEE` ; `validated` est conservé pour compatibilité et une contrainte impose leur cohérence. Le motif est effacé lors d’une nouvelle demande mais conservé dans l’audit.

`publication_state` (`PUBLIE` ou `ARCHIVE`) est indépendant du statut de satisfaction. Une archive reste consultable par son propriétaire et l’administration. Un donateur garde l’accès au détail et à l’historique de ses dons, même si le besoin associé est archivé. Matériel et catégorie ne changent plus après la première proposition ; description et quantité restent modifiables dans les limites métier.

Une proposition supérieure au disponible reste autorisée lorsque celui-ci est strictement positif. `requestId` est une clé de confirmation de 36 caractères (UUID généré par le navigateur), unique par donateur : rejouer le même corps renvoie le même don, un corps différent renvoie 409. L’absence de clé reste compatible avec les clients existants. La clé ne réserve pas de quantité.

Planification : collecte seulement en `ACCEPTE`, distribution seulement en `EN_COLLECTE`. Une seule opération de chaque type peut être créée via l’API, y compris en concurrence. Une opération réalisée ne peut être reprogrammée. La réalisation avant la date prévue reste autorisée. Une réception définitive unique clôture le don et libère le reliquat. L’annulation administrative après collecte est interdite ; aucun retour de matériel fictif n’est créé.

`GET /admin/access-history` réunit les anciens événements d’accès et les nouvelles actions (`entity_type`, `entity_id`, `action`, `reason`, `author`, `created_at`). Les identifiants historiques d’accès sont négatifs dans cette projection afin de rester distincts des nouveaux identifiants d’audit. Les événements de statut des dons restent disponibles dans `events`, avec `reason` pour les refus/annulations.

Totaux donateur : `proposals`, `accepted` (acceptés au moins une fois), `rejected`, `cancelled`, `ongoing`, `completed`, `received`. Totaux bénéficiaire/admin : métriques existantes plus `incoming`. Alertes admin : `structures`, `proposals`, `collections` (sans collecte planifiée), `distributions` (remise non réalisée), `receipts` (remise réalisée, réception non confirmée).
