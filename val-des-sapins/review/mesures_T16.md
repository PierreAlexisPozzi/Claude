# T16 — entrer dans les bâtiments

Demandé : « Dans le gameplay, ajoute la possibilité de rentrer dans des bâtiments (immeuble, cabine de télésiège,
chalets, etc). Ajoute plus de variétés d'intérieurs et pour les télésièges c'est des postes de contrôle ».

## Ce qui a été fait

- **Portes** (`src/game/doors.ts`) : 348 portes, un seul maillage instancié (un appel de dessin).
  - Immeubles (barres, tours, paquebot, résidences de bois) : sur la façade avant (front de neige), à l'écart des
    commerces et des terrasses ; deux sur les façades de plus de 34 m.
  - Chalets : une porte sur la façade avant.
  - Commerces d'OpenStreetMap : la porte vitrée de la vitrine.
  - Remontées : la cabine d'exploitation de chaque gare (aval et amont) ; pour les télécabines, une salle de commande
    dans la halle.
  - Seuil (1,2 m devant la porte) libre : ni bâtiment, ni terrasse, ni obstacle, ni lampadaire, ni pente de plus de 35°,
    à plus de 4 m de tout point d'embarquement (E y fait toujours monter) et de 3 m des arrivées. Porte posée sur la
    neige ; si la neige est à plus de 1,2 m sous le rez-de-chaussée (immeuble sur la pente), c'est un local à skis au
    niveau de la neige, ou un logement desservi par là.
- **Pièces** (`src/game/rooms.ts`) : construites à l'entrée, jamais au démarrage, d'après la graine de la porte (aucun
  tirage du générateur partagé). 12 types ; dimensions, palette (murs, sols, tissus, bois), côté (miroir) et meubles
  varient d'une porte à l'autre.
- **Intérieur** (`src/game/interiors.ts`) :
  - le monde se fige (comme le mode photo) ; la chaîne de rendu passe sur la scène de la pièce (rendu, occlusion
    ambiante à l'échelle d'une pièce) ;
  - vue par les fenêtres : le monde capturé à l'entrée par une caméra cubique posée à la fenêtre (à l'étage du
    logement, au centre de la cabine, dans la halle), sans recalcul des ombres, orientée comme la façade ;
  - éclairage fixe (même nombre de lumières pour toutes les pièces : aucun nuanceur recompilé d'une pièce à l'autre) :
    lumière de surface sur la fenêtre principale et ciel le jour, trois lampes (dont le feu de cheminée, qui vacille) ;
  - marche à la première personne, collisions avec les murs et les meubles ; E : l'action proche ; Échap : sortir ;
  - postes de contrôle : écrans vivants, arrêt / remise en marche de la remontée.
- **Pré-compilation** : les matières des pièces sont compilées à l'approche de la première porte.

## Mesures

- **Portes** : 348 (189 d'immeubles, 107 de commerces, 34 postes de contrôle, 18 de chalets) ; placées au démarrage en
  moins d'une milliseconde ; un appel de dessin (vérifié : un de plus quand le maillage est visible).
  - par type de pièce : 72 deux-pièces, 61 studios, 40 locaux à skis, 16 halls, 18 chalets, 29 postes de télésiège ou
    de téléski, 5 postes de télécabine, 30 magasins de sport, 45 bars et restaurants, 21 bureaux, 8 commerces de
    bouche, 3 boutiques ;
  - refus (seuils essayés puis écartés, une porte essayant plusieurs places) : commerce voisin 21, sur une terrasse 17 +
    13, contre une vitrine de commerce 23, obstacle 6, pente 3 + 3 + 2, dénivelé de gare 5 ; 2 gares sur 36 sans poste
    (amont du Golf et du Funiplagne) ;
  - seuil le plus proche d'un point d'embarquement : 7,7 m ; d'une arrivée : 5,2 m ; aucune porte à portée au point
    d'embarquement des 18 remontées.
- **Pièces** (les 348, sans les afficher) : point d'apparition libre partout ; sortie, pupitre et comptoir atteignables à
  pied ; au moins 96 % du sol libre accessible depuis l'entrée ; 205 variantes distinctes (type, dimensions, nombre de
  pièces de mobilier, volumes de collision) ; 12 types.
- **Entrée** : construction de la pièce 1 à 57 ms ; capture de la vue 23 à 123 ms, mais c'est le temps d'envoi des six
  rendus du monde au processeur graphique, pas leur exécution (non attendue) : le coût réel de l'entrée, environ six
  images du monde, reste à mesurer sur un vrai appareil. 9 à 23 appels de dessin dans une pièce (chalet : 23, avec les
  flammes).
- **Téléphone** : 268 portes (moins d'immeubles chargés : 90 au lieu de 150), aucun chalet ; postes de contrôle
  identiques.
- **Orientation de la vue** vérifiée : un repère rouge posé à 30 m dans l'axe de la façade apparaît au centre de la
  fenêtre, un repère vert posé à sa droite apparaît à droite. Le skieur, debout sur le seuil, est masqué pendant la
  capture (correctif après la publication v66).
- **Plagne Centre (Moyenne)** : 612 appels de dessin sur ordinateur, 365 sur tactile (611 / 364 avant : les portes) ; la
  nuit 603 / 365 ; plafonds 1 700 / 400.
- **Tests** : suite complète sur `e5e0f4d` : **53 au vert, 2 ignorés** (45,9 min) ; robot 113/115 pistes, 17 chutes,
  18/18 remontées, identique à `game.html`. Après le correctif des portes (`4dc50fc`) : `interieurs`, `perf` (×2),
  `lampadaires` (×2), `nuit`, `boot`, `hud` (×3) et `robot` : 11 au vert. HUD : 21 états sans chevauchement dans les
  trois formats (19 avant, plus « devant une porte » et « dans une pièce »). Version finale (`9eecfe7`, avec T16b et
  les correctifs) : suite complète **54 au vert, 2 ignorés** (46,8 min) ; robot identique à `game.html`. Puis le
  commerçant appelé au comptoir est celui de la vitrine (et non d'une vitrine voisine) : `interieurs` au vert.
- **Correctif en cours de tranche** : les portes étaient invisibles au premier commit (la sphère englobante d'un maillage
  instancié est celle de sa géométrie dans ce projet ; `computeBoundingSphere()` la vidait). Repéré au relevé des
  appels de dessin, corrigé, et désormais vérifié par `interieurs`.

## Calibrage de la lumière

- Premier essai : pièces blanches, délavées. Cause mesurée (luminance moyenne au centre de l'image, en coupant chaque
  source tour à tour) : l'environnement « pièce » de three.js (`RoomEnvironment`, très lumineux) ; la pièce trop claire
  déclenchait aussi le bloom sur toute l'image (voile). Réglage retenu : environnement à 0,3–0,4 % (reflets seulement),
  lampes 1,5 × leur valeur nominale la nuit (0,55 de jour), lumière de fenêtre 2 nits, ciel 0,03–0,21.

## Limites

- Intérieurs inventés (aucun relevé des vrais logements, commerces ou postes de La Plagne) ; pièces plus grandes que la
  place réelle derrière la porte.
- La vue des fenêtres est fixe pendant la visite (le monde est figé) ; personne à l'intérieur.
- Les skieurs ignorent l'arrêt d'une remontée comme sa fermeture de nuit : ceux qui sont sur les sièges restent
  immobiles, la file attend.
- Deux gares sur 36 sans poste de contrôle (gare amont du Golf et du Funiplagne : seuil en pente ou en contrebas).
- Les fenêtres peintes vues de l'extérieur (atlas de pièces) ne correspondent pas aux pièces visitables.

# T16b — pisteurs sur la carte

Demandé : « lorsque les pisteurs nous cherchent, il faut voir leur emplacement sur la carte pour essayer de leur
échapper ».

- Pastille rouge à croix blanche et pointe de direction pour chaque pisteur à ta recherche, sur la mini-carte (épinglée
  au bord hors du cadre) et sur le plan ; ✚ rouge dans le bandeau-boussole pour le plus proche.
- Cercle rouge pâle de 160 m : à découvert et à moins de 160 m, il te garde en vue. Au-delà (ou caché dans les bois),
  sa vigilance retombe au bout de 2 minutes et il finit par rentrer. Il te poursuit quelle que soit la distance.
- Mesuré sur l'image (`carte-pisteurs`) : à la position calculée, 104 pixels rouges sur la mini-carte et 175 sur le plan
  pendant la poursuite, 0 quand les pisteurs rentrent ; ✚ affiché puis masqué.
- Vues : `pisteurs-poursuite`, `ui-vigilance`, `plan-poursuite`, avant (T16) / après.

# T16c — pisteurs, après le test de jeu

Source : `review/playtest/rapport_2026-11-29.md` (agent testeur-de-jeu).

- **Bloquant corrigé** : « trop vite dans la station » s'appliquait sur toutes les pistes (le test était l'index de la
  piste sous le joueur). Mesuré par le testeur : 9 à 13 infractions par descente, poursuite à chaque piste. Désormais,
  la règle ne vaut qu'à moins de 35 m d'un bâtiment. Test : sur la piste Mira, loin de tout bâtiment, 10 s à 15 m/s,
  aucune infraction ; au pied d'un immeuble, infraction.
- **Le cercle de 160 m dit vrai** : à découvert dans ce rayon, le pisteur te voit et te suit ; sinon il va où il t'a vu
  pour la dernière fois et t'y cherche. Test : poursuite lancée, joueur posé à 450 m à découvert : pas rattrapé
  (pisteur jamais à moins de 458 m), vigilance retombée, pisteur rentré.
- **Fuite expliquée** : toast au début de la poursuite, « Caché dans les bois » dans le bandeau, légende du plan.
- **Tests** (commit `eaf89a7`) : suite complète **55 au vert, 2 ignorés** (47,2 min), robot identique à `game.html`.
- **Téléphone** : pastilles et cercle 1,9 fois plus grands sur la mini-carte. La boussole reste masquée sur téléphone
  (comme avant) : le ✚ n'y apparaît donc pas.
