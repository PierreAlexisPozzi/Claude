# Références figées

Résultats de `game.html` (version d'avant T1), enregistrés en T2 avec `VDS_WRITE_BASELINES=1` pendant que
`game.html` existait encore. Les tests de parité comparent la version web à ces fichiers.

## Modifications enregistrées

| Tranche | Fichier | Champ | Raison |
|---|---|---|---|
| T4 | `etat-initial.json` | `ri` (appels de dessin) | non re-figé : le test exige seulement moins d'appels que la référence (regroupement des appels, `batch.ts`) |
| T5 bis | `etat-initial.json` | `credits` | attribution des données : bâtiments d'après l'IGN BD TOPO® (Licence Ouverte Etalab 2.0) au lieu d'OpenStreetMap ; nouvelle valeur = `meta.attribution` de `assets/plagne.json`. Tous les autres champs (position de départ, pistes, remontées, nombre de bâtiments placés, personnes, missions) sont restés identiques, comme les résultats du robot (113/115 pistes, 17/17 remontées) et du slalom. |
| T5 ter | `etat-initial.json` | `credits` | l'attribution mentionne l'emplacement des restaurants et bars d'OpenStreetMap (terrasses). Position de départ, pistes, remontées, bâtiments, personnes et missions identiques ; robot et slalom identiques (l'aplanissement de la neige sous les terrasses ne touche aucune piste). |
| T6 | `etat-initial.json` | `buildings` (156 → 158) | l'immeuble Le France (Plagne Centre), jusque-là écarté parce que la piste Boulevard passe dessous, est construit en trois parties (deux ailes et une section en pont) : deux entrées de plus dans `BUILDINGS`. Le plafond de 150 immeubles étant atteint, le plus petit de la liste (par emprise) n'est plus placé. Tous les autres champs (position de départ, pistes, remontées, arbres, personnes, missions, crédits) restent identiques, comme le robot (113/115 pistes, 17/17 remontées) et le slalom. |
| T6 | `etat-initial.json` | `credits` | l'attribution mentionne l'emplacement des commerces d'OpenStreetMap (vitrines aux emplacements réels, logements ailleurs). Le nombre d'entrées de bâtiments reste 158 : les immeubles à commerces désormais gardés au bord des fronts de neige prennent la place des plus petits sous le plafond de 150. Robot et slalom identiques. |
| T8 | `etat-initial.json` | `credits` | l'attribution mentionne les bois et rochers d'OpenStreetMap (forêts et rochers aux emplacements réels, `tools/osm_landcover.py`). Position de départ, pistes, remontées, bâtiments, personnes et missions identiques. Nouveau fichier `rnd-pnj.json` : tirages des 12 premiers PNJ et nombre de bouquets lointains relevés sur T8a, pour vérifier que le placement des forêts et des rochers ne décale pas le générateur partagé (`vegetation.spec`). |
| S07 | `chalets-telephone.json` | nouveau fichier | relevé avant S07 (bâtiments, portes et obstacles de l'ordinateur et du téléphone, appels et triangles tactiles à 37 points), pour vérifier que seuls 18 chalets s'ajoutent sur téléphone. |
| S09 | `commerces.json` | nouveau fichier | relevé sur fbf5df6, avant S09, en Moyenne : signatures des pièces de S06 et type, dimensions, actions et écrans des 348 portes, pour vérifier que S09 ne change que le décor. |
| B45 | `chalets-telephone.json` | portes 39 et 73 seulement (x, z, y ; ordinateur et téléphone) | leur seuil était dans le socle vitré du France et dans un garde-corps : portes déplacées. Les autres portes, les bâtiments et les obstacles sont inchangés. |
| S10, lot 1 bis | `station-laser.json` | nouveau fichier | relevé LiDAR HD de l'IGN (hauteur au-dessus du sol, altitude des toits) dans les contours de la BD TOPO, écrit par `tools/bdtopo_ajouts.py`. |
| S10, lot 1 bis | `station-avant.json` | `existant-*` remplacé par `fixe-*` et `places-*` ; `vues-*` inchangé | les bâtiments d'origine sont recalés au laser. `fixe-*` (relief, pistes, remontées, chronos) est relevé sur la version d'avant le lot 1 bis ; `places-*` est le nouvel état. |
| S10, lot 1 bis | `etat-initial.json` | `buildings` (158 → 155) | trois volumes sans bâtiment réel retirés. |
| S10, lot 1 bis | `rnd-pnj.json` | `pnjN` (176 → 152) | deux terrasses de moins, donc moins de clients. Les tirages (`pnj`, `horizon`) sont inchangés. |
| S10, lot 1 bis | `chalets-telephone.json` | bâtiments, portes et obstacles ; `points` inchangé | bâtiments recalés. |
| S10, lot 1 bis | `commerces.json` | `rooms` et `s06` | les portes changent de numéro. Les pièces des 100 commerces présents avant et après sont identiques (graine conservée). |
