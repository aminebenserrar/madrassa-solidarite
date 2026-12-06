# Architecture et modèle relationnel

```mermaid
flowchart LR
    U[Navigateur] -->|HTTP local :8080| W[React et Nginx]
    W -->|/api et Bearer| A[Spring Boot / Security]
    A -->|JDBC et transactions| DB[(SQL Server 2022)]
    F[Flyway au démarrage] --> DB
```

`Accounts` gère comptes et sessions, `Needs` les publications et catégories, `Donations` les transactions et la logistique, `Dashboard` les statistiques. `Security` recontrôle les jetons et comptes actifs. `Db` encapsule JDBC. Les DTO sont des records Jakarta Validation ; les erreurs métier restent en français sans révéler SQL ni secrets.

```mermaid
erDiagram
    STRUCTURES ||--o{ USERS : rattache
    STRUCTURES ||--o{ NEEDS : publie
    CATEGORIES ||--o{ NEEDS : classe
    USERS ||--o{ DONATIONS : propose
    NEEDS ||--o{ DONATIONS : recoit
    DONATIONS ||--o{ OPERATIONS : planifie
    DONATIONS ||--o| RECEIPTS : cloture
    DONATIONS ||--|{ DONATION_EVENTS : trace
    USERS ||--o{ DONATION_EVENTS : signe
    USERS ||--o{ RECEIPTS : confirme
    USERS ||--o{ SESSIONS : authentifie
    USERS ||--o{ ACCESS_EVENTS : administre
```

`users.structure_id` est obligatoire uniquement pour les bénéficiaires. `receipts.donation_id` est unique. Les clés étrangères maintiennent les relations du diagramme UML. Le statut des besoins est dérivé, non stocké.

## Transaction de réservation

1. Vérifier le rôle ; retrouver le besoin immuable du don.
2. Verrouiller le besoin avec `SELECT ... WITH (UPDLOCK,HOLDLOCK)`.
3. Relire le don et vérifier qu’il est proposé.
4. Lire le disponible sous le même verrou.
5. Vérifier `0 < accepté ≤ proposé` et `accepté ≤ disponible`.
6. Mettre à jour quantité et statut ensemble, ajouter l’événement signé.
7. Commit ; toute exception annule les écritures.

Une transaction concurrente sur le même besoin attend puis relit le disponible après commit. La réception prend le même verrou avant ses contrôles, l’écriture unique et le passage à distribué. L’ordre de verrouillage besoin puis don est identique sur tous les chemins de mutation.

## Autorisations

| Action | Donateur | Bénéficiaire | Admin |
|---|---|---|---|
| Gérer son profil | Oui | Oui | Oui |
| Publier un besoin | Non | Structure validée | Non |
| Proposer un don | Oui | Non | Non |
| Lire le détail du don | Son don | Sa structure | Tous |
| Accepter et organiser | Non | Non | Oui |
| Confirmer réception | Non | Destinataire uniquement | Non |
| Valider et gérer accès | Non | Non | Oui |
| Statistiques | Globales agrégées | Sa structure | Globales |

La consultation et les filtres sont publics. Aucun formulaire n’attribue le rôle administrateur. La gestion des accès ne désactive pas les administrateurs internes.
