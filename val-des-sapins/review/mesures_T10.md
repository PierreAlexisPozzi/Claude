# Mesures — tranche T10 (vigilance des pisteurs et poursuites)

Rendu logiciel (SwiftShader) : temps **indicatifs**. Règles et montants : ceux du jeu (aucun règlement réel de
station n'est repris).

## Vigilance (0 à 5 flocons)
| Infraction | Vigilance |
|---|---|
| Collision avec un skieur (chute) | +1,6 |
| Passage à moins de 3 m d'un skieur au-delà de 50 km/h | +0,6 (au plus toutes les 4 s) |
| Plus de 32 km/h en zone lente : à moins de 35 m d'un bâtiment de front de neige (commerce, terrasse ou gare, à moins de 350 m du nom d'un village ; S01) | +0,5 (toutes les 2,5 s, après 3 s de grâce à l'entrée) |
| Motoneige à plus de 30 km/h à moins de 15 m d'un skieur | +0,5 (toutes les 2,5 s) |

- **Indicateur** : 1 à 5 flocons, avec « Les pisteurs te surveillent » ou « Pisteurs à tes trousses ». Il prend la place
  du chrono, qui descend d'un cran. Il est caché à 0 flocon, ce qui laisse les états figés du HUD intacts.
- **Retombée** :
  - sans poursuite, 0,04 flocon par seconde ;
  - pendant une poursuite, rien tant que les pisteurs t'ont approché à moins de 160 m dans les 2 dernières minutes ;
  - **caché en forêt**, 0,12 par seconde.
- **Rien avant le départ** : le robot et le slalom, qui ne démarrent pas la partie, ne sont jamais concernés ; leurs
  résultats restent identiques.

## Poursuites
- **Départ** : à partir de 2 flocons, 1 pisteur (2 à 3 flocons, 3 à 4 et plus) part de la gare de remontée la plus proche
  (entre 90 et 700 m).
- **Vitesse** : 9 à 15 m/s selon la vigilance, plus en descente, au pas de patineur en montée.
- **Trajet** : chemin recalculé toutes les 1,2 s sur la navmesh. Les pisteurs contournent les arbres isolés et
  n'entrent pas dans les bois ; ils attendent en lisière.
- **Rattrapé** (à moins de 2,2 m) :
  - amende de 20 € par flocon, prise dans le porte-monnaie sans dette (si le porte-monnaie ne suffit pas, on en reste
    là) ;
  - retour au **poste de secours** (cabane en bois, croix blanche sur fond rouge, près de la pisteuse Élodie) ;
  - rappel des règles par un pisteur ;
  - vigilance remise à zéro.
- **Rendu** : les pisteurs sont 3 places de plus dans le squelette instancié des PNJ, avec une veste rouge et noire, sans
  tirage du générateur partagé.
- Aucun tirage aléatoire : tout dépend des positions et de l'horloge du jeu.

## Navmesh (recast-navigation 0.44.0, MIT ; Recast & Detour, zlib)
Construite **hors ligne** par `web/tools/navmesh.mjs` (lancé par `npm run assets`). Rapport : `review/navmesh_T10.json`.

| | Valeur |
|---|---|
| Relief triangulé (6,25 m) | 319 418 triangles gardés, 81 990 retirés (bois, roche nue et éboulis d'OSM, bâtiments + 3 m) |
| Réglages | voxels de 2 m × 0,5 m, pente jusqu'à 42°, tuiles de 64 voxels |
| Résultat | 416 tuiles, 9 837 polygones |
| Fichier | `assets/nav/navmesh.bin` : 516 Ko compressés (1,6 Mo bruts), hors manifeste |
| Construction | 1,6 s (relief) + 2,8 s (Recast) |
| Requête (Plagne Centre → Aime 2000) | 1,8 ms, 11 points |

- Le module WASM (728 Ko, 220 Ko compressé) et la navmesh ne sont chargés qu'**à la première poursuite**. Le démarrage
  n'est pas alourdi. En attendant, ou hors ligne sans la navmesh, les pisteurs vont droit vers le joueur et s'arrêtent
  en lisière des bois.
- Le relief du jeu est retouché (pistes damées, abords des bâtiments) : jusqu'à quelques mètres d'écart avec le relief
  brut de la navmesh, absorbés par une tolérance verticale de recherche ; les pisteurs suivent le relief du jeu.

## Contrôles
- `patrol.spec` :
  - rien avant le départ ;
  - navmesh chargée, chemin trouvé, et un point dans un bois a son plus proche voisin navigable hors du bois ;
  - à 2 flocons, un pisteur rattrape le joueur à l'arrêt en 43 s de jeu : amende de 40 €, porte-monnaie de 100 à 60 €,
    retour au poste de secours, vigilance à zéro ;
  - caché en forêt à 3 flocons : 2 pisteurs envoyés, pas de nouvelle amende, vigilance à zéro en moins d'une minute,
    pisteurs repartis.
- `hud.spec` : état « vigilance » (3 flocons) sans chevauchement, dans les trois formats.
- `vegetation` : les 3 pisteurs s'ajoutent à la fin de la liste des PNJ (179 au lieu de 176), sans tirage du générateur
  partagé ; la suite des PNJ d'avant reste identique au tirage près.

## Coût et tests
- Plagne Centre, préréglage Moyen : **580 appels de dessin sur ordinateur, 348 sur tactile**, comme en T9 (plafonds
  1 700 / 400) ; triangles inchangés (8,06 M / 4,02 M). Les pisteurs sont 3 places de plus dans le squelette instancié
  des PNJ (aucun appel de dessin en plus). La cabane du poste de secours (5 maillages, un par matière) est hors du champ
  de la mesure de Plagne Centre ; vue de près, elle ajoute au plus 5 appels.
- État jouable en 11,0 s sur ordinateur (rendu logiciel, indicatif) : la navmesh et son module ne sont pas chargés au
  démarrage.
- `npm test` : **43 tests au vert** (dont `patrol`) : 42 au premier passage, puis `vegetation` relancé seul sur la même
  version après correction du test (décompte des PNJ, ci-dessus) ; `views` lancé seul ; les 2 tests de prototypes T3
  restent ignorés. Robot et slalom identiques à la référence.
- Planches : `planche_T10_poursuite.jpg` (vues nouvelles, sans équivalent avant), `planche_T10_telephone.jpg` (T9 / T10).
- Vues de référence : 99 sur ordinateur ; 25 sur téléphone sur 30, la capture ayant été arrêtée par la limite de durée
  des tâches de fond (2 h). Manquent sur téléphone les trois mises en scène des pisteurs, `ui-forfaits-rene` et
  `jeu-portrait`.

## Limites
- Les pisteurs ne prennent pas les remontées et ne sortent pas de leur secteur ; à plus de 700 m d'une gare, personne
  ne part.
- La navmesh suit le relief brut (pistes damées et abords des bâtiments retouchés dans le jeu, quelques mètres
  d'écart) ; elle n'est pas reconstruite si le relief du jeu change.
- Pas de dialogue de négociation ni d'amende contestable ; une seule règle de retombée de la vigilance par situation.
