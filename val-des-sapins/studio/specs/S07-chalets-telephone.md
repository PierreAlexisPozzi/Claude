# S07-chalets-telephone · Des chalets où entrer sur téléphone

- **Statut** : validée (directeur, 2026-12-22)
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
