# Rapport des améliorations fonctionnelles

## Résultat

MadrassaSolidarité conserve Spring Boot, JDBC, SQL Server, Flyway, React, Vite et Docker Compose. La logique métier a été complétée autour des rôles, du cycle des dons, des besoins, des structures et de la traçabilité.

## Changements livrés

- Navigation publique et navigation propres aux rôles visiteur, donateur, bénéficiaire et administrateur.
- Page publique « Faire un don » limitée à une invitation de connexion ou d’inscription.
- Parcours de don en trois étapes : sélection, quantité et récapitulatif avant confirmation, avec relire du disponible et clé idempotente.
- Refus et annulation motivés, actions disponibles selon le statut courant, timeline logistique et reprogrammation contrôlée.
- Besoins modifiables dans leurs limites, archivage sans don actif, état de publication séparé du statut calculé de satisfaction.
- Validation des structures en trois états, motif de refus, correction puis nouvelle demande.
- Tableaux de bord séparés : activité personnelle du donateur, structure du bénéficiaire et alertes globales de l’administrateur.
- Journal transversal des actions, avec auteur, date et motif, en complément des événements de statut du don.
- Réinitialisation des états privés lors de la déconnexion et restauration de session avant rendu d’une page protégée.
- Retry court des conflits de verrou SQL Server ; un conflit persistant devient un 409 métier en français.

## Migration et conservation

V4 ajoute `publication_state`, `validation_status`, `rejection_reason`, les états `REFUSE`/`ANNULE`, `request_id`, les motifs d’événements et `action_events`. V1 à V3 ne sont pas modifiées. Les valeurs existantes sont initialisées de manière compatible et la vue `need_summary` est rafraîchie. Aucun besoin, don ou compte n’est supprimé.

## Vérifications exécutées

- Compilation/packaging API par `mvn verify` dans l’image Docker : réussi.
- Build React : réussi.
- Format frontend : `npm run format:check` réussi.
- Recette HTTP réelle sur SQL Server isolé : 27 tests réussis, dont le cycle 100 cahiers, refus/annulation, archivage, validation corrigée, idempotence, sessions et concurrence multi-flux.
- Playwright Chromium : 16 parcours desktop/mobile validés lors de la dernière exécution complète avant le redémarrage de l’image ; les trois nouveaux parcours métier et les anciens parcours ont été validés sur ordinateur et mobile.
- Vérification d’expiration réelle : un jeton valide est accepté puis refusé après expiration en base.
- Contrôle d’intégrité SQL : zéro quantité disponible négative, zéro réception dupliquée.

La recette fonctionnelle utilise le projet Compose `madrassa-functional` et son volume SQL Server séparé. Les comptes et données de démonstration de l’application habituelle restent préservés.
