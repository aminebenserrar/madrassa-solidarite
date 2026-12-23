# Première refonte visuelle — 7 décembre 2026

## Base de travail et périmètre

Branche `feature/refonte-ui` créée depuis `feature/prototype` au commit `3f7827c2c89468b590349bc33d692c656a66b79b`. L’arbre de travail était propre. Le remote vérifié est `https://github.com/aminebenserrar/madrassa-solidarite.git`. La branche initiale est conservée pour comparaison.

Modifications limitées au frontend, aux tests Playwright et à la documentation. Aucun changement de contrat REST, de migration, de donnée métier initiale ni de règle de réservation/réception. Les tests de parcours continuent à créer leurs propres données fictives.

## Comportements livrés

- Page « Besoins des écoles » : titre, recherche, bouton Filtres et compteur ; tableau unique Matériel / Statut / Réception ; lien principal sur le nom du matériel, icône Lucide et chevron ; statut avec point coloré et progression fondée sur les quantités réellement reçues.
- Le composant `NeedsExplorer` utilise les données réelles de `/api/needs` et `/api/categories`. Recherche, filtres et sélection d’école opèrent sur cette collection déjà chargée, sans modifier l’API. Ce choix convient au volume du prototype ; un volume important nécessiterait pagination et recherche serveur.
- Filtres fermés initialement, valeurs provisoires séparées des valeurs appliquées. Appliquer actualise et ferme. Réinitialiser vide les trois filtres immédiatement en conservant la recherche. Le bouton affiche leur nombre. Fermeture par clic extérieur ou Échap ; focus sur le premier champ à l’ouverture et retour au bouton avec Échap.
- Panneau positionné en absolu au-dessus du tableau : aucune ligne supplémentaire ni déplacement du tableau à l’ouverture. Sur mobile, sa largeur est contenue dans le viewport.
- Navigation permanente dans l’ordre Accueil / Explorer les besoins / Faire un don / Écoles / Mes dons. Accueil reprend la bannière d’accueil existante. Faire un don ouvre la sélection puis le formulaire existant. Écoles regroupe les établissements/associations ayant des besoins et ouvre leurs besoins. Mes dons demande la connexion si nécessaire puis reprend l’historique. Une connexion depuis un détail reprend ce même besoin.
- Tableau de bord, suivi des dons entrants, administration, profil et permissions conservés. Palette bleu nuit/vert sauge, boutons et formulaires harmonisés. Menu repliable sur mobile ; lignes empilées sans défilement horizontal de page.
- États de chargement, absence de résultats et erreur avec action Réessayer.

## Vérifications réellement exécutées

| Vérification | Résultat |
|---|---|
| `npm run build` | Réussi, build Vite de production |
| `npm run format:check` | Réussi |
| `docker compose up -d --build --wait` | Réussi, prototype accessible sur localhost:8080 |
| `npm run test:e2e` | **10 tests réussis**, environ 1 min 30 |
| `git diff --check` | Réussi |

Les cinq parcours suivants sont exécutés chacun sur Chromium ordinateur (1440 × 1000) et Pixel 7 émulé :

1. Consultation, filtre par région, inscription donateur, connexion, modification du profil et absence d’exception JavaScript.
2. Inscription d’une structure, publication bloquée avant validation, validation admin, publication de 100 cahiers, dons de 40 et 60 avec acceptation/collecte/distribution/réception, statuts partiellement satisfait puis satisfait. Les vérifications métier du prototype ont été conservées.
3. Filtres catégorie/région/statut seuls et combinés comparés aux données retournées par l’API ; compteur ; application ; réinitialisation conservant la recherche ; absence de résultats ; fermeture par Échap/clic extérieur ; focus ; **écart vertical du haut du tableau à l’ouverture : 0 px** ; panneau dans les limites horizontales de l’écran.
4. Les cinq entrées du menu dans l’ordre demandé ; accueil ; sélection d’un don ; reprise de son formulaire après connexion ; établissements et filtrage par école ; historique après connexion via Mes dons.
5. Indisponibilité réseau simulée uniquement pour vérifier le message d’erreur, puis nouvelle tentative réussie avec l’API réelle. Les autres tests utilisent l’API et SQL Server sans données simulées.

Les captures ci-dessous ont été produites par les tests et examinées visuellement. Leurs écoles, quantités et compteurs proviennent de la base locale ; ils ne reproduisent donc pas artificiellement les trois lignes d’exemple de la maquette.

## Captures du rendu réel

- [Ordinateur — filtres fermés](captures/refonte/ordinateur-ferme.png)
- [Ordinateur — filtres ouverts](captures/refonte/ordinateur-ouvert.png)
- [Mobile — filtres fermés](captures/refonte/mobile-ferme.png)
- [Mobile — filtres ouverts](captures/refonte/mobile-ouvert.png)

## Limites de vérification

Le navigateur intégré reste bloqué par une erreur de configuration de l’outil (`sandboxPolicy` absent). Chromium local via Playwright a été utilisé en remplacement. Aucun test sur téléphone physique, Safari ou Firefox n’a été exécuté. Les 16 tests d’intégration API du prototype n’ont pas été relancés pour cette modification exclusivement frontend ; leur précédent résultat reste documenté dans `RECETTE.md`. Le parcours métier complet a bien été réexécuté deux fois via l’interface et la vraie base SQL Server.

## Lancer et tester

Depuis la racine de la branche :

```powershell
docker compose up -d --build --wait
```

Ouvrir http://localhost:8080. Sur un nouveau clone, lancer d’abord `./scripts/init-env.ps1`. Les comptes et secrets existants restent ceux du prototype.

```powershell
cd frontend
npm ci
npx playwright install chromium
npm run build
npm run test:e2e
```
