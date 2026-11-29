# Mesures — tranche T15, première partie (T15a : crépuscule, nuit, remontées fermées)

Rendu logiciel (SwiftShader) : temps **indicatifs**. Horaires d'ouverture : ceux du jeu (fictifs).

## Ce que couvre T15a
- **L'aspect selon l'heure** du soleil (`SKY.hour`) : crépuscule et nuit, ciel, ambiance, brume.
- **Les remontées fermées la nuit.**
- **Ce qu'on en voit en jeu aujourd'hui** : en jouant, l'heure reste celle du départ (10 h). On ne la change que dans le
  **mode photo** (ordinateur : touche P ; téléphone : Plus, puis Photo), dont le curseur d'heure allait de 8 h à 18 h :
  seule la fin du crépuscule était visible, jamais la nuit. Il va maintenant de **5 h à 23 h** (aube, crépuscule et nuit).
  Le mode photo fige le monde : les remontées fermées et le refus d'embarquer ne se voient donc pas en jeu ; ils sont
  prêts pour l'horloge continue (T15b) et vérifiés par `nuit.spec`.
- **Hors de T15a (T15b)** : l'horloge continue (la journée qui avance en jouant), la météo (neige, brouillard) et des
  lampadaires. Le plan les prévoit ; ils demandent un éclairage cuit plus rapide (aujourd'hui ~0,3 s par changement
  d'heure, voir plus bas).

## Avant T15a
- Mesuré en sonde à 17 h 36 (soleil à −1,8°) et à 21 h : ciel entièrement noir, neige éclairée comme à midi par la
  lumière d'ambiance (hémisphère, fixée à 0,32 quelle que soit l'heure).
- Sans cette lumière, la luminosité moyenne de la neige passe de 52 à 0,7 (sur 255) ; sans la carte d'environnement, de
  52 à 40. L'ambiance est donc ce qui compte la nuit.

## Crépuscule et nuit
- **Poids de nuit** : 0 quand le soleil est à plus de 4° au-dessus de l'horizon, 1 en dessous de −12° (fin du
  crépuscule nautique). **Bande de crépuscule** entre −12° et +4°. Les mêmes seuils servent au ciel, à l'ambiance et à
  la brume.
- **Ciel** (nuanceur du ciel) :
  - dégradé bleu nuit, plus clair à l'horizon ;
  - lueur orangée du côté du soleil couché, pendant le crépuscule ;
  - étoiles quand le soleil est à plus de 7° sous l'horizon.
- **Ambiance** : 0,32 le jour, 0,30 la nuit, avec une teinte bleutée de clair de lune (environ deux fois moins de
  lumière que le jour). La neige reste lisible : luminosité moyenne de 25 sur 255 à 21 h (sonde), au lieu de 3,6 avec
  une première teinte plus sombre, écartée.
- **Brume et fond** : bleu nuit (et lueur du couchant au crépuscule), mélangés à la couleur de l'horizon du ciel
  physique selon le poids de nuit.
- **Fenêtres** : les intérieurs des fenêtres, déjà peints (T5), ressortent d'eux-mêmes la nuit. Aucune lumière ni
  matière n'a été ajoutée.
- **De jour, rien ne change** : le poids de nuit est exactement nul au-dessus de 4°. À 10 h, l'ambiance (0,32), la brume
  (`ccd9d9`) et le fond (`9cb2b3`) gardent leurs valeurs d'avant T15, ce que vérifie `nuit.spec`.

| Heure | Soleil | Poids de nuit | Crépuscule | Ambiance | Brume |
|---|---|---|---|---|---|
| 10 h | jour | 0 | 0 | 0,32 | `ccd9d9` (inchangée) |
| 7 h 24 | +8,3° | 0 | 0 | 0,32 | ciel physique (inchangé) |
| 17 h 36 | −1,8° | 0,30 | 0,99 | 0,31 | `413a42` |
| 21 h | −36,5° | 1 | 0 | 0,30 (bleutée) | `2b3447` |

## Mode photo de nuit
- Sonde à Plagne Centre (Moyenne), curseur réglé comme par le joueur (évènement `input`), ordinateur et téléphone :

| Heure | Poids de nuit | Crépuscule |
|---|---|---|
| 6 h | 0,68 | 0,59 |
| 17 h 45 | 0,44 | 0,89 |
| 21 h | 1 | 0 |

- Aucune erreur de compilation de nuanceur, ni sur ordinateur ni sur téléphone, ni dans aucun préréglage à 21 h (Basse,
  Moyenne, Haute, Ultra sur ordinateur ; Basse et Moyenne sur téléphone). Les fenêtres sont allumées dans tous les
  préréglages ; Basse donne la même image que Moyenne (écart 0), Haute et Ultra en diffèrent peu (écart moyen 1,0 sur 255).
- Images : `review/vues/T15-photo/` (ordinateur et téléphone), planche `planche_T15_photo.jpg`.
- `photo.spec` règle le curseur à 21 h puis à 5 h 30 (un curseur resté borné à 18 h ramènerait 21 à 18), et vérifie
  qu'en sortant on retrouve exactement le jour (ambiance 0,32, fond `9cb2b3`, brume `ccd9d9`, remontées ouvertes).

## Remontées
- Ouvertes de 8 h 45 à 17 h (horaires du jeu). Fermées : sièges, perches et cabines s'arrêtent (sauf la remontée sur
  laquelle se trouve le joueur, qui termine sa montée), et l'embarquement est refusé (« Remontée fermée · Les remontées
  ouvrent à 8 h 45 et ferment à 17 h 00 »).
- `nuit.spec` : à 21 h, la remontée ne bouge pas en 2 s et le joueur reste au pied ; à 10 h, elle tourne.

## Vues et planches
- Vues nouvelles : Plagne Centre à l'aube (7 h 24), au crépuscule (17 h 36) et de nuit (21 h), avec la même caméra que la
  vue d'ensemble du village (ordinateur et téléphone).
- **Avant / après dans les mêmes conditions** : les mêmes vues, dans le même ordre de capture, sur la version T14
  (`review/vues/T15-avant/`) et sur la version T15a (`review/vues/T15/`). Écart moyen par pixel (sur 255) :

| Vue | Ordinateur | Téléphone | Ce qui change |
|---|---|---|---|
| Vue d'ensemble (10 h) | 0 (max 0) | 0 (max 0) | rien |
| Mi-distance (10 h) | 0 (max 0) | 0 (max 0) | rien |
| Aube (7 h 24) | 0,10 | 0,10 | seulement les sièges des remontées, arrêtées avant 8 h 45 (vérifié sur l'image des écarts) |
| Crépuscule (17 h 36) | 12,0 | 11,5 | ciel (lueur du couchant au lieu du noir), brume, ambiance |
| Nuit (21 h) | 27,8 | 26,7 | ciel bleu nuit étoilé au lieu du noir, neige au clair de lune au lieu de l'éclairage de jour |

- **Garde de jour** sur les vues de T14 (départ, carnet, téléphone), avant la clôture : écart moyen 0,001 au plus. C'est
  cette garde qui a détecté le défaut du premier commit (ciel et carte d'environnement noirs, même de jour : écart
  moyen 29,6), corrigé dans `6109964` (`review/vues/T15-jour/`, version corrigée).
- Planches : `planche_T15_heures.jpg` (ordinateur), `planche_T15_telephone.jpg`.

## Coût et tests
- Plagne Centre, préréglage Moyen (`perf.spec`, 10 h) : **581 appels de dessin sur ordinateur, 349 sur tactile**,
  triangles 8,21 M / 4,15 M, comme en T14.
- Même endroit à 21 h (sonde, rendu logiciel) : **570 appels sur ordinateur, 348 sur tactile** (8,09 M / 4,15 M
  triangles), sous les plafonds (1 700 / 400). La cause de la légère baisse n'a pas été isolée.
- Changer l'heure coûte 0,18 à 0,27 s (éclairage recuit ; mesuré en T15a, l'en-tête de `daylight.ts` annonçait 1 à
  2 s), d'où l'horloge continue reportée en T15b.
- Suite complète sur le commit `6109964` : **48 tests au vert, 2 ignorés** (prototypes T3), dont `nuit`. Robot 113/115
  pistes, 17 chutes, 17/17 remontées, identique à la référence ; slalom identique ; HUD : 19 états, aucun chevauchement.
- `nuit.spec` relève aussi les erreurs de compilation des nuanceurs dans la console : aucune.
- Après l'élargissement du curseur d'heure du mode photo (`8d9a9d7`), suite complète relancée : **48 au vert, 2
  ignorés**, robot identique (113/115 pistes, 17 chutes), 581 / 349 appels de dessin. Version publiée : v62.

## Limites
- **L'heure ne change pas en jouant** : la nuit ne se voit qu'en mode photo. Horloge continue, météo et lampadaires :
  T15b.
- **Téléphone** : sur la vue d'ensemble de nuit, les immeubles éloignés restent sombres, sans fenêtres allumées. C'était
  déjà le cas avant T15a (`vues/T15-avant/telephone`) ; la cause n'a pas été isolée. De près (mode photo), les fenêtres
  sont allumées.
- **Remontées fermées** : les PNJ ne consultent pas les horaires (`npcs.ts`) ; lu dans le code, non mesuré. Sans effet en
  jeu aujourd'hui (l'heure ne change qu'en mode photo, qui fige le monde), mais avec l'horloge continue, les files
  s'allongeraient et les passagers resteraient sur les sièges à la fermeture : à traiter en T15b.
- Pas de lune ni d'ombres de nuit : la lumière de clair de lune est une ambiance uniforme.

## Pour T15b (préparation, rien n'est livré)
- **Coût d'un changement d'heure**, par étape (sonde à Plagne Centre, Moyenne, rendu logiciel, cinq heures différentes) :

| Étape | Ordinateur | Téléphone |
|---|---|---|
| ensoleillement cuit du relief (`rebakeSun`) | 143 à 195 ms | 212 à 232 ms |
| carte d'environnement (`buildEnvironment`) | 43 à 53 ms | 41 à 52 ms |
| ciel, brume, soleil, nuit | moins de 1 ms | moins de 1 ms |
| total | 186 à 238 ms | 253 à 285 ms |

  L'horloge continue ne peut donc pas refaire ces deux étapes à chaque image : il faudra les étaler sur plusieurs images,
  ou ne les refaire que toutes les quelques minutes de jeu, avec un fondu.
- **Décisions à prendre** (avec toi) :
  - durée d'une journée de jeu, heure de départ ;
  - heure gardée dans la sauvegarde ou non ;
  - robot et vues de référence : les tests supposent 10 h ; l'heure devra y rester fixe.
- **À faire avec l'horloge** :
  - les PNJ qui rentrent à la fermeture des remontées ;
  - les lampadaires ;
  - les fenêtres allumées au loin.

  La marge d'appels de dessin sur tactile est de 51 (349 sur 400).


# T15b — nuit jouable : heure au choix, lampadaires, lampe frontale, remontées en nocturne

Demandé : lampadaires allumés la nuit dans les villages et sur **toutes les pistes**, lampe frontale pour le hors-piste ;
**heure au choix** pour jouer de nuit (et non une horloge continue) ; **remontées ouvertes jusqu'à 23 h**.

## Heure de jeu
- Écran d'accueil : groupe « Heure » (Jour 10 h, Crépuscule 17 h 36, Nuit 21 h), à côté de « Image ». En jeu : touche U ;
  sur téléphone : Plus › Heure. Le choix est gardé (clé `valdessapins.hour`) et repris au chargement suivant.
- Sans choix enregistré, l'heure reste 10 h : robot, tests et vues de référence ne changent pas.
- Remontées ouvertes de 8 h 45 à 23 h (nocturne) : à 21 h, elles tournent et on embarque (`nuit.spec`) ; à 23 h 30,
  fermées (seulement visible en mode photo, curseur jusqu'à 23 h).

## Lampadaires
- **1 763 lampadaires** : 995 mâts de 8 m le long des pistes (un tous les 44 m, en quinconce, au bord de la piste) et 768
  lampadaires de rue de 4,8 m autour des immeubles (tous les 14 m).
- Jamais dans un bâtiment ou une terrasse, dans le couloir d'une piste (largeur nominale ; les grandes zones damées
  d'OSM restent permises, comme les fronts de neige), sous une remontée, dans un tunnel, contre un arbre ou un obstacle,
  ni sur une pente de plus de 40° (`lampadaires.spec` les recompte tous : aucun écart).
- **Toutes les pistes** : sur les pistes de plus de 120 m, jamais plus de 140 m sans lampadaire (le plus souvent 88 m
  au plus). 11 tronçons courts n'en ont aucun : accès aux télésièges et liaisons de 12 à 92 m, coincés entre gare,
  remontée et autres pistes.
- Placés en dernier, sans tirage du générateur partagé ni écriture dans les grilles du jeu : robot, PNJ et trajets
  inchangés. **Visuels seulement** : on ne les heurte pas.

## Lumière
- **Sur la neige** : carte d'éclairement précalculée (2 m), loi en cos / d² depuis la tête de chaque lampadaire, lue par
  le nuanceur du relief ; nulle le jour (multipliée par 0). L'ensoleillement cuit ne s'applique plus qu'au soleil : le
  jour, le relief rend exactement comme avant (garde ci-dessous).
- **Sur le reste** (skieur, façades, arbres) : 4 lumières ponctuelles (2 sur tactile) posées sur les lampadaires les plus
  proches de la caméra ; la neige les ignore (la carte s'en charge, pas de double éclairage).
- **Halos** : têtes lumineuses et halos la nuit ; lumière chaude (LED blanc chaud).
- **Lampe frontale** (touche L, Plus › Frontale) : projecteur sur le casque, dans l'axe du skieur.
- Le jour, aucune lumière n'est ajoutée à la scène. La nuit, le nombre de lumières est fixe (frontale comprise, éteinte
  = intensité nulle) : allumer la frontale ne recompile aucun nuanceur (99 programmes avant et après, `lampadaires.spec`).

## Contrôles mesurés (`lampadaires.spec`, à 21 h, rendu logiciel)
| Mesure | Valeur |
|---|---|
| Luminance de la neige, vue plongeante, sous un mât de piste | 162 / 255 |
| … à mi-chemin du suivant (22 m) | 75 |
| … hors-piste, à plus de 180 m de tout lampadaire | 32 |
| Devant le skieur hors-piste, frontale éteinte / allumée | 17 / 31 |

## Ragdoll (constat pendant T15b)
- La suite de T15b a fait échouer `ragdoll` (bassin à 0,52 m du sol en fin de chute, pour 0,35 m au plus). Cause : l'axe
  de la chute (`P.crashAxis`) est tiré par `Math.random`, dont la suite (à graine fixe dans les tests) dépend de tout ce
  que le jeu crée au chargement — three.js tire un identifiant par objet. Les lampadaires ajoutent des objets : l'axe a
  changé. Le corps simulé est identique avant la chute (pose et vitesse vérifiées au millionième).
- Sur 6 axes de chute fixés : 4 finissent au sol (bassin à 0,11–0,17 m), **2 non (0,51 et 0,95 m)**. C'est une limite du
  ragdoll depuis T13, que le test ne voyait pas parce que le tirage était favorable.
- Le test fixe désormais l'axe de la chute (graine propre au test) : il ne dépend plus du reste du jeu. La limite reste à
  corriger (prolonger la chute jusqu'à ce que le corps soit posé, ou l'y aider).

# T15c — gares des remontées, sièges au niveau du quai, sortie des télésièges

Demandé : retravailler les gares des télésièges et télécabines, **le Colorado pour qu'il ressemble au vrai** ; les sièges
étaient trop hauts en gare ; à l'arrivée, on tombait sur le bâtiment, qui cachait les pistes à prendre.

## Sources (Colorado)
- Reportage « TSD6 du Colorado » de remontees-mecaniques.net (texte de 2009, photos de 2008, auteur Geofrider) :
  <https://www.remontees-mecaniques.net/bdd/reportage-2295.html>. Télésiège débrayable 6 places Poma (1995), **gares
  Omega à couvertures basses**, structures posées sur un massif de béton en Z, gare motrice en aval (1976 m), gare de
  tension en amont (2278 m), 93 sièges, 3 000 personnes/heure. Aucune source trouvée sur un remplacement depuis.
- Les photos ont servi de référence visuelle seulement : elles ne sont pas versionnées ni reprises dans le jeu.
- Autres appareils, d'après les fiches du même site : Bécoin = débrayable 6 places Leitner ; Golf et Boulevard =
  télésièges à pinces fixes Poma. Pas de photos de leurs gares : elles sont refaites de façon générique.

## Gares (`fauna.ts`)
| Style | Appareils | Aspect |
|---|---|---|
| Omega (d'après photos) | Colorado | capot long et bas à pans coupés, blanc à joints de panneaux, liseré noir et bande rouge ; massif de béton beige ; capot noir de la motorisation sur la gare aval, petit capot rouge sur la gare amont ; cabine d'exploitation en bois ; sans logo ni inscription |
| débrayable générique | Bécoin, Bergerie, 1800, Mélèzes | capot long sur portique d'acier, hublots |
| pinces fixes | Golf, Boulevard | poulie sous un petit capot rond sur un fût, caisson au pied |
| télécabine | Télémétro, Télébus | halle vitrée fermée, toit enneigé, quai |

## Sièges au niveau du quai (`lifts.ts`)
- Avant : le câble passait à 6,8 m au-dessus du sol aux gares de télésiège (7,6 m pour les télécabines), soit une
  assise à environ 4,4 m du quai.
- Maintenant, près des gares, sièges et cabines descendent : assise à 0,50–0,54 m à l'embarquement et au débarquement
  sur les 7 télésièges, plancher des cabines à 0,35 m ; le profil suit le relief au mètre près, jamais à moins de 0,4 m
  de la neige (0,25 m pour les cabines) ; raccord de 12 m après le quai (`gares.spec`).
- **Le tracé du câble et la longueur des lignes ne changent pas** (au millimètre) : durées de trajet, robot et parité
  avec `game.html` inchangés. Le joueur et les PNJ assis suivent leur siège.

## Sortie des télésièges et télécabines (`exits.ts`)
- Avant : le joueur était posé sur le point de sortie d'origine, souvent face à la gare (au 1800 : sous le capot).
- Maintenant, pour le joueur seulement (le point d'origine reste celui des PNJ, des missions et du départ) :
  - **sorties** : les pistes qui passent à moins de 160 m de la gare d'arrivée, plus bas qu'elle (4 au plus) ;
  - **point d'arrivée** : autour de la gare (16 à 60 m), hors de toutes les gares, des immeubles, des terrasses et des
    obstacles, sur une pente skiable ; la gare derrière ou de côté ; la caméra de poursuite hors de toute gare ;
  - **cap** vers les sorties les plus proches (un point de chaque piste ~48 m plus bas) ;
  - **bandeau** d'arrivée : « Arrivée · altitude · remontée », puis les sorties avec leur direction (← ↖ ↑ ↗ → ↓).
- `sorties.spec` (vraie montée sur chacune des 9 remontées) : joueur au point d'arrivée (écart 0), gare à plus de 70°
  de l'axe de la caméra (79 à 151°), une sortie à moins de 60° (2 à 13°), flèches dans le bandeau.

## Coût et tests (T15b + T15c, commit `e3f9646`)
- Plagne Centre, préréglage Moyen, 10 h (`perf.spec`) : **598 appels de dessin sur ordinateur, 359 sur tactile**
  (581 / 349 avant). Lampadaires : 2 appels (mâts, têtes) ; gares : quelques appels de plus (une instance par pièce et
  par matière dans l'assemblage). Plafonds : 1 700 / 400 ; la marge tactile passe de 51 à 41.
- À 21 h, frontale allumée (`lampadaires.spec`) : 589 / 359 en Moyenne ; Basse 443, Haute 589, Ultra 619 sur ordinateur ;
  aucun nuanceur en erreur, dans aucun préréglage, sur ordinateur comme sur tactile.
- Suite complète : **51 tests au vert, 1 en échec, 2 ignorés** (prototypes T3). L'échec : `trajets`, qui recalculait la
  place des passagers PNJ sans l'abaissement des sièges en gare (6,8 m d'écart près des gares) ; le test tient compte
  de l'abaissement, relancé seul sur la même version : au vert (écart ~0).
- **Robot : 113/115 pistes, 17 chutes, 17/17 remontées, identique à `game.html`** (il vérifie l'arrivée au nouveau point
  de sortie du joueur ; la longueur des lignes est inchangée).
- `ragdoll` à graine fixe : bassin à 0,17 m en fin de chute.

## Vues et planches (T15b + T15c)
- Vues sur la version finale (`review/vues/T15c/`) : Plagne Centre à l'aube, au crépuscule et de nuit, piste éclairée,
  hors-piste à la frontale, gares (Colorado aval et amont, Bécoin, Golf, Télémétro), arrivées du Colorado et de la
  Bergerie. « Avant » des gares et des arrivées : version T15b (`review/vues/T15c-avant/`).
- **Garde de jour**, lampadaires masqués (`review/vues/T15c-sans-lampes/`), contre T15a : vue à mi-distance, écart
  moyen 0,003/255 ; vue d'ensemble, 0,16/255. Les écarts ne viennent que d'une gare et des sièges abaissés le long des
  lignes (vérifié sur l'image des écarts) : le relief et le ciel rendent comme avant le jour.
- Planches : `planche_T15b_nuit.jpg` (T15a / T15b–c, crépuscule et nuit), `planche_T15b_pistes.jpg` (piste éclairée,
  frontale), `planche_T15c_gares.jpg` et `planche_T15c_sorties.jpg` (T15b / T15c).

# T15d — le Funiplagne Grande Rochette

Demandé : « il manque la télécabine Funiplagne ».

- **Pourquoi elle manquait** : l'extraction (`tools/plagne_data.py`) ne garde que les remontées dont les deux gares sont
  à au moins 80 m du bord du secteur. La gare du sommet du Funiplagne est à 60 m du bord (relevé sur OpenStreetMap,
  chemin 4295787 : `aerialway=gondola`, 26 places, 3 504 personnes/heure, 4 min).
- **Ajout** : de Plagne Centre (−19, −166) à la Grande Rochette (536, 1340), en fin de liste des remontées (les autres
  gardent leur rang), avec la gare de télécabine générique (pas de photo de référence des gares du Funiplagne).
- **Sans effet sur le reste** :
  - pas de liaison de piste créée vers son quai ni de replat creusé à ses gares : mêmes pistes, même relief. Le premier
    essai faisait disparaître « Accès Télésiège Colorado », remplacé par le quai du Funiplagne tout proche, et changeait
    les résultats du robot ;
  - couloir sans sapins ni rochers sous la ligne et autour des gares, retiré après le placement : la suite des tirages
    du générateur partagé ne change pas (`vegetation.spec`), 69 sapins de moins (20 296).
- **Parité** : le robot reste identique à `game.html` sur les 115 pistes et les 17 remontées communes, et prend aussi le
  Funiplagne (18/18). Les tests de parité vérifient explicitement que le Funiplagne est la seule remontée en plus.
- **Limites** : cabines de 10 places dessinées (26 en vrai) ; gare du sommet à 54 m du bord du domaine ; pas de
  replat sous ses gares.
- **Tests** (commit `c177b3c`) : suite complète, **52 au vert, 2 ignorés** ; robot 113/115 pistes, 17 chutes, identique à
  `game.html`, 18/18 remontées ; `vegetation` : même suite de tirages. Plagne Centre (Moyenne) : **608 appels de dessin
  sur ordinateur, 364 sur tactile** (598 / 359 avant : la ligne et la gare aval sont dans le champ).
- Vues : gares aval et amont, arrivée (`review/vues/T15d/`) ; planche `planche_T15d_funiplagne.jpg`.

# T15e — gare aval du Funiplagne d'après photos

- **Références** : cinq images fournies pendant la session (non versionnées) : deux photos de la gare actuelle (vue
  panoramique et vue de face), deux de l'ancienne gare, un rendu 3D du projet.
- **Repris de la gare actuelle et du rendu** :
  - halle de 30 × 20 m, soubassement et piliers de pierre grise, grandes baies de verre sombre à montants fins ;
  - épais bandeau sombre et toit plat enneigé ;
  - pignon arrière en bardage de bois gris, auvent en porte-à-faux côté front de neige ;
  - portique de grosses poutres croisées au-dessus de la sortie du câble, muret de pierre au pied ;
  - aile basse à l'arrière, à toit incliné et ailettes verticales.
- Sans logo ni inscription (ni « La Plagne » ni le nom de la remontée). La gare amont (Grande Rochette), sans photo,
  reste la halle de télécabine générique.
- Vues : `gare-funiplagne-aval-large`, `gare-funiplagne-portique`, avant (v64) / après ; planche
  `planche_T15e_funiplagne.jpg`.
- Tests ciblés sur cette version : `gares` (style « funiplagne »), `perf`, `boot` (contrat d'identifiants, parité),
  `hud` (3 formats) : 7 au vert. Plagne Centre (Moyenne) : 611 / 364 appels de dessin (608 / 364 avant). La géométrie
  des gares n'agit pas sur la physique (robot et trajets inchangés en T15d).
