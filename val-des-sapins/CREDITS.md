# Crédits — Val des Sapins

Projet personnel, gratuit et **non commercial**. Adaptation libre et **non officielle** du secteur
Plagne Centre – Aime 2000 de La Plagne : aucun lien avec la station ni avec ses exploitants.

## Code intégré au jeu (licences permissives uniquement)

| Composant | Version | Licence | Source | Usage |
|---|---|---|---|---|
| Three.js | 0.187.0 (figée) | MIT | <https://github.com/mrdoob/three.js> | Rendu 3D, chargeur glTF, post-traitement (bloom, FXAA, AgX), ciel de Preetham (addon `Sky`, d'après A. J. Preetham, P. Shirley, B. Smits, *A Practical Analytic Model for Daylight*, 1999) |
| meshoptimizer — décodeur (fourni avec three.js) | 1.1 | MIT | <https://github.com/zeux/meshoptimizer> | Décompression des modèles EXT_meshopt_compression |
| Basis Universal — transcodeur (fourni avec three.js) | — | Apache 2.0 | <https://github.com/BinomialLLC/basis_universal> | Transcodage des textures KTX2 vers les formats GPU (ASTC, BC7, ETC2) |
| N8AO | 2.1.0 | CC0 1.0 (dépôt) ; ISC (paquet npm) | <https://github.com/N8python/n8ao> | Occlusion ambiante (rendu par défaut depuis T4 : Moyenne sur ordinateur, Haute, Ultra) |
| recast-navigation (recast-navigation-js) | 0.44.0 (figée) | MIT (enveloppe JS) ; Recast & Detour (© 2009 Mikko Mononen, licence zlib du dépôt recastnavigation) compilés dans le module WASM | <https://github.com/isaac-mason/recast-navigation-js> | Navmesh des pisteurs (T10), construite hors ligne (`web/tools/navmesh.mjs`) et chargée à la première poursuite |
| Rapier (`@dimforge/rapier3d-compat`, Dimforge) | 0.19.3 (figée) | Apache-2.0 (métadonnées du paquet npm) | <https://rapier.rs> | Ragdoll du joueur à la chute (T13), module WASM intégré chargé à la première chute |
| Fontsource — Barlow, Barlow Condensed | 5.3.0 | SIL Open Font License 1.1 (polices et paquets) | <https://fontsource.org/fonts/barlow-condensed> · <https://github.com/jpt/barlow> | Polices du HUD, servies avec le jeu |

## Outils de production (non intégrés au jeu)

| Outil | Licence | Usage |
|---|---|---|
| Vite 8.3.8 | MIT | Serveur de développement et construction de `dist/` |
| TypeScript 6.0.3 | Apache 2.0 | Typage (strict progressif) |
| Playwright 1.63.0 | Apache 2.0 | Tests automatiques (Chromium) |
| acorn, eslint-scope, magic-string | MIT / BSD-2-Clause / MIT | Découpage de `game.html` en modules (`web/tools/split-game.mjs`) |
| glTF-Transform 4.5.1 | MIT | Écriture des modèles compressés (`web/tools/build-assets.mjs`) |
| meshoptimizer 1.3.0 (encodeur) | MIT | Compression meshopt sans perte des modèles |
| ktx2-encoder 0.6.0 (encodeur Basis Universal en WASM, Apache 2.0) | MIT | Textures KTX2 UASTC + Zstandard |
| jpeg-js 0.4.4, pngjs 7.0.0 | BSD-3-Clause, MIT | Lecture des images sources avant encodage |
| Blender 5.3 (module Python `bpy`) | GPL 3 (outil seulement) | Modèles et textures (`blender/`) |

## Données

| Données | Licence | Traitement |
|---|---|---|
| IGN — BD TOPO® V3, couche « batiment » (édition 2026-09-15, service WFS de la Géoplateforme) | Licence Ouverte Etalab 2.0 (vérifiée sur data.gouv.fr, jeu « BD TOPO® » de l'IGN) | Emplacement, emprise, hauteur et étages des bâtiments depuis T5 bis (`tools/bdtopo_buildings.py`, provenance : `assets/plagne_buildings_source.json`) ; contours réels et hauteurs des bâtiments ajoutés par S10 (`tools/bdtopo_ajouts.py`, `assets/batiments_ajoutes.json`) |
| IGN — LiDAR HD, modèles numériques de hauteur (MNH) et de terrain (MNT), service WMS de la Géoplateforme (data.geopf.fr) | Licence Ouverte Etalab 2.0 | S10, lot 1 bis : place, taille et altitude de toit des bâtiments, calculées hors ligne (`tools/lidar_hd.py`, `tools/batiments_laser.py`, `tools/bdtopo_ajouts.py`). Le jeu n'embarque que le résultat (`assets/batiments_cales.json`, `assets/batiments_ajoutes.json`) ; les tests, un relevé réduit (`web/tests/baselines/station-laser.json`). |
| IGN — BD TOPO® V3, couches « troncon_de_route » et « equipement_de_transport » (service WFS de la Géoplateforme) | Licence Ouverte Etalab 2.0 | S10, lot 2 : axes, largeurs, ponts et tunnels des routes revêtues, contours de parkings (`tools/routes.py`, `assets/routes.json`) ; axes bruts gardés pour les tests (`web/tests/baselines/routes-ign.json`) |
| IGN — photographies aériennes (couche « ORTHOIMAGERY.ORTHOPHOTOS » de la Géoplateforme) | Licence Ouverte Etalab 2.0 | S10, lot 2 : contrôle des tracés et contours de quelques parkings levés à la main ; fond du plan de contrôle (`review/vues/S10/lot2-plan-apres.jpg`). S10, lot 3 : rangées de stationnement levées à la main (`tools/voitures.py`, `assets/voitures.json`) et plan de contrôle (`review/vues/S10/lot3-plan-apres.jpg`). Aucune photo dans le jeu |
| OpenStreetMap (parkings : contours) | ODbL 1.0 — © les contributeurs d'OpenStreetMap | S10, lot 2 : parkings absents de la BD TOPO (`tools/routes.py`, liste : `review/parkings_S10.md`) |
| OpenStreetMap (pistes, remontées, noms des bâtiments) | ODbL 1.0 — © les contributeurs d'OpenStreetMap | `tools/plagne_data.py` ; les bâtiments OSM d'avant T5 bis restent dans `assets/plagne_buildings_osm.json` pour les noms |
| OpenStreetMap (commerces : position, catégorie) | ODbL 1.0 — © les contributeurs d'OpenStreetMap | Vitrines aux emplacements réels depuis T6 (`tools/osm_shops.py`, liste : `review/commerces_osm.md`) ; noms et marques non repris dans le jeu (enseignes génériques) |
| OpenStreetMap (restaurants, bars et cafés : position, genre, terrasse déclarée) | ODbL 1.0 — © les contributeurs d'OpenStreetMap | Emplacement des terrasses depuis T5 ter (`tools/osm_venues.py`, extrait de l'API OSM, liste : `review/terrasses_osm.md`) ; noms commerciaux non repris dans le jeu |
| OpenStreetMap (bois et forêts, roche nue, éboulis : contours) | ODbL 1.0 — © les contributeurs d'OpenStreetMap | Emplacement des forêts et des rochers depuis T8 (`tools/osm_landcover.py`, même extrait de l'API OSM, rapport : `review/couverture_osm.md`) ; les essences ne sont pas dans les données : le mélange épicéas / mélèzes est un choix du jeu |
| IGN RGE ALTI (via tuiles Mapterhorn) | Licence ouverte Etalab 2.0 | Relief du secteur |
| Copernicus DEM GLO-30 (via tuiles Mapterhorn) | Licence Copernicus (libre, attribution) | Relief lointain et horizon |
| MakeHuman (via MPFB 2, commit épinglé) — maillage de base, morphes du corps et du visage, poids, unités d'expression | CC0 1.0 (assets ; le code GPL de MPFB n'est ni téléchargé ni exécuté) | Corps et visages des personnages (`blender/humans.py`, liste et empreintes : `tools/makehuman_fetch.py`) ; depuis T7, peau peinte par nos scripts (plus de texture photo MakeHuman) |

## Matières

| Matière | Source | Licence | Usage |
|---|---|---|---|
| Concrete013 | ambientCG — <https://ambientcg.com> | CC0 1.0 | Béton banché des immeubles de Plagne Centre (depuis T5) ; converti en KTX2 par `web/tools/proto-textures.mjs` |
| WoodSiding009, Planks037A | ambientCG — <https://ambientcg.com> | CC0 1.0 | Prototype de façade et de terrasse (`?proto=facade`), converties en KTX2 par `web/tools/proto-textures.mjs` |

L'attribution des données est affichée sur l'écran d'accueil et sur le plan des pistes.
Les références visuelles (photos de Wikimedia Commons) sont consultées sans être intégrées : liens, auteurs et licences
dans `review/references/README.md`. L'étude des outils se trouve dans `review/etude_outils.md`.
