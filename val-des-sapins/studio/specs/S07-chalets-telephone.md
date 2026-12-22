# S07-chalets-telephone · Des chalets où entrer sur téléphone

- **Statut** : livré, 17 chalets (relecture et tests ciblés du directeur ; pas de QA indépendante)
- **Backlog** : B43
- **Piliers** : P2, P5
- **Taille** : S (cycle allégé : un réalisateur, relecture par le directeur)

## Problème (mesuré le 22/12, commit `6821f73`)
`buildPlagneBuildings` (`web/src/game/buildings.ts:545`) place les bâtiments du plus grand au plus petit et s'arrête à 90
sur tactile, 150 sur ordinateur. Les chalets sont les plus petits : 18 sur ordinateur (tous avec une porte, 17 près de
Plagne 1800, 1 près de Plagne Villages), **0 sur tactile**. Le chalet, pièce la plus réussie de S06, est invisible au
téléphone.

## Règle
Sur tactile, après les 90 bâtiments, on ajoute **les mêmes chalets que sur ordinateur, au même endroit** (18), et aucun
autre bâtiment. Sur ordinateur, rien ne change.

- Même position, même taille, même orientation, même porte que sur ordinateur. Le plus simple : poursuivre la même boucle
  jusqu'au rang 150, en comptant les autres bâtiments sans les construire.
- Les 90 premiers bâtiments tactiles gardent position, commerces, étages et terrasses.
- Si le budget n'est pas tenu avec 18, en garder moins, les plus proches de Plagne 1800 d'abord, 8 au minimum, et le dire.

## Cas limites
- Les bâtiments comptés sans être construits ne posent ni obstacle, ni zone sans arbres, ni commerce.
- Vérifier ce qui dépend du nombre ou de l'ordre des bâtiments et des portes : missions, sauvegarde, personnages,
  lampadaires, navigation des pisteurs. Aucun changement de sauvegarde.
- Aucun arbre, rocher, lampadaire ou personnage dans un chalet ajouté ni devant sa porte.

## Critères d'acceptation
1. Tactile : 18 chalets, chacun avec une porte, positions et dimensions égales à celles de l'ordinateur (écart < 0,01 m).
2. Ordinateur : bâtiments, portes et obstacles inchangés (158 bâtiments, 469 obstacles).
3. Tactile : les 98 entrées actuelles de `BUILDINGS` sont inchangées (type, position, taille, étages, commerces).
4. Tactile, qualité Moyenne : au plus 400 appels de dessin à Plagne Centre (365 avant) et devant les 18 chalets
   (mesurés avant, sans chalet : 297 à 381 sur 5 d'entre eux). Triangles : hausse d'au plus 5 % à chaque point.
5. Tactile, 844 × 390 : on arrive devant un chalet, « Entrer » s'affiche, on entre par le bouton, on ressort devant la
   porte. Joué sur 3 chalets au moins, dont un par le vrai bouton tactile.
6. Temps de chargement tactile : hausse d'au plus 5 % (médiane de 3 mesures avant et après).

## Hors périmètre
Nouvelle pièce, plan de chalet différent (B44), caméra à la sortie (B22).

## Réalisation

### Décision du directeur : 17 chalets
La première version posait les 18 chalets, mais deux vues face à une porte passaient au-dessus de 400 appels à cause d'eux :
151 (377 → 414) et 152 (396 → 407). Corrections :
- **`NEAR.lateCost = 2`** (`assembly.ts`) : près d'un chalet détaillé, deux bâtiments éloignés de plus restent en version
  simple. Le 152 redescend à 373 et les triangles baissent à la plupart des points.
- **Le chalet 151 reste propre à l'ordinateur** (`LATE_SKIP`, `buildings.ts`) : seul dans son secteur, il ne partage ses
  matières avec aucun voisin. Alléger ses ombres ne suffisait pas (405). C'est la règle prévue par la fiche (8 au minimum).

### Résultat par critère
| Critère | Résultat |
|---|---|
| 1. 18 chalets, une porte chacun | **17 sur 18**, règle de repli de la fiche. x, z, orientation, dimensions, `top`, `y0` et portes égaux à ceux de l'ordinateur (écart < 0,01 m) |
| 2. Ordinateur inchangé | **Tenu.** 158 bâtiments, 469 obstacles ; portes, arbres, lampadaires et personnages identiques aussi |
| 3. Les 98 entrées du téléphone | **Tenu.** Identiques, comme leurs portes, terrasses, clients et commerçants |
| 4. Appels et triangles | **Tenu** au point de mesure de la fiche (393 appels et +0,9 % au plus ; Plagne Centre 374). Face à la porte : aucune vue sous 400 ne passe au-dessus ; trois vues dépassaient déjà (145 : 407 → 432, 148 : 401 → 414, 149 : 487 → 503) |
| 5. Entrer et ressortir | **Tenu.** 3 chalets au vrai bouton tactile ; les 17 seuils sont atteints à ski en simulation |
| 6. Chargement | **Pas de hausse visible, mais mesure bruitée** : voir plus bas |

### Fichiers
- `web/src/game/buildings.ts` : la boucle va jusqu'au rang 150 sur tactile ; au-delà de 90, seuls les chalets sont construits.
  Les autres réservent leur emprise et leurs commerces le temps de la boucle, puis tout est rendu : chaque chalet reçoit le
  même verdict d'emplacement que sur ordinateur.
- `vegetation.ts` : arbres et rochers à moins de 9 m d'un chalet ajouté, retirés **après** leur placement (comme T15d). Aucun
  tirage ne change : la forêt perd 17 arbres et 1 rocher, le reste est identique.
- `assembly.ts` : `NEAR.lateR = 35` ; un chalet ajouté n'est détaillé qu'à moins de 35 m (110 m pour les autres).
- `doors.ts`, `lamps.ts` : une ligne chacun, pour le chalet sans terrasse décrit ci-dessous.
- `web/tests/chalets-telephone.spec.ts`, `web/tests/baselines/chalets-telephone.json` (relevé avant la modification),
  `review/vues/S07/` (deux captures).

### Choix à connaître
- **Deux chalets sont plus simples que sur ordinateur.** Le 141 et le 142 y portent un commerce, et le 142 une terrasse.
  Repris tels quels, ils déplaçaient Marco et Sophie, changeaient l'enseigne d'un des 98 bâtiments et repartageaient les
  clients des terrasses, contre le critère 3. Sur téléphone, ils n'ont ni commerce ni terrasse ; la neige et la porte du 142
  restent celles de l'ordinateur, et aucun lampadaire n'est planté devant.
- **Détail à 35 m.** Avec la distance ordinaire, la hausse atteignait 6,9 % de triangles de biais et 413 appels au chalet
  156. Retirer des chalets n'aurait pas réduit le coût de chacun devant sa propre porte.
- Première version (18 chalets) : obstacles sur tactile 365 → 387, lampadaires 1 566 → 1 626 ; un peu moins avec 17.

### Mesures (tactile, Moyenne, avant → après)
« De biais » : point de mesure de la fiche. « Face à la porte » : à 10 m, chalet détaillé. Les baisses viennent de ce qu'un
chalet proche prend la place d'un plus grand bâtiment parmi les 8 détaillés.

| Point (rang ordinateur) | De biais, appels | Triangles | Face à la porte, appels | Triangles |
|---|---|---|---|---|
| Plagne Centre | 365 → 374 | 0,33 % | | |
| 138 | 303 → 311 | -2,01 % | 324 → 340 | 1,76 % |
| 140 | 310 → 317 | 0,38 % | 379 → 378 | 0,67 % |
| 141 | 287 → 300 | -12,03 % | 306 → 320 | -14,47 % |
| 142 | 276 → 266 | -14,71 % | 343 → 333 | -15,79 % |
| 143 | 281 → 286 | -0,5 % | 348 → 359 | 1,51 % |
| 144 | 296 → 307 | -4,23 % | 300 → 312 | -11,71 % |
| 145 | 334 → 346 | 0,22 % | 407 → 432 (déjà > 400) | 4,48 % |
| 146 | 281 → 271 | -3,25 % | 310 → 325 | -3,13 % |
| 147 | 292 → 297 | -0,33 % | 359 → 372 | 1,48 % |
| 148 | 286 → 298 | -9,5 % | 401 → 414 (déjà > 400) | -9,87 % |
| 149 | 308 → 318 | -12,98 % | 487 → 503 (déjà > 400) | -4,86 % |
| 151 (chalet absent) | 294 → 304 | -6 % | 377 → 390 | -5,61 % |
| 152 | 352 → 359 | -1,49 % | 396 → 373 | -8,34 % |
| 153 | 191 → 199 | 0,69 % | 192 → 220 | 3,17 % |
| 154 | 238 → 238 | -0,05 % | 259 → 267 | 2,24 % |
| 155 | 276 → 282 | -0,51 % | 330 → 341 | -2,29 % |
| 156 | 381 → 393 | 0,87 % | 343 → 374 | 2,34 % |
| 157 | 287 → 293 | -2,75 % | 311 → 321 | -0,33 % |

Les baisses viennent de `lateCost` et de ce qu'un chalet proche prend la place d'un plus grand bâtiment détaillé.

Chargement (ms, constructions alternées, rien d'autre en cours, deux séries de 5) :
- série 1 (avant l'ajout de la ligne de `lamps.ts`) : médiane des 3 premières 15 233 → 15 708 (+3,1 %), des 5 16 594 → 16 345 ;
- série 2 (code final) : médiane des 3 premières 20 132 → 19 884 (-1,2 %), des 5 19 919 → 17 731.

Une même construction varie de 14 à 22 s : l'écart est plus petit que le bruit, un effet de quelques pour cent ne se voit pas.

### Tests du code livré (17 chalets)
`typecheck` sans erreur · `chalets-telephone` 4/4 · `boot`, `save`, `telephone`, `mobile`, `patrol` 11 passed (5.6m) ·
`sorties`, `terraces` 3 passed (5.7m) · `interieurs`, `lampadaires` 3 passed (13.7m) · page exacte de l'artefact jouée en
844 × 390 tactile : entrée et sortie d'un chalet au bouton, aucune erreur de code. Non rejoués : `perf`, chargement.

### Tests de la première version (18 chalets)
- `chalets-telephone`, code final : `4 passed (6.3m)`. Ancienne construction : `3 failed, 1 passed (46.3s)` ; le test des
  critères 1 et 3, le 4 et le 5 échouent faute de chalet, le 2 passe puisque l'ordinateur ne change pas.
- Code final : `typecheck` sans erreur ; `lampadaires`, `boot`, `mobile` : `5 passed (8.8m)` ; `perf` seul :
  `1 passed (8.3m)`, 374 appels sur tactile et 612 sur ordinateur.
- Avant l'ajout de la ligne de `lamps.ts` (sans effet sur ordinateur), non rejoués ensuite : `boot`, `sorties`, `telephone`,
  `mobile` : `5 passed (6.4m)` ; `interieurs`, `lampadaires`, `patrol`, `terraces` : `6 passed (11.0m)`.
- Aucun test existant modifié.

### Limites
- Trois vues face à une porte (145, 148, 149) dépassaient déjà 400 appels ; elles montent de 13 à 25.
- À 35 m, le passage de la version simple à la version détaillée peut se voir ; non jugé en mouvement.
- Plusieurs seuils sont en pente ou en dévers : 2 à 20 s pour les 6 derniers mètres, parfois en contournant. Même neige que
  sur ordinateur.
- Non fait : essai sur un vrai téléphone, suite complète, `save`, `robot`, `slalom`, `hud`.
