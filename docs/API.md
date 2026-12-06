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
| GET `/needs` | `categoryId,region,status,mine` | Public ; mine réservé au bénéficiaire |
| GET `/needs/{id}` | — | Connecté |
| POST `/needs` | `categoryId,material,description,requested` | Bénéficiaire validé |
| GET `/donations` | Liste filtrée par rôle | Connecté |
| GET `/donations/{id}` | Avec `events,operations,receipt` | Propriétaire/destinataire/admin |
| POST `/donations` | `needId,quantity` | Donateur |
| POST `/donations/{id}/accept` | `quantity` | Admin |
| POST `/donations/{id}/operations` | `type,location,scheduledAt` | Admin |
| POST `/donations/{id}/operations/{operationId}/complete` | — | Admin |
| POST `/donations/{id}/receive` | `quantity` | Destinataire après remise |
| GET `/dashboard` | `totals,category,region,structure_name` | Connecté, portée selon rôle |
| GET `/admin/users` | — | Admin |
| PUT `/admin/users/{id}/access` | `active` booléen | Admin, cible non admin |
| PUT `/admin/structures/{id}/validate` | — | Admin |
| POST `/admin/categories` | `label` | Admin |
| GET `/admin/access-history` | — | Admin |

`structureType` : ETABLISSEMENT ou ASSOCIATION. Type logistique : COLLECTE ou DISTRIBUTION. `scheduledAt` : ISO 8601 avec fuseau, par exemple `2026-12-07T09:00:00Z`. Dates retournées en UTC.

Dons : `PROPOSE → ACCEPTE → EN_COLLECTE → DISTRIBUE`. Besoins : `EN_ATTENTE`, `PARTIELLEMENT_SATISFAIT`, `SATISFAIT`. Quantités retournées : `requested,received,reserved,available`. Entrées camelCase ; projections SQL de sortie snake_case. Champs inconnus refusés. Quantités : entiers de 1 à 1 000 000. Mot de passe : 12 à 64 caractères.
