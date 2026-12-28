# S10-station-reelle : la station telle qu'elle est sur le terrain

- **Backlog** : B50 (demande du propriétaire, 27/12/2026) · **Pilier** : P2, P5 · **Taille** : L, en 2 lots
- **Statut** : lot 1 livré (27/12/2026) ; lot 1 bis livré (28/12/2026) ; lot 2 (routes et parkings) en cours, accord du propriétaire le 28/12/2026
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

## Réalisation, lot 1

**Méthode**
1. `web/tools/station-contraintes.mjs` relève dans le jeu lancé, sans les ajouts, ce qu'il ne faut pas gêner : volumes,
   portes, vitrines, terrasses, personnages, trajets, pistes, remontées, canons, relief, et à chaque porte les 4 premières
   secondes de sortie avec leurs caméras.
2. `tools/bdtopo_ajouts.py` (hors ligne, avec shapely) calcule le reste des contours IGN pour chaque appareil : contour moins
   volumes du jeu, moins zones à laisser libres, languettes écartées, corps de toiture, égouts, nature de chaque mur. Il écrit
   `assets/batiments_ajoutes.json` (46 Ko, copié dans `web/public/assets/`), la référence IGN des tests et
   `review/batiments_ajoutes_S10.md` (bâtiments laissés de côté, avec leur raison).
3. `web/src/game/station-ajouts.ts` construit les coques avec les matières existantes, fusionnées avec celles du jeu. Il passe
   après tout le reste : rien dans `BUILDINGS` ni `obstacles`, aucun tirage du générateur partagé. Les collisions suivent le
   contour exact (0,6 m de marge) plutôt que des cercles. Arbres, rochers, lampadaires et mobilier pris dans un volume sont
   masqués après coup, sans changer les listes.

**Chiffres** (test `station-reelle`, sauf mention contraire)

| Critère | Ordinateur | Téléphone | Tenu |
|---|---|---|---|
| 1. Emprise réelle couverte (≥ 80 %) | 45,5 → **82,3 %** | 39,0 → **83,0 %** | oui |
| 1. Bâtiments absents (≤ 40) | 37 | 35 | oui |
| 2. Ajouté hors du bâti réel (≤ 5 %) | 0,08 % | 0,08 % | oui |
| 3. À 3 m près de la hauteur IGN (≥ 95 %) | 97,1 % des bâtiments (pire : 6,7 m) | 97,6 % (pire : 6,7 m) | oui |
| 4. Existant (15 listes comparées à l'avant) | identique | identique | oui, voir écarts |
| 5. Portes, vitrines, pistes, embarquements gênés | 0 | 0 | oui |
| 6. Appels de dessin ajoutés, 51 vues (≤ 40 / ≤ 12) | +19 au plus, 674 au total au plus | +12 au plus | oui |
| 6. Plafond (≤ 1700 / ≤ 400) | tenu | 9 vues sur 51 au-dessus, **déjà avant S10** ; aucune nouvelle | en partie |
| 6. Chargement (≤ +1 s, 4 mesures alternées, médianes) | +0,1 s | +0,2 s | oui |
| 6. Fichier (≤ 150 Ko) | 46 Ko | le même | oui |
| 7. Ajouts abordés à 30 km/h | 24 sur 24 arrêtent | 24 sur 24 | oui |
| 8 et 9. Captures et plans | `review/vues/S10/` | | au directeur de juger |

Six ajouts abordés en motoneige l'arrêtent aussi. En une minute de jeu, aucun des 197 personnages n'entre dans un ajout, et le
maillage de marche des pisteurs les évite.

**Écarts et références modifiées**
- `tests/baselines/chalets-telephone.json`, deux points sur 37 : « 145 porte » (407 → 432 appels) et « 156 porte » (343 → 374),
  triangles compris. Ce sont les valeurs mesurées juste avant S10 : le budget de S07 y était presque consommé. Avec
  l'ancienne référence, ces deux points échoueraient (435 appels pour 432 permis, triangles +7,1 % et +5,3 % pour 5 % permis).
- Nouvelles références : `station-ign.json` et `station-avant.json` (relevée sur la version d'avant S10).

**Limites**
- 37 bâtiments restent absents sur ordinateur, 35 sur téléphone : piste (17), gare ou ligne de remontée (17), le reste devant une porte.
- Les volumes du jeu qui dépassent des contours réels ne sont pas corrigés (hors périmètre) ; près d'eux, un ajout peut être rogné en
  escalier.
- 113 lampadaires sur 1 762 sont masqués sur ordinateur (103 sur 1 622 sur téléphone) ; leur lumière reste dessinée sur la neige autour des murs.
- La nuit, de loin, les ajouts n'ont que des fenêtres peintes, éteintes, comme les coques du jeu. Sur téléphone, les vitres
  éclairées n'apparaissent qu'à moins de 75 m, près d'un bâtiment déjà détaillé, et il n'y a pas de bandeau d'étage.
- Quelques murs restent sans fenêtre, presque enterrés (4 sur 1 245 murs de plus de 4 m, 7 sur 1 440 sur téléphone).
- La carte du jeu ne montre pas les ajouts. Les façades sont plausibles, pas copiées des vraies.
- Si une porte, une piste ou une remontée change, il faut relancer les deux outils.

**Tests** (version finale, `dist` à jour ; un seul fichier `perf` à la fois, les autres par trois)
- Nouveau : `station-reelle` 9 passed (15.9m), critères 1 à 7 sur les deux appareils, plus les personnages.
- Demandés : typecheck et build sans erreur ; boot 2 passed, save 6, camera-sortie 3, chalets-telephone 4, telephone 1,
  interieurs 1, shops 1, commerces « toutes les portes » 1, vegetation 1, robot 1, slalom 1, persos 1, trajets 1, patrol 1,
  perf 1 (616 appels sur ordinateur, 376 sur téléphone à Plagne Centre).
- En plus : lampadaires 2, hud 4, terraces 2, lefrance 1, offline 1, camera-depart 5, sorties 1, gares 1, mobile 1,
  zone-lente 6, nuit 1. Le reste de la suite n'a pas été lancé.

**Fichiers** : créés `web/src/game/station-ajouts.ts`, `web/tools/station-contraintes.mjs`, `tools/bdtopo_ajouts.py`,
`web/tests/station-reelle.spec.ts`, les données et références citées plus haut. Modifiés : `loader`, `assembly`, `batch`,
`batch-scene`, `boot`, `player`, `vehicles`, `walkers`, `sill-camera`, `vegetation`, `build-assets.mjs`, `README.md`, `CREDITS.md`.

## Lot 1 bis : emplacements et volumes vérifiés au laser (demande du propriétaire, 27/12/2026)

**Constat du propriétaire** : le Funiplagne touche presque un immeuble, ce qui est faux dans la réalité. Il a raison
(`review/vues/S10/funiplagne-*.jpg`). À cet endroit, le jeu dresse un immeuble de 59 × 17 m (bâtiment n° 15, x -1, z -223) là
où il n'y a qu'un petit bâtiment bas en étoile et une terrasse, et la gare a une aile arrière qui va jusqu'à cet immeuble.

**Cause** : le contour de la BD TOPO couvre aussi les terrasses et les dalles. Le critère de couverture du lot 1 comptait donc
des terrasses comme des bâtiments. La référence devient le relevé laser de l'IGN (LiDAR HD, hauteur au-dessus du sol).

**Mesure** (volume « dans le vide » : hauteur réelle sous 2 m)
- Volumes d'origine du jeu : 15 610 m² sur 73 954 (21 %), 36 volumes à plus de 25 %.
- Ajouts du lot 1 : environ 12 % de leur emprise.
- 21 contours IGN de plus de 120 m² ont plus d'un quart de leur surface en terrasse.

### Attendu
1. **Gare du Funiplagne** : halle à sa place réelle, sans l'aile arrière, avec l'aile basse sur le côté ouest comme sur la
   photo aérienne. Même style. Embarquement, file, câble, poste de contrôle et trajets restent utilisables.
2. **Bâtiment n° 15 et sa terrasse** : petit bâtiment bas au vrai endroit, et terrasse dégagée. Passage libre entre la gare
   et lui, comme dans la réalité.
3. **Volumes d'origine mal placés** : recalés, réduits, redressés ou retirés d'après le laser, position, longueur, largeur,
   orientation et nombre d'étages compris. Priorité : ceux qui sont à plus de 25 % dans le vide.
4. **Ajouts** : regénérés à partir des parties réellement hautes ; une terrasse n'est jamais montée en bâtiment.
5. Les commerces gardent leur emplacement réel et leur type. Les portes peuvent bouger avec leur bâtiment.

### Critères
1. Emprise du jeu dans le vide : **≤ 5 %** pour les ajouts, **≤ 10 %** pour les volumes d'origine ; aucun volume à plus de
   35 %, sauf liste justifiée (Paquebot compris, dont la forme est vérifiée à part).
2. Emprise réelle **haute** (laser ≥ 2,5 m dans un contour IGN) couverte : ≥ 80 % sur ordinateur et sur téléphone.
3. Hauteur : écart ≤ 3 m avec le laser (sommet du toit) pour 90 % des volumes, ajouts et origine.
4. Autour du Funiplagne (60 m) : plan superposé à la photo sans écart de plus de 3 m, et passage libre d'au moins 8 m entre
   la gare et le bâtiment le plus proche, ou la distance réelle si elle est plus faible.
5. Les 15 lieux de commerces, les chalets, un studio, un deux-pièces, un local à skis et un poste de contrôle restent
   visitables ; missions, défis, personnes nommées et robot fonctionnent ; une sauvegarde d'avant se recharge.
6. Pistes, remontées, chronos et relief inchangés. Coûts du lot 1 toujours tenus.

## Réalisation, lot 1 bis

**État : livré.** Contrôlé par le directeur (voir « Contrôle » en fin de section).

**Méthode**. Hors ligne, `tools/lidar_hd.py` lit le relevé LiDAR HD (hauteur et terrain, pas de 1 m) et `tools/batiments_laser.py` cale chaque
bâtiment d'origine (place, orientation, taille, altitude du toit) sur sa partie haute. Le jeu lit `assets/batiments_cales.json` (39 Ko).
Le relief et les zones sans arbres de la station d'origine y sont gardés tels quels. `tools/bdtopo_ajouts.py` régénère ensuite les ajouts à partir des
parties hautes (631 corps distincts, 456 sur ordinateur, 495 sur téléphone). Aucun nouveau tirage du générateur partagé.

**Critères** (ordinateur / téléphone, mesurés dans la page par `station-reelle.spec.ts`)

| Critère | Avant | Après |
|---|---|---|
| 1. Ajouts dans le vide (≤ 5 %) | environ 12 % | 0,3 / 0,3 % |
| 1. Volumes d'origine dans le vide (≤ 10 %) | 19,4 % | 2,0 / 2,0 % |
| 1. Volumes à plus de 35 % dans le vide | 36 à plus de 25 % | 0 |
| 2. Emprise haute couverte (≥ 80 %) | non mesuré ainsi | 80,9 / 81,2 % |
| 3. Toits à 3 m près, origine (≥ 90 %) | non mesuré | 95,5 / 96,5 % |
| 3. Toits à 3 m près, ajouts (≥ 90 %) | non mesuré | 99,8 / 99,8 % |
| 4. Écart de plan de la gare (≤ 3 m) | aile arrière en trop | 1,7 m |
| 4. Passage libre près de la gare (≥ 8 m) | presque nul | 25,2 m |
| 5. Genres de commerces avec une porte | 15 / 14 | 15 / 14 |
| 6. Relief, pistes, remontées, chronos | | identiques (relief comparé sur toute la grille) |

Coûts (51 vues par appareil) : au plus 662 appels sur ordinateur et +21 ; au plus 469 sur téléphone, sur une vue qui en avait déjà 465, et +10. Données :
91 Ko. Chargement (médiane de 4, contre la version d'avant) : 14,8 s contre 14,9 s ; téléphone 13,1 s contre 12,8 s.

**Funiplagne** : halle à sa place, sans aile arrière, aile basse à l'ouest. Le n° 15 passe de 59 × 17 m à 14 × 11 m, en (-16, -217) : seule
la partie haute du bâtiment en étoile est montée ; la terrasse est dégagée.

**Retirés** : n° 90 (74, -904), n° 131 (735, -289), n° 150 (-144, -269). **Déplacés de plus de 5 m** : 32, liste complète dans
`review/batiments_cales_S10.md`. Deux contours plus récents que le laser sont gardés d'après la photo : (-453, -329) et (-237, -1274).

**Ce que ça change pour le joueur**
- Portes : 348 → 324 sur ordinateur, 285 → 264 sur téléphone. Sept commerces perdent leur porte (3 bars n° 13, 1 bar n° 14, 2 locations de skis, 1 boulangerie),
  cinq en gagnent une. Les 100 commerces communs gardent exactement leur pièce ; 127 logements, halls et locaux aussi.
- Terrasses : 8 → 6 sur ordinateur, 6 → 5 sur téléphone, faute de neige plate devant les nouvelles façades ; 24 personnages de moins sur ordinateur.
- Zones lentes : la règle ne change pas, mais elle suit les murs. Points de piste en zone : 447 → 404. « Bridge » (11) et « Écartée » (6) n'en ont plus.
- Lignes hors-piste : elles contournent les bâtiments, donc leur tracé change un peu.
- Forêt : quelques arbres retirés à moins de 11 m d'un bâtiment déplacé, aucun ajouté.
- Personnes nommées et cibles de missions accessibles ; une sauvegarde faite sur la version d'avant se recharge à l'identique.

**Tranché : `aime.spec.ts`, relief gardé**. Le test voulait la neige à 0,35 m près du plancher des commerces du Paquebot. La vraie barre fait 20 m de
profondeur, l'ancien bloc 40 : la façade est donc sur la neige en pente que l'ancien bloc cachait. Le relevé laser du terrain montre que cette pente
est réelle (0,7 à 6 m de dénivelé par module au pied de la façade) : l'aplanir éloignerait le jeu de la réalité. Nouvelle règle du test pour le
Paquebot : plancher centré sur la neige à 0,35 m près, écart local de 1,2 m au plus (mesuré : 1,11 m), et 0,35 m partout devant la terrasse. Les règles
des autres immeubles d'Aime 2000 ne changent pas.

**Références modifiées**
- `station-avant.json` : `existant-*` remplacé par `fixe-*` (relevé sur la version d'avant) et `places-*` (nouvel état). `vues-*` inchangé.
- `etat-initial.json` : `buildings` 158 → 155. `rnd-pnj.json` : `pnjN` 176 → 152 (clients des terrasses) ; tirages inchangés.
- `chalets-telephone.json` : bâtiments, portes, obstacles ; `points` (coûts) inchangé. Dans la spec : 158/469 → 155/447 et 98 → 97.
- `commerces.json` : `rooms` et `s06`, car les portes changent de numéro. `camera-sortie.spec.ts` : nombre de portes.
- `zone-lente.spec.ts` : point de départ, échantillon 264 → 268. Mêmes exigences.
- `station-reelle.spec.ts` : les critères 1 à 3 du lot 1 (mesurés sur les contours entiers) sont remplacés par ceux du lot 1 bis. Les
  bâtiments absents sont comptés sur leur partie haute : 25 / 29. Sur les contours entiers, terrasses et gare comprises, l'outil en compte 48 / 51 (limite de 40 au lot 1).
- Nouvelle : `station-laser.json` (342 Ko, tests seulement).

**Tests**. `aime` vert avec la règle ci-dessus. Verts : station-reelle 9, boot 2, save 6, camera-sortie 3, chalets-telephone 4, telephone 1, interieurs 1, interieurs-chaleur 4,
shops 1, commerces 7, vegetation 1, robot 1, slalom 1, persos 1, trajets 1, patrol 1, lampadaires 2, terraces 2, lefrance 1, gares 1, sorties 1, zone-lente 6, hud 4,
perf 1, offline 1, camera-depart 5, mobile 1, nuit 1, economy 2, micro 1 ; typecheck et build sans erreur. Il n'existe pas de spec « missions ». Après le
dernier changement (graines des pièces de logement), ont été rejoués : station-reelle (4 tests sur 9), boot, save, camera-sortie, chalets-telephone,
interieurs, interieurs-chaleur, shops, commerces, robot, slalom, sorties, terraces, aime, perf, zone-lente. Les autres datent de juste avant.

**Limites**
- L'aile ouest de la gare est en gradins, car le relief du jeu monte derrière elle ; la halle s'arrête 1,3 m avant la vraie. Les murs de la gare n'arrêtent
  pas le skieur (comme avant).
- Trois immeubles n'ont plus de porte d'entrée, faute de seuil praticable. Les ajouts n'ont toujours pas de porte.

**Contrôle (directeur)**. Mesure refaite avec un outil indépendant : 4,3 % de vide pour l'origine et 1,9 % pour les ajouts, sans écarter les deux
contours plus récents que le laser (2 369 m² sur 55 652, 1 113 sur 58 401). Rejoués sur la version finale : station-reelle 9, boot 2, save 6,
camera-sortie 3, robot 1, terraces 2, aime 1, interieurs 1, shops 1, lefrance 1, zone-lente 6, slalom 1, persos 1, patrol 1, telephone 1, mobile 1,
gares 1, hud 4. Façade du Paquebot regardée de près : la neige rejoint proprement le pied des vitrines.

## Lot 2 : routes et parkings (accord du propriétaire, 28/12/2026)

**Problème joueur** : la station n'a aucune route. Les immeubles sont posés dans la neige, et l'on ne lit pas les villages comme sur le terrain.

**Vérification des données faite avant de construire** (`review/vues/S10/routes-plan.jpg`, tracés IGN sur la photo aérienne)
- `troncon_de_route` : environ 19 km de routes revêtues (« Route à 1 chaussée », « Rond-point ») dans la zone jouable, largeur de chaussée
  comprise. Elles tombent juste sur la photo.
- « Route empierrée », « Chemin » et « Sentier » : sous la neige l'hiver. **Ne pas les dessiner.**
- `position_par_rapport_au_sol` : 1 (pont, 110 m) et -1 (tunnel, 100 m). Un tronçon en tunnel ne se voit pas. Un pont ne doit pas donner une route
  peinte au fond de ce qu'il franchit.
- `equipement_de_transport`, nature « Parking » : 12 contours seulement, **incomplets** (de grands parkings de la photo manquent). « Parking Aime
  2000 » (-894, -848) est un **bâtiment**, déjà construit. Compléter avec OSM (`amenity=parking` en surface, licence ODbL déjà créditée) et contrôler
  chaque parking de plus de 300 m² sur la photo et au laser (rien de haut dessus).

### Attendu
1. **Routes revêtues** : chaussée déneigée, sombre et humide, restes de neige tassée au centre et sur les bords. Largeur IGN. Bords francs vus de près,
   pas de scintillement ni d'escalier de près comme de loin. Pas de marquage inventé.
2. **Parkings** : neige tassée et salie, plus claire que la route ; on y lit l'entrée depuis la route.
3. **Bourrelets de neige** de chasse-neige au bord des routes, bas (0,35 m au plus), interrompus aux carrefours, aux entrées de parking, devant les
   portes et partout où une piste traverse.
4. **Pistes prioritaires** : la chaussée s'efface en fondu sous la neige sur toute la largeur damée, plus 3 m, d'une piste, d'une ligne de téléski, d'un
   embarquement ou d'une arrivée. Rien sous un bâtiment, une terrasse ou une gare.
5. **Aspect seulement** : relief, glisse, vitesse, collisions, sons, chemins des personnages et zones lentes inchangés.
6. **Arbres et rochers** : aucun sur une chaussée ou un parking ; retirés après coup (méthode S07), sans changer la forêt ailleurs. Lampadaires, piquets et
   mobilier : déplacer ou masquer ceux qui tombent sur la chaussée seulement si cela ne change aucun tirage ; sinon les compter et le dire.
7. **Mini-carte et carte** : routes en gris discret sous les pistes.
8. Nuit, crépuscule, lampadaires, frontale : la chaussée s'éclaire comme la neige voisine, en plus sombre.

### Moyens conseillés
- Préparer hors ligne (`tools/`), fichier compact versionné, aucun téléchargement en jeu, aucun tirage du générateur partagé.
- Peindre dans la matière du relief (`materials.ts`, `makeTerrainMaterial`), avec une texture de distance au bord, sur le modèle de la carte des
  lampadaires (`tLamp`, `uLampBox`) : aucun appel de dessin en plus, pas de conflit de profondeur. Vérifier la limite de 16 textures sur téléphone ;
  au besoin, réunir deux cartes dans une seule texture.
- Bourrelets : maillages fusionnés par secteur, affichés de près, matière de neige existante.

### Critères
1. Sur au moins 300 points tirés le long des axes IGN revêtus : chaussée présente, à 1,5 m près, sur 95 % des points hors des exceptions du point 4.
   Chaque exception est comptée avec sa raison.
2. Au moins 90 % de la surface des parkings de plus de 300 m² visibles sur la photo est dessinée ; aucun sur un bâtiment. Liste dans un rapport.
3. Aucun point de chaussée dans la zone damée d'une piste, plus 3 m, ni à moins de 6 m d'un embarquement ou d'une arrivée.
4. Aucun arbre ni rocher sur une chaussée ou un parking ; ailleurs, forêt identique.
5. Relief, pistes, remontées, chronos, portes, commerces, terrasses, obstacles et personnages : références inchangées.
6. Coûts : au plus +8 appels par vue sur ordinateur et +3 sur téléphone (vues suivies) ; plafonds 1700 et 400 non aggravés ; chargement +0,5 s au plus ;
   données ajoutées 150 Ko au plus ; temps d'image médian +5 % au plus.
7. Captures avant et après, mêmes points de vue, regardées une à une : entrée de Plagne Centre, rond-point, Aime 2000 et ses parkings, Plagne Villages, Plagne
   1800, Bellecôte, une piste qui traverse une route, à hauteur de skieur sur une route, une vue de nuit, une en 844 × 390. Plan de contrôle sur la photo.

### Hors périmètre
Voitures, navettes, panneaux, ponts et tunnels construits, glisse différente sur la route. À noter au backlog si utile.
