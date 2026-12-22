# S06-interieurs-chaleureux : des intérieurs de chalet habités, au coin du feu

- **Backlog** : B40 (demande du propriétaire, 22/12/2026), B05, B04 · **Pilier** : P2, P5 · **Taille** : L
- **Statut** : livré (relecture et captures jugées par le directeur ; pas de QA indépendante)

## Problème joueur
Le propriétaire a fourni une image de référence et demande : « Je veux que les intérieurs ressemblent plus à ça ».
Aujourd'hui (`review/vues/T16/ordinateur/interieur-chalet-nuit.jpg`), les pièces sont des boîtes unies à arêtes vives,
éclairées à plat, presque vides, et le HUD de ski (vitesse, mini-carte, freestyle, boussole) couvre l'image.

## La référence, décrite
Salle commune de ferme, le soir, en grand angle depuis l'entrée. Ce qui fait l'image :
1. **Composition** : au fond, au centre, une grande cheminée allumée. À sa gauche un sapin illuminé avec des paquets ; à
   droite une très longue table dressée qui fuit vers le feu ; au premier plan à gauche un vaisselier.
2. **Lumière** : le feu est la source principale. Il éclaire le sol devant lui en une longue traînée brillante et laisse
   les coins dans l'ombre. Puis des points chauds : bougies, guirlandes. Une seule note froide : le bleu de la nuit
   dans la fenêtre. Fort contraste, tout le reste est ambre et brun.
3. **Matières** : enduit crème irrégulier, mur du fond en moellons, poutres sombres et serrées avec une poutre maîtresse,
   grandes dalles d'ardoise à joints, un peu brillantes, chêne ciré.
4. **Vie** : assiettes, verres, bouteilles, bougeoirs, chemin de table, branches de sapin, couronnes de papier, chaises
   paillées à barreaux, couronne au mur, jouet au sol, rideaux à plis.

On vise cette **ambiance**, pas une copie : chaque logement garde ses variantes tirées de sa graine.

## État actuel
`src/game/rooms.ts` : `Room` (instances par atome et matière), `shell`, `chalet()` (l. 466), `apt()`, `studio()`,
`bar()`. `src/game/interiors.ts` : `lightRoom` (3 lumières ponctuelles sans ombre, une lumière de surface pour la
fenêtre), `interiorFrame` (feu). Rendu : AgX, N8AO, bloom (seuil 2,4), étalonnage (`render.ts:227-284`).

## Comportement attendu
### A. Fond commun
- **Formes** : nouveaux atomes propres aux intérieurs (sans toucher aux atomes du monde extérieur) : boîte à arêtes
  arrondies (~1 cm), profils tournés (pied, bougeoir, bouteille, verre, assiette), hotte en tronc de pyramide, rideau à
  plis, branche de sapin. Le mobilier de `apt`, `studio`, `chalet` et `bar` les utilise.
- **Matières** : enduit irrégulier, moellons, dalles d'ardoise à joints avec rugosité variable (la lumière du feu s'y
  étire), bois ciré, paille tressée, lin. Textures procédurales ou déjà présentes dans `public/assets` ; aucun
  téléchargement, aucune dépendance.
- **Lumière** : le feu porte des **ombres** (une seule lumière à ombres, carte calculée à l'entrée puis figée ; désactivée
  en réglage bas et sur tactile si le coût le demande). Halo chaud du feu et des ampoules par le bloom. Le vacillement
  reste (`R.fires`). Fenêtre bleutée la nuit. De jour, la pièce reste chaude mais la fenêtre domine.
- **Flammes** : remplacer les cônes par des flammes crédibles (panneaux à texture procédurale animée), lit de braises.

### B. Chalet : la salle commune de la référence
- Pièce agrandie si nécessaire (jusqu'à 7 × 9 m), hauteur 2,6 à 2,8 m. Les cinq éléments de la composition ci-dessus,
  dans leurs places relatives (en miroir selon la graine) : cheminée à hotte d'enduit et linteau de bois guirlandé, mur
  du fond en pierre, poutres serrées et poutre maîtresse portant une guirlande, longue table dressée pour 6 à 10 avec
  chaises paillées, vaisselier garni d'assiettes, fenêtre à embrasure profonde et rideaux, couronne au mur, suspension.
- **Sapin et paquets : dans tous les chalets.** Il y en a peu, et c'est la pièce de la référence. Variantes par graine :
  couleur des décorations, des paquets et des couronnes de papier, nombre de couverts, côté, jouet au sol, essence du
  bois, coin lecture (fauteuil et peau de mouton) si la place le permet.
- **À l'apparition, le joueur voit la composition** : feu, sapin et table dans le cadre, sans un pas.

### C. Appartements, studios, bar d'après-ski
- Mêmes matières, même lumière chaude, plafond à poutres ou lambris, objets de vie sur les tables, rideaux à plis,
  bougies ou guirlande. `apt` : petit poêle ou cheminée quand la graine le permet. `bar` : cheminée ou poêle, tables
  avec bougies, guirlandes ; il est aujourd'hui presque noir la nuit (planche T16 2/2), il doit être lisible.

### D. Confort (B05, B04)
- À l'intérieur : vitesse, altitude, boussole, mini-carte, freestyle, figure, commandes de ski et pastilles d'état du
  ski sont masquées (classe sur `body`), sur ordinateur et téléphone. Restent le nom du lieu, l'invite d'action, et sur
  téléphone le joystick et le bouton. Le contrat d'identifiants du HUD est respecté ; tout revient à la sortie.
- Le nom du lieu s'affiche en petit, en haut ou en bas à gauche, sur une ligne, et s'efface après 3 s environ.
- « Sortir » n'est pas proposé pendant les 0,6 premières secondes : E puis E ne ressort plus.

## Hors périmètre
Commerces, hall, local à skis, bureaux et postes de contrôle (→ B41), sauf ce dont ils héritent sans régression.
Personnages dans les pièces. Fenêtres peintes vues de l'extérieur.

## Critères d'acceptation
1. Captures d'un chalet à 21 h dès l'apparition, sans bouger, en 1600 × 1067 et 844 × 390 : feu, sapin, table dressée,
   poutres et fenêtre visibles ; aucun élément du HUD de ski.
2. Côte à côte avec la référence, le directeur reconnaît l'ambiance (composition, lumière, matières, vie).
3. Les variantes : trois chalets de graines différentes se distinguent.
4. Toutes les pièces passent le contrôle existant (`checkRoom` : apparition libre, actions atteignables, sol ≥ 0,45).
5. Appels de dessin à l'intérieur ≤ 120 sur ordinateur (Moyenne) et ≤ 90 sur tactile ; triangles ≤ 600 000 et ≤ 250 000.
   Construction de la pièce ≤ 400 ms en rendu logiciel hors capture du monde, compilation comprise dans `warmInteriors`.
6. Entrer et sortir 10 fois ne fait pas croître `renderer.info.memory` (géométries et textures) après la 2ᵉ entrée.
7. E deux fois en moins de 0,6 s : on reste à l'intérieur. Après 0,6 s, près de la porte : on sort.
8. HUD : éléments de ski masqués à l'intérieur, rétablis à la sortie, sur les trois formats.

## Non-régression
`interieurs`, `sorties`, `hud`, `boot`, `save`, `telephone`, `mobile`. Aucun tirage du générateur partagé, aucun nouvel
élément dans les sauvegardes, aucune dépendance. Si `interieurs.spec.ts` fixe un nombre lié à l'ancien éclairage (trois
lampes allumées), l'adapter en l'expliquant, sans l'assouplir.

## Réalisation
### Fichiers (`val-des-sapins/web/`)
- **Créés** : `src/game/room-kit.ts` (textures et matières procédurales, atomes propres aux intérieurs, fusion par
  matière, flammes), `src/game/room-decor.ts` (cheminée, poêle, sapin, paquets, table dressée, vaisselier, rideaux,
  poutres, moellons…), `tests/interieurs-chaleur.spec.ts`.
- **Modifiés** : `rooms.ts` (chalet, `apt`, `studio` et `bar` refaits), `interiors.ts` (lumière, ombres, étalonnage, délai
  de sortie, champ, préchauffage), `render.ts` (plafond de luminosité réglable, inchangé pour le monde), `hud.ts`,
  `touch.ts`, `hud.css`, `boot.ts` (`interiorInfo` pour les tests), `tests/interieurs.spec.ts`.
- Captures : `review/vues/S06/`. Ni dépendance, ni sauvegarde, ni atome du monde (`assembly.ts`) modifiés.

### Choix
- Le mobilier est fondu en un maillage par matière à l'entrée ; rameaux et ampoules sont instanciés.
- Une seule lumière à ombres (le feu, sinon la lampe la plus forte), carte figée après l'entrée. Pas d'ombres sur
  tactile ni en réglage bas ; les ampoules y sont dessinées plus grosses, faute de halo.
- Étalonnage et bloom propres à ces quatre pièces, rétablis à la sortie. Les autres pièces gardent leur éclairage, sans
  ombres portées.
- Champ horizontal limité à 100° : sur téléphone couché, le feu et la table restent lisibles.
- `warmInteriors` dessine deux petites images dans une cible du même format que la chaîne de rendu : `compile()` seul
  préparait des variantes d'écran jamais utilisées. Plus aucun programme n'est compilé à la première image.
- `interieurs.spec.ts`, ligne « nuit » : 5 lampes au lieu de 3, dont une seule à ombres ; la fenêtre, éteinte avant, a une
  lueur bleue bornée à 0,5.

### Mesures (critère 5, maximum relevé par type ; ordinateur en Moyenne, tactile en Basse)
| | appels | image d'entrée, ombres comprises | triangles | construction |
|---|---|---|---|---|
| Chalet, ordinateur (18 portes) | 24 | 90 | 282 081 | 129 ms |
| Deux-pièces, ordinateur (20) | 26 | 110 | 84 185 | 23 ms |
| Studio, ordinateur (20) | 26 | 110 | 123 528 | 14 ms |
| Bar, ordinateur (20) | 25 | 103 | 252 232 | 48 ms |
| Chalet, tactile (porte simulée) | 24 | 24 | 213 489 | 130 ms |
| Bar, tactile | 25 | 25 | 233 532 | 37 ms |

Ces appels comptent la pièce seule, sans les passes plein écran du post-traitement. Mémoire : constante sur 10 entrées
pour les quatre types (chalet : 496 géométries, 224 textures).

### Tests (code final)
`typecheck` sans erreur · `boot` 2 passed (1.2m) · `save` 6 passed (1.6m) · `sorties` 1 passed (4.7m) · `hud` 4 passed (5.7m)
· `telephone` 1 passed (41.4s) · `mobile` 1 passed (22.1s) · `interieurs` 1 passed (4.5m) · `interieurs-chaleur` 4 passed
(22.4m). `checkRoom` : 348 pièces, aucun échec, sol accessible ≥ 0,95. `views`, `perf` et la suite complète : non lancés.

### Limites et points ouverts
- **Aucun chalet n'existe sur tactile.** `buildings.ts` n'y garde que les 90 plus grands bâtiments, et les chalets sont les
  plus petits (état antérieur à S06). La capture 844 × 390 et les mesures tactiles du chalet passent par la porte d'un
  studio : un joueur sur téléphone ne peut pas encore entrer dans un chalet. À trancher par le directeur (génération du
  monde, hors de cette fiche).
- **De jour, la fenêtre du chalet ne domine pas** : elle est petite et latérale, le feu reste la source principale.
- Critères 1 à 3 : jugés à l'œil sur les captures, sans test automatique.
- Le nouveau test n'a pas été joué sur l'ancien code, qui n'a pas `interiorInfo` : l'échec « avant » n'est pas démontré.
- `interieurs-chaleur` dure 22 min en rendu logiciel.
- Détails : couronne sombre la nuit, verres un peu laiteux, trait très fin dans l'enduit au-dessus de certaines fenêtres,
  studio et deux-pièces plus simples que le chalet.
