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
| Statistiques | Son activité uniquement | Sa structure | Globales |

La consultation et les filtres sont publics. Aucun formulaire n’attribue le rôle administrateur. La gestion des accès ne désactive pas les administrateurs internes.

## Évolution fonctionnelle — V4

La migration V4 ajoute les états de validation des structures, l’état de publication des besoins, les motifs d’événements, la clé de confirmation des dons et `action_events`. V1–V3 ne sont pas modifiées. Les colonnes nouvelles reçoivent des valeurs compatibles avec les données présentes ; la vue `need_summary` est rafraîchie pour exposer `publication_state`. Le calcul des réservations continue de retenir uniquement `ACCEPTE` et `EN_COLLECTE`. Les contraintes de statut/quantité acceptée ont été remplacées en découvrant leurs noms générés par SQL Server.

La proposition, la modification/archivage du besoin, le refus, l’annulation et toutes les mutations logistiques prennent le verrou du besoin avant toute décision. Cela sérialise aussi proposition contre archivage et modification de quantité contre acceptation. Le contrôle de doublon logistique est réalisé sous ce verrou partagé par toutes les instances de l’API. L’index `(donation_id,type)` accélère ce contrôle ; aucune opération historique n’est supprimée et aucun index unique n’est imposé à d’éventuels doublons hérités. Une seconde réalisation d’un même type est également refusée.

Le journal `action_events` est écrit dans la transaction métier : actions sur les besoins, catégories, structures et dons, avec auteur/date et motif. Les événements d’accès existants sont conservés et réunis avec ce journal pour l’administration. Le journal des statuts du don reste distinct pour préserver sa sémantique et ses quatre transitions principales.

Le frontend conserve React et ses composants/styles. `UI.jsx` mutualise les formulaires et dialogues ; `business.jsx` porte le récapitulatif des dons, les structures, l’éditeur de besoin et les tableaux de bord. La navigation est définie par rôle. Une barrière de restauration de session précède le rendu des pages ; chaque navigation et reprise après connexion est contrôlée. Les réponses d’API d’une session devenue obsolète sont rejetées et les états privés sont réinitialisés à la déconnexion. Les routes locales utilisent des fragments (`#needs`, `#donations`, etc.) sans nouvelle dépendance de routage.

Extensions au périmètre initial : refus/annulation motivés, archivage/modification, nouvelle demande de validation, reprogrammation et audit transversal. L’annulation d’un don accepté est limitée à l’administration avant collecte réelle ; après prise en charge, le cycle logistique et la réception doivent clôturer le don. Les changements d’identité d’une structure déjà validée sont bloqués. Aucun paiement, retour logistique, messagerie ni suppression physique n’est ajouté.
