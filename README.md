# MadrassaSolidarité

Prototype PFA de Mohamed Amine Bensserrar. API Spring Boot / Java 17, React, SQL Server 2022 et Docker Compose.

## Références et décisions

Lecture intégrale du sujet officiel (4 pages) et du cahier des charges (7 pages), diagrammes de cas d’utilisation, classes, séquence et activité compris. Le sujet officiel fixe les cinq modules ; le cahier des charges précise RG1–RG6 et la stack. Aucun désaccord fonctionnel bloquant. La validation pédagogique de l’architecture mentionnée dans les PDF reste du ressort de l’encadrante ; elle n’est pas assimilée à une demande d’arrêt de votre développement autorisé.

Le statut du besoin sera calculé sur les réceptions, jamais sur les propositions ou réservations. Une acceptation explicite supérieure au disponible sera refusée (409), pour que l’administrateur choisisse consciemment une quantité partielle. Le verrou SQL Server du besoin sera partagé par tous les chemins qui modifient les réservations et réceptions.

Les migrations sont gérées par Flyway avec son module SQL Server, conformément à la [documentation Spring Boot](https://docs.spring.io/spring-boot/3.5/how-to/data-initialization.html). JDBC rend les verrous et transactions T-SQL explicites, sans cache ORM. La base Developer est destinée à la démonstration et aux tests.

## Démarrage (PowerShell)

```powershell
./scripts/init-env.ps1
docker compose up -d --build --wait
```

Les instructions complètes et le rapport de recette seront ajoutés à l’étape 6.
