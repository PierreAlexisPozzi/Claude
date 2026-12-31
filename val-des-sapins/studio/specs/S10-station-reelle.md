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

## Réalisation, lot 2

**État : livré, en ligne le 28/12/2026.** Routes revêtues et parkings peints dans la matière du relief, bourrelets de neige, routes en gris sur les cartes. Aspect seulement.

**Méthode**
- Hors ligne, `tools/routes.py` réunit la BD TOPO de l'IGN, OpenStreetMap et quelques parkings levés à la main sur la photo aérienne. Résultat :
  119 routes et 52 parkings dans `assets/routes.json` (20 Ko). Liste : `review/parkings_S10.md`. Plan : `review/vues/S10/lot2-plan-apres.jpg`.
- En jeu, `routes.ts` en tire une carte de distances au bord (1400 × 1400, pas de 2 m) que le nuanceur du relief lit (`materials.ts`). Le bord reste net
  de près, et la carte moyennée évite l'escalier et le scintillement de loin. Aucun appel de dessin pour la peinture ; 11 textures au plus sur les 16 permises.
- Bourrelets : 0,2 à 0,34 m, un seul maillage dont seuls les carreaux proches sont dessinés (un appel). Aucun tirage du générateur partagé.

**Critères** (`tests/routes.spec.ts`, ordinateur / téléphone)

| Critère | Demandé | Mesuré |
|---|---|---|
| 1. Points d'axe avec une chaussée à 1,5 m près | 95 % sur 300 points | 95,7 % sur 723 / 722 points |
| 2. Surface des parkings de plus de 300 m² dessinée | 90 % | 92,3 / 92,3 % (39 parkings) |
| 2. Parking ou route dans un bâtiment | 0 | 0 |
| 3. Peinture à moins de 3 m d'une zone damée, 6 m d'un quai | 0 | 0 sur 131 700 m² (toute la carte, au pas de 1 m) |
| 4. Arbres et rochers sur chaussée ou parking | 0 | 0 ; retirés : 190 arbres et 7 rochers / 83 et 5 |
| 4. Forêt ailleurs | identique | identique |
| 5. Relief, pistes, remontées, chronos, portes, commerces, terrasses, obstacles, personnages | inchangés | identiques avec et sans le fichier des routes |
| 6. Appels de dessin ajoutés (12 vues) | +8 / +3 | +1 / +1 au plus |
| 6. Chargement jusqu'au bouton (médiane de 14 paires) | +0,5 s | +0,21 / +0,35 s |
| 6. Données | 150 Ko | 20 Ko |
| 6. Temps d'image (6 vues, Moyenne) | médian +5 % | -0,7 / +1,3 % ; vue la plus touchée +3,8 / +3,3 % |

Temps mesurés en rendu logiciel, contre la version d'avant, hors de la suite de tests, et avant le masquage du mobilier (ajouté ensuite, 12 objets).
Le chargement varie d'une à deux secondes d'un essai à l'autre : écart moyen +0,23 ± 0,15 s et +0,41 ± 0,14 s.

**Exceptions du critère 1** (points écartés) : 61 sous une piste ou à moins de 3 m, 5 sur un pont, 4 dans un tunnel, 1 / 2 sous un bâtiment. Les 31 points
manqués sont tous à moins de 10 m d'une piste, dans le fondu.

**Parkings peu ou pas visibles**, parce qu'une piste du jeu passe dessus : n° 35 (0 %), 33 (21 %), 11 (24 %), 39 (37 %), 36 (41 %), 24 (48 %), 16 (61 %), 37 (80 %).

**Mobilier** : lampadaires de la chaussée déplacés au bord (54 / 38) ou masqués (1 / 1) ; 12 / 6 meubles de rue masqués, comme
ceux pris dans un mur au lot 1. La liste des lampadaires, donc la lumière au sol, ne change pas. Piquets, canons, personnages et obstacles : aucun sur une chaussée.
Un meuble reste sur un parking, en (-441, -322).

**Pour le lot 3 (voitures)** : `routes.json` garde pour chaque parking `[numéro, contour, trou…]`, net des bâtiments, en décimètres et en écarts successifs. En jeu :
`ROADS.lots` donne ces contours en mètres et `roadAt(x, z)` dit ce qui est visible (`lot` > 0 et `lotFade` = 1), pistes déduites. L'orientation des rangées
n'est pas relevée. Des trajets de piétons traversent un parking d'Aime 2000 vers (-915, -850).

**Références modifiées** : aucune. Nouvelle : `web/tests/baselines/routes-ign.json` (23 Ko, tests seulement).

**Tests**. Les 15 fichiers demandés ont été joués ensemble, 48 tests verts : routes 5, station-reelle 9, boot 2, save 6, robot 1, vegetation 1, lampadaires 2, nuit 1,
zone-lente 6, terraces 2, chalets-telephone 4, perf 1, camera-sortie 3, hud 4, mobile 1. Après le dernier changement du jeu (mobilier masqué), rejoués : routes,
station-reelle, boot, save, robot, camera-sortie, terraces, lampadaires, perf, soit 30 verts et un rouge. Le rouge : préparation des routes en 519 ms pour 500 permis, avec
trois navigateurs en parallèle. Le test garde maintenant le meilleur de trois chargements, limite inchangée ; rejoué seul, il est vert (262 et 235 ms). Non rejoués
après ce changement : vegetation, nuit, zone-lente, chalets-telephone, hud, mobile. Suite complète non lancée. Typecheck et build sans erreur.

**Limites**
- Le relief n'est pas aplani : une route à flanc de pente penche avec la neige, et un parking en pente aussi.
- Les routes s'interrompent aux pistes, aux ponts et dans les tunnels ; on ne voit ni pont ni entrée de tunnel.
- Une seule route par point : aux carrefours, les restes de neige du centre suivent la route la plus proche.
- Les captures avant et après sont prises jeu en marche : skieurs et cabines n'y sont pas à la même place.

### Contrôle (directeur), 28/12/2026
Diff relu, plan sur photo et 10 paires de captures regardés un à un. Rejoués sur la version finale, y compris les fichiers que la réalisation n'avait pas rejoués :
routes 5, station-reelle 9, boot 2, save 6, hud 4, mobile 1, zone-lente 6, chalets-telephone 4, nuit 1, vegetation 1, robot 1, soit 40 tests verts. Préparation des routes : 252 ms
(ordinateur) et 233 ms (téléphone) au mieux. Page de l'artefact jouée en 844 × 390 : chalet, épicerie, poste, quatre vues de routes, aucune erreur. Non faits : suite
complète, vrai téléphone.
**Tranché** : les parkings couverts en partie par une piste restent ainsi. La règle « pistes prioritaires » passe avant la photo ; déplacer une piste changerait les
chronos. **Accepté** : lumière des lampadaires déplacés restée à l'ancienne place (déjà suivi dans B51).

## Lot 3 : voitures garées (B52, demande du propriétaire, 28/12/2026)

**Problème joueur** : les parkings du lot 2 sont vides. Une station en saison est pleine de voitures enneigées.

**Vérification des données faite avant de construire** : photo aérienne IGN à 20 cm, 26 plus grands parkings regardés un à un. Les rangées se lisent (voitures, traits au
sol, bordures). C'est une **photo d'été** : elle donne la place, le sens et le type des rangées, pas le remplissage d'hiver, qui est donc un choix du jeu.
- n° 1 (Aime 2000) : rangées en épi double, perpendiculaires à la longueur, de part et d'autre d'une allée centrale ; terrain de tennis et bout sud (engins) sans voiture.
- n° 2 (Plagne Soleil) : trois terrasses, rangées en biais face aux talus, une file le long du bord nord.
- n° 3, 8, 15, 18, 23, 25 : rangées serrées, une ou deux files ; n° 4 et 5 : terrasses marquées ; n° 7 : rangées plus une file le long du mur.
- n° 6, 9, 19 : vides sur la photo, sans marquage : une seule file au bord, ou rien.
- Files le long des routes : Aime 2000 ouest, bord sud du n° 1, croissant nord, Plagne Soleil.

### Attendu
1. **Rangées relevées sur la photo** : segments levés à la main (début, fin, sens des voitures, pas de 2,4 à 2,7 m ; créneau 5,5 à 6 m), dans un fichier versionné produit
   par un outil. Allées et entrées libres. Jamais un remplissage au hasard d'un contour.
2. **Remplissage** : 55 à 80 % des places visibles, trous répartis, tirés d'un générateur propre au lot (graine fixe), jamais du générateur partagé.
3. **Modèles** : 4 silhouettes au moins (citadine, break, SUV, fourgon ou minibus), sans marque, logo, calandre reconnaissable ni plaque lisible. 6 à 8 couleurs
   courantes, surtout blanc, gris, noir. Aucune ressource téléchargée, aucune dépendance.
4. **Neige** : trois états au moins (dégagée avec restes, 5 à 10 cm sur toit et capot, ensevelie), cohérents par voisinage ; barres et coffre de toit ou porte-skis sur
   quelques-unes. Vitres sombres, feux éteints la nuit.
5. **Posées** : quatre roues sur la neige, inclinées avec la pente, ni enfoncées ni flottantes ; place non occupée si la pente dépasse 12 %. Ombre de contact, y compris sur
   téléphone.
6. **Solides** : on ne traverse ni à ski, ni à pied, ni en motoneige ; un choc se comporte comme sur un obstacle existant ; le joueur ne reste jamais coincé entre deux voitures
   (couloir de 0,7 m ou volume fermé). Pisteurs, piétons et skieurs ne changent pas de chemin : c'est la voiture qui cède la place.
7. **Interdits** : piste + 5 m, téléski, embarquement et arrivée à 10 m, porte et commerce à 4 m, trajet de piéton à 2 m, terrasse, départ, sortie de bâtiment, point de
   réapparition, bâtiment à 0,8 m, chaussée au-delà de 0,3 m (sauf file relevée le long d'une route), place non peinte (`lotFade` < 1).
8. **Coûts** : maillages instanciés regroupés ; détail de près, silhouette simple au loin ; moins de places et portée réduite sur téléphone.

### Critères
1. 95 % des voitures à moins de 1 m et 10° d'une rangée relevée ; toutes sur une surface peinte ; plan de contrôle sur la photo.
2. 250 voitures au moins sur ordinateur, 120 sur téléphone ; chaque parking visible de plus de 600 m² qui a des voitures sur la photo en a dans le jeu.
3. Zéro violation du point 7, mesurée sur toutes les voitures ; zéro recouvrement entre deux voitures (contours orientés).
4. Roues : écart à la neige de 5 cm au plus pour 95 % d'entre elles, 12 cm au plus partout.
5. Collision : lancé à 40 km/h sur 20 voitures, de face et de côté, on ne traverse jamais ; à pied, on fait le tour ; aucune position coincée.
6. Référence inchangée sans les voitures : forêt, pistes, chronos, portes, commerces, personnages, trajets, sauvegarde. Les tests S10 des lots 1 et 2 restent verts.
7. Au plus +10 appels par vue sur ordinateur et +4 sur téléphone ; plafonds 1700 et 400 non aggravés ; chargement +0,3 s ; données 40 Ko au plus ; temps d'image médian +5 % au plus.
8. Captures avant et après regardées une à une : parkings 1, 2, 3, 15, 18, une file le long d'une route, une voiture de chaque modèle à 3 m, vue d'ensemble, nuit, téléphone 844 × 390.

### Hors périmètre
Circulation, voitures qui roulent, navettes, engins de chantier, intérieurs de voitures.


### Réalisation, lot 3 (28/12/2026)

**Méthode**
- **Relevé** : 152 rangées, 1 024 places, levées à la main sur la photo de l'IGN et redessinées dessus (`tools/voitures.py`, `assets/voitures.json`, 5 Ko). La photo est
  d'été : elle donne la place et le sens des rangées. **Le remplissage, les modèles, les couleurs et la neige sont un choix du jeu.**
- **Placement** (`web/src/game/voitures.ts`) : en tout dernier au démarrage, générateur propre au lot, graine fixe. Une place qui gêne (point 7), penche de plus de 12 % ou n'est
  pas peinte reste vide. La voiture peut se décaler de 0,75 m au plus. 651 places permises sur 1 024 : refus surtout pour surface non peinte (184), pente (88), trajet de
  piéton ou de skieur hors-piste (50), chaussée (45).
- **Modèles** (`voitures-modeles.ts`) : citadine, compacte, break, SUV, minibus, construits dans le code ; 8 couleurs, trois états de neige par voisinage, barres, coffre ou skis.
- **Dessin** : un seul maillage groupé, trois niveaux de détail. Les deux niveaux fins sont construits après le chargement, en tâche de fond et par petits
  morceaux (15 % du temps d'image, de 2 à 20 ms), les plus proches d'abord.
- **Collisions** : grille à part, `obstacles` inchangé. Passages de moins de 0,7 m et recoins sans issue comblés.
- **Hors du lot, à savoir** : sur téléphone, les poteaux des portes de chrono (15 petits maillages) passent dans le maillage des voitures. Sans cela, deux vues déjà au-dessus de
  400 appels en gagnaient un. Positions inchangées (`chronos.ts` expose seulement leur matière).

| Critère | Mesuré (ordinateur / téléphone) | Tenu |
|---|---|---|
| 1. Sur une rangée relevée, surface peinte | 431 sur 431 / 367 sur 367 | oui |
| 2. Nombre ; parkings de plus de 600 m² | 431 / 367 voitures, 66 % / 57 % des places permises ; n° 20 vide, n° 10 et 14 à une seule voiture | **en partie** |
| 3. Interdits et recouvrements | 0 / 0, toutes les voitures contrôlées | oui |
| 4. Roues à la neige | 2,6 cm pour 95 %, 9,4 cm au plus | oui |
| 5. Collisions à 40 km/h | 40 essais (20 voitures, face et côté), 40 chocs, 0 traversée ; 0 position coincée, 0 poche ; motoneige : 16 / 15 essais, 0 traversée | oui |
| 6. Reste du jeu | état identique avec et sans les voitures | oui |
| 7. Appels | ordinateur +2 à +5 ; téléphone -7 à +2 ; plafonds non aggravés | oui |
| 7. Chargement, données | 268 / 219 ms au mieux de trois (jusqu'à 364 / 404 ms avec un autre test en parallèle) ; 5 Ko | oui, au mieux |
| 7. Temps d'image médian | cinq vues, rendu logiciel : +2,8 % en médiane, mais **+5,3 % et +8,6 % face aux deux vues du parking 1** | **en partie** |
| 8. Captures | `review/vues/S10/lot3-*` : 9 paires, modèles à 3-4 m, plan | oui, voir la file |

**Tests**, version finale, tous verts : voitures 6 (nouveau), routes 5, station-reelle 9, boot 2, save 6, hud 4, mobile 1, robot 1, camera-sortie 3, terraces 2, zone-lente 6, lampadaires 2,
vegetation 1, perf 1, patrol 1. L'essai de motoneige a été ajouté après, et rejoué seul (2 verts). Aucun test ni référence existants modifiés. Suite complète non lancée. Typecheck et build sans erreur.

**Limites**
- **Parking n° 20** : ses 5 places relevées sont refusées (4 pour la pente, 1 pour un bâtiment). Le nouveau test l'inscrit comme exception. Les n° 11 et 16 sont sous 600 m² visibles, et vides.
- **Files le long des rues** : une seule voiture sur 21 places relevées hors parking ; les autres sont en pente ou hors de la surface peinte. La capture « file » montre donc
  le parking n° 7, pas une vraie file de rue.
- Temps d'image mesuré en rendu logiciel, une paire de mesures avant la correction du directeur : ni vraie carte graphique, ni vrai téléphone.
- Les personnages n'évitent pas les voitures : leurs trajets fixes en sont libres, mais un pisteur en poursuite peut en traverser une (non testé).
- « À pied » : le jeu n'a pas de marche dehors ; testé à skis, à petite vitesse.

### Contrôle, lot 3 (directeur, 28/12/2026)
- **À-coup corrigé** : la première version construisait chaque voiture détaillée d'un bloc, soit 50 à 280 ms d'image bloquée sur un processeur bridé quatre fois (ordre de
  grandeur d'un téléphone). La construction est maintenant découpée et commence dès l'écran d'accueil. Les 45 modèles sont identiques à l'octet près. Nouveau test : au plus trois
  images bloquées plus de 10 ms.
- **Tranché** : le parking n° 20 reste vide et les files de rue presque vides. Les remplir demanderait d'aplanir le relief ou de garer des voitures sur plus de 12 % de pente.
- **Accepté** : +5 à +9 % de temps d'image face au parking n° 1, à confirmer sur un vrai téléphone.
