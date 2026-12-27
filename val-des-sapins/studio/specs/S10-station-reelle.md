# S10-station-reelle : la station telle qu'elle est sur le terrain

- **Backlog** : B50 (demande du propriétaire, 27/12/2026) · **Pilier** : P2, P5 · **Taille** : L, en 2 lots
- **Statut** : conception validée ; lot 1 à faire
- **Mise en ligne** : accord du propriétaire (27/12/2026) pour mettre l'artefact à jour après **chaque lot**, une fois le lot contrôlé et la page jouée

## Problème joueur
Le propriétaire a comparé avec un export cartographique du même secteur : la station y paraît plus fidèle. Il a raison.
Les données de l'IGN sont dans le jeu, mais n'y sont construites qu'en partie.

## État actuel (mesuré le 27/12/2026, `review/vues/S10/plan-avant-*.jpg`)
Contours BD TOPO de l'IGN ≥ 40 m², dans le secteur jouable : 356 bâtiments, 129 089 m² d'emprise.

| | Ordinateur | Téléphone |
|---|---|---|
| Volumes construits (paquebot et Le France en comptent plusieurs) | 158 | 115 |
| Emprise réelle couverte | 46 % | 39 % |
| Bâtiments absents (couverts à moins de 15 %) | 193 | 239 |
| Emprise du jeu en dehors du bâti réel | 21 % | 21 % |

Causes, dans `buildings.ts` (`buildPlagneBuildings`) : plafond `CAP` de 150 ; 104 refus, dont 48 « obstacle » (bâtiments
mitoyens dans la réalité), 31 « piste », 12 « pente », 11 « remontée », 2 « bord » ; contours remplacés par un rectangle à
profondeur bornée (17 m au plus) alors que 166 bâtiments, 71 % de l'emprise, ne sont pas rectangulaires. Aucune route.

## Comportement attendu
**Lot 1, les bâtiments.** On garde les 150 bâtiments actuels, leurs portes, commerces, terrasses et pièces. On **ajoute** ce
qui manque, d'après les vrais contours :
- les bâtiments absents, avec leur contour réel (L, courbes, redents) et leur hauteur IGN ;
- les ailes manquantes des bâtiments déjà construits : contour réel moins le volume du jeu ;
- toits : plats et enneigés à Plagne Centre et Aime 2000, à pans enneigés dans les villages et pour les chalets ;
- façades de la même famille que le voisinage : béton et balcons, bardage bois, pierre et bois. Fenêtres, balcons et
  soubassement visibles de près, fenêtres allumées la nuit comme les autres. Jamais un simple bloc uni.
- Ces volumes sont pleins : on ne les traverse ni à ski, ni à pied, ni avec la caméra de sortie. Pas de porte ajoutée.
- Sur téléphone, les bâtiments écartés par le plafond de 90 apparaissent aussi sous cette forme.

Ils ne passent jamais devant une porte, un seuil, une terrasse, une vitrine, un embarquement, une arrivée, une piste, une
ligne de remontée ou un tunnel : le contour y est rogné, ou le bâtiment laissé de côté et compté avec sa raison.

**Lot 2, les routes et parkings.** Tracés IGN (`troncon_de_route`) et parkings : chaussée déneigée ou neige tassée, bords
relevés, sans gêner les pistes. Aspect seulement : la glisse ne change pas.

## Moyens conseillés
- Préparation hors ligne (Python et shapely, dans `tools/`) : contours, différence avec les volumes du jeu, simplification,
  fichier compact versionné. Le jeu ne télécharge rien. Licence Ouverte Etalab : attribution déjà présente, à compléter.
- Quelques maillages fusionnés par secteur, matières et atlas existants. Aucun tirage du générateur partagé ; arbres et
  rochers retirés après coup dans les emprises (méthode S07), pour que la forêt ne change pas ailleurs.

## Critères d'acceptation (lot 1)
1. Emprise réelle couverte : **≥ 80 %** sur ordinateur et sur téléphone. Bâtiments absents : **≤ 40**, chacun avec sa raison.
2. Emprise ajoutée en dehors du bâti réel : ≤ 5 % de l'emprise ajoutée.
3. Hauteur des bâtiments ajoutés : écart ≤ 3 m avec l'IGN pour 95 % d'entre eux.
4. Portes, pièces, commerces, terrasses, pistes, remontées, chronos, robot, PNJ : références de tests inchangées.
5. Aucun volume ajouté à moins de 6 m devant une porte ou une vitrine, ni sur une piste ou un embarquement.
6. Coûts : appels de dessin ≤ 1700 et ≤ 400 sur les vues déjà suivies ; au plus **+40** (ordinateur) et **+12** (téléphone)
   par vue ; temps de chargement +1 s au plus ; fichier ajouté ≤ 150 Ko.
7. Collisions : 24 volumes ajoutés, abordés à ski à 30 km/h, arrêtent tous le skieur.
8. Captures avant et après, mêmes points de vue : Plagne Centre, Aime 2000, Plagne 1800, Plagne Villages et Soleil, front de
   neige à hauteur de skieur, une vue de nuit, une en 844 × 390. Le directeur juge que les ajouts ne jurent pas avec l'existant.
9. Plan de contrôle superposé à la photo aérienne, comme « avant ».

## Hors périmètre
Nouvelles portes et pièces, refonte des 150 bâtiments actuels, enseignes réelles, reproduction de façades sans photo.
