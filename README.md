# MadrassaSolidarité

Prototype fonctionnel du PFA de **Mohamed Amine Bensserrar**, filière 5IIR–DDSI, encadrante proposée : **Dr Samiya Qanoune**. Il centralise les besoins scolaires et suit les dons jusqu’à leur réception.

**Spring Boot 3.5.14 / Java 17 · React 19 · SQL Server 2022 · Docker Compose.** Interface française sur ordinateur et téléphone.

![Explorer les besoins — première refonte visuelle](docs/captures/refonte/ordinateur-ouvert.png)

Cette branche **`feature/refonte-ui`** contient la première refonte visuelle. La version initiale reste disponible sur **`feature/prototype`**, sans modification. Voir [les changements, les captures et la recette de la refonte](docs/REFONTE-UI.md).

## Références et décisions

Lecture intégrale du sujet officiel (4 pages) et du cahier des charges (7 pages), diagrammes de cas d’utilisation, classes, séquence et activité compris. Le sujet officiel fixe les cinq modules ; le cahier des charges précise RG1–RG6 et la stack. Aucun désaccord fonctionnel bloquant. La validation pédagogique de l’architecture mentionnée dans les PDF reste du ressort de l’encadrante ; elle n’est pas assimilée à une demande d’arrêt de votre développement autorisé.

Le statut du besoin est calculé sur les réceptions, jamais sur les propositions ou réservations. Une acceptation explicite supérieure au disponible est refusée (409), pour que l’administrateur choisisse consciemment une quantité partielle. Le verrou SQL Server du besoin est partagé par tous les chemins qui modifient les réservations et réceptions.

Les migrations sont gérées par Flyway avec son module SQL Server, conformément à la [documentation Spring Boot](https://docs.spring.io/spring-boot/3.5/how-to/data-initialization.html). JDBC rend les verrous et transactions T-SQL explicites, sans cache ORM. La base Developer est destinée à la démonstration et aux tests.

## Démarrage (PowerShell)

Prérequis : Git et Docker Desktop démarré en mode conteneurs Linux, architecture x86-64, environ 6 Go de mémoire disponibles pour Docker (8 Go conseillés pour lancer démonstration et recette simultanément). Java, Maven et Node ne sont pas nécessaires au lancement Docker.

```powershell
git clone --branch feature/refonte-ui https://github.com/aminebenserrar/madrassa-solidarite.git
cd madrassa-solidarite
./scripts/init-env.ps1
docker compose up -d --build --wait
```

Dans le dossier déjà fourni, commencer directement par `./scripts/init-env.ps1`. Ce script conserve un `.env` existant. Si la stratégie PowerShell le bloque : `powershell -ExecutionPolicy Bypass -File ./scripts/init-env.ps1` (uniquement pour cette invocation).

Ouvrir **http://localhost:8080**. Le premier téléchargement et la première compilation prennent quelques minutes. La base et les migrations sont initialisées automatiquement. Le seul port publié est celui du site sur `127.0.0.1` ; SQL Server et l’API restent dans le réseau Docker.

Sous Linux/macOS : copier `.env.example` en `.env`, remplacer les trois mots de passe d’exemple par des secrets distincts de 12 à 64 caractères, puis lancer la même commande Docker. Le secret SQL doit respecter la complexité SQL Server. Un Mac ARM exige un environnement x86-64 compatible avec SQL Server ; ce cas n’a pas été testé.

## Comptes fictifs

Les secrets générés sont dans **`.env`**, ignoré par Git. Les comptes sont créés une seule fois : modifier `.env` ne change pas les mots de passe déjà en base. Utiliser ensuite **Mon profil → Sécurité du compte**.

| Adresse | Rôle | Mot de passe |
|---|---|---|
| `admin@madrassa.local` (ou `ADMIN_EMAIL`) | Administrateur interne | `ADMIN_PASSWORD` |
| `donateur@madrassa.local` | Donatrice Salma | `DEMO_PASSWORD` |
| `ecole@madrassa.local` | École Atlas, validée | `DEMO_PASSWORD` |
| `association@madrassa.local` | Association validée | `DEMO_PASSWORD` |
| `souss@madrassa.local` | École Tifaouine, validée | `DEMO_PASSWORD` |
| `attente@madrassa.local` | École Les Oliviers, non validée | `DEMO_PASSWORD` |

Six besoins initiaux couvrent cahiers, livres, ordinateurs, mobilier, cartables et géométrie. `DEMO_ENABLED=false` désactive cette insertion sur une nouvelle base. L’administrateur est créé par configuration interne ; l’inscription publique ne propose jamais ce rôle.

## Présenter le scénario des 100 cahiers

1. Comme `ecole@madrassa.local`, ouvrir **Mes besoins** : **Cahiers 96 pages** demande 100 articles. Pour recommencer un scénario terminé, publier un nouveau besoin de 100 cahiers.
2. Comme donateur, ouvrir **Faire un don**, choisir le besoin, saisir **40**, vérifier le récapitulatif puis confirmer la proposition. La proposition apparaît dans **Mes dons**, sans réserver de quantité.
3. Comme administrateur, ouvrir le don dans **Gestion des dons** et accepter **40**. Le besoin reste « En attente », avec 40 réservés.
4. Dans **Gestion des dons**, ouvrir le don, puis **Planifier une opération** : sélectionner **Collecte**, saisir lieu et date, enregistrer, puis **Marquer réalisée**. Le don devient « En cours de collecte ». Planifier ensuite la **Distribution** et la marquer réalisée.
5. Comme école destinataire, ouvrir **Dons reçus et en cours**, puis le don et **Confirmer définitivement** la réception de **40**. Le don devient « Distribué » et le besoin « Partiellement satisfait ».
6. Refaire ces étapes avec **60**. Le besoin devient « Satisfait » : 100 reçus, zéro réservé, zéro disponible. Chaque don a quatre événements signés et une réception unique.
7. Montrer les statistiques par catégorie, région et établissement. Le tableau de bord d’un bénéficiaire porte uniquement sur sa structure.

L’administrateur valide les écoles, désactive/réactive les comptes et ajoute des catégories dans les espaces **Gestion des structures**, **Gestion des utilisateurs** et **Gestion des catégories**. Les donateurs voient leurs dons, les structures leurs dons entrants. Chaque utilisateur peut modifier son nom, téléphone et mot de passe.

## Tests reproductibles

### Recette et intégration SQL Server

```powershell
./scripts/test.ps1
```

Équivalent multiplateforme :

```sh
docker compose -p madrassa-recette --profile test up -d --build api --wait
docker compose -p madrassa-recette --profile test run --rm tests
```

Le projet `madrassa-recette` possède **son propre conteneur SQL Server, volume et réseau**, distincts de la démonstration. Aucun H2, SQLite ou mock. Python s’exécute dans Docker, appelle la vraie API et vérifie les états persistés. Les comptes de test sont uniques, sans suppression de données. Les requêtes concurrentes sont synchronisées par une barrière et utilisent des connexions distinctes.

La suite couvre 40+60, la publication avant validation, les propositions sans réservation, les dépassements sans effets transactionnels, les réceptions partielles, la double confirmation, la propriété/rôle, les quantités invalides, la concurrence, la révocation des sessions, les profils, mots de passe, filtres et statistiques. Voir [le rapport de recette](docs/RECETTE.md).

### Tests de l’interface

Le prototype Docker doit être démarré avec `DEMO_ENABLED=true`. Node.js 22.12+ est nécessaire pour ces tests locaux. Ils créent des données **fictives supplémentaires** dans la base de démonstration.

```powershell
cd frontend
npm ci
npx playwright install chromium
npm run test:e2e
```

Huit parcours sont exécutés sur ordinateur et mobile (16 tests) : consultation/inscription/profil ; inscription d’école et cycle des dons 40+60 ; filtres et position du tableau ; navigation publique et reprise après connexion ; erreur de chargement et récupération ; autorisations/session ; validation corrigée et archivage ; récapitulatif, refus et annulation. Les captures historiques de la refonte sont dans `docs/captures/refonte/`, les captures de recette partageables dans `docs/captures/recette/`, et le rapport local dans `frontend/playwright-report/`. Les traces locales sont ignorées par Git ; une trace peut contenir des données d’authentification.

### Compilation et développement

```powershell
docker compose build api web
cd frontend
npm ci
npm run build
npm run format:check
```

L’image API exécute `mvn verify`. Cette commande seule ne lance pas la recette métier HTTP/SQL Server. Pour développer React : `npm run dev`, puis http://localhost:5173 ; le proxy redirige l’API vers Docker sur le port 8080.

## Règles et choix d’implémentation

- Un don répond à un besoin unique. Une structure indépendante peut avoir plusieurs utilisateurs ; l’inscription crée son premier compte, sans workflow d’ajout de collaborateurs dans le prototype.
- `disponible = demandé − reçu − réservé`. Seuls les dons acceptés/en collecte restent réservés. Une réception clôture le don et libère le reliquat.
- La vue SQL `need_summary` calcule les statuts : zéro reçu → en attente ; réception partielle → partiellement satisfait ; quantité atteinte → satisfait.
- L’acceptation et la réception prennent `UPDLOCK,HOLDLOCK` sur le même besoin, puis vérifient et écrivent dans une seule transaction Spring. Aucun verrou Java local. La réception a aussi une contrainte `UNIQUE(donation_id)`.
- Selon le diagramme d’activité, la collecte et la remise précèdent la confirmation. **Marquer réalisée** pour la collecte représente son démarrage effectif et déclenche « En cours de collecte ». Une distribution réalisée est exigée avant réception. Une opération peut être réalisée plus tôt que prévu ; les deux dates sont conservées.
- BCrypt hache les mots de passe. Les jetons aléatoires de 256 bits sont stockés sous forme SHA-256 en base, expirent après 8 heures et sont révocables. Le navigateur conserve le jeton dans `sessionStorage`. Chaque requête vérifie le compte actif. L’API utilise Bearer sans cookie implicite, donc CSRF est désactivé. Les requêtes JDBC sont paramétrées.
- Les dates sont UTC en base, locales à l’affichage. Les quantités sont des entiers entre 1 et 1 000 000. Les statistiques distinguent quantités reçues et réservées.
- Carte, notifications, recommandations, reçus et application mobile native sont hors périmètre, conformément aux options des PDF.

Voir [l’architecture](docs/ARCHITECTURE.md) et [les routes REST](docs/API.md).

## Structure du dépôt

```text
backend/     Spring Boot, sécurité, transactions et migrations Flyway
frontend/    React, styles responsive, Nginx et tests Playwright
tests/       Recette HTTP sur SQL Server, dont concurrence
scripts/     Secrets et lancement de recette
docs/        Architecture, API, rapport de tests et captures
compose.yaml Base, initialisation, API, interface et tests
```

## Exploitation locale et limites

```powershell
docker compose ps
docker compose logs --tail 100 api
docker compose down
docker compose -p madrassa-recette down
```

Ces arrêts conservent les données. Ne pas ajouter `-v` pour conserver les volumes. Changer `WEB_PORT` dans `.env` si nécessaire. Ne jamais publier `.env`, les traces ou des sauvegardes SQL contenant des comptes.

SQL Server **Developer**, le compte SQL `sa` et le certificat de développement sont réservés à ce prototype local. Avant une mise en production : compte SQL à privilèges minimaux, TLS vérifié, limitation des tentatives de connexion, sauvegardes, gestion des secrets et supervision. Pagination, gros volumes et bootstrap multi-instance demandent un durcissement supplémentaire. La récupération du mot de passe par e-mail reste hors périmètre. L’annulation motivée est désormais une extension contrôlée, avant collecte uniquement.

Le rapport académique final, les diapositives de soutenance et la validation formelle par l’encadrante ne sont pas présentés comme réalisés. Le code, le guide de démonstration, la documentation et les preuves de recette constituent le livrable logiciel demandé.

## GitHub

Dépôt privé : https://github.com/aminebenserrar/madrassa-solidarite · refonte **`feature/refonte-ui`**, version initiale **`feature/prototype`**. Un dépôt local isolé a été créé dans `madrasati` : le dépôt parent qui pointait vers un autre projet n’a pas été modifié. Chaque étape est commitée et poussée sans force push, avec vérification du SHA distant.

## Améliorations de la logique fonctionnelle — 17 décembre 2026

L’accueil est public. Chaque compte connecté dispose d’un menu propre à son rôle. « Faire un don » demande au visiteur de se connecter ; le donateur y voit seulement les besoins publiés avec du disponible, puis prépare et confirme sa proposition. La quantité disponible est relue avant confirmation. Son tableau de bord porte exclusivement sur ses contributions.

Le bénéficiaire dispose de **Ma structure**, **Mes besoins**, **Publier un besoin** et **Dons reçus et en cours**. Une demande refusée affiche son motif et peut être corrigée puis soumise de nouveau. Un besoin peut être modifié ou archivé dans les limites des dons existants. L’administration dispose d’espaces distincts pour utilisateurs, structures, besoins, dons, logistique, catégories et historique.

Les refus et annulations sont motivés et historisés. Le donateur peut annuler une proposition ; l’administrateur peut également annuler un don accepté avant collecte effective, ce qui libère sa réservation. La reprogrammation logistique conserve les dates prévues/réelles et sa trace. La réception n’est proposée à l’école qu’après remise effective.

Ces ajouts sont des extensions explicites au cycle initial, sans changement de stack ni refonte graphique. Voir les règles et limites dans [l’architecture](docs/ARCHITECTURE.md), les routes dans [l’API](docs/API.md) et les résultats réels dans [le rapport fonctionnel](docs/AMELIORATIONS-FONCTIONNELLES.md).

Recette isolée complète (nouveau volume conservé après usage) :

```powershell
$env:WEB_PORT='8081'
docker compose -p madrassa-functional up -d --build --wait
docker compose -p madrassa-functional --profile test run --rm tests
$env:WEB_URL='http://localhost:8081'
cd frontend
npm run test:e2e
```

Les tests utilisent de vrais comptes et une vraie base SQL Server. `DEMO_ENABLED=true` fournit les comptes de démonstration attendus par les anciens parcours UI. L’application normale ne remplace jamais une réponse API par des données simulées. Les données déjà présentes sont conservées par V4.
