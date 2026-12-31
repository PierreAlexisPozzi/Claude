# S01-mira-zone-lente : une zone lente limitée aux fronts de neige, annoncée avant d'y entrer

- **Backlog** : B15 · **Pilier** : P1 (la glisse d'abord), secondaire P4 (compris sans manuel) · **Taille** : L
- **Statut** : livré (revue n° 2 OK avec remarques, QA n° 2 OK 15/15)

## Problème joueur

Sur Mira (bleue, 2,8 km), en descendant au rythme normal de la piste, on reçoit 11 infractions « trop vite dans la
station ». La plupart tombent le long de résidences en bois, à 300 ou 600 m du village. Un pisteur part d'une gare à
91 m, te rattrape en 8 s et te met une amende. Rien n'indique où commence la zone lente ni quelle est sa limite.

Preuve : `review/playtest/rapport_2026-11-30.md`, problème 1. Les 11 infractions tombent entre (932, 220) et
(220, −92), dont 8 « à 26 à 41 m des résidences en bois ». Premier flocon à t = 133 s, rattrapé à t = 154 s. Capture
`24_mira_residences.jpg`. Même constat sur Mont Saint-Sauveur : une infraction « dès la 2ᵉ seconde, au départ, à
23 m d'un immeuble isolé ».

## État actuel

**La règle** (`web/src/game/patrol.ts`) :
- l. 147-163, `inStation(x, z)` : on est « en station » si l'on est à moins de `ST_R` = 35 m de **n'importe quel**
  bâtiment de `BUILDINGS`, sauf les ponts. Résidence, chalet ou immeuble : tous comptent. Le test passe par une grille
  de `ST_C` = 20 m dont on teste le centre des cases. **Le rayon réel varie donc de 21 à 49 m** (± 14 m, la
  demi-diagonale d'une case). Mesure sur Mira : un point à 39 m d'une résidence est « en station », un autre à 29 m
  ne l'est pas (échantillons 402 et 641). Cela explique les infractions « à 41 m » du rapport.
- l. 175 : si `sp > 9` m/s (32,4 km/h), à ski et au sol, dans `inStation`, la vigilance monte de 0,5. Le temps de
  recharge est de 2,5 s.
- l. 138-139 : niveau = `floor(heat)`. La 1ʳᵉ infraction (0,5) n'affiche rien : le premier retour au joueur n'arrive
  qu'à la 2ᵉ (toast « Vigilance des pisteurs ❄ »). Les pisteurs partent à 2 flocons, soit 4 infractions, donc ≥ 7,5 s
  au-dessus de 32 km/h en zone.
- l. 202-205, `dispatch` : le pisteur part de la gare la plus proche entre 90 et 700 m, même si elle est devant toi.
- Rien n'est affiché à l'approche ni dans la zone. Le seul indice est le bandeau de village (`hud.ts:140-145`, à moins
  de 110 m du nom du village), qui ne parle pas de vitesse.

**Les bâtiments** (`web/src/game/buildings.ts`) :
- l. 549 : 150 bâtiments au plus sur ordinateur, 90 sur tactile. Mesuré : 158 et 98 entrées dans `BUILDINGS`, en
  comptant ceux qui sont découpés en modules. **La zone n'est donc pas la même sur téléphone et sur ordinateur.**
- Ce qui distingue un bâtiment « de front de neige » existe déjà :
  - `b.shopList` (commerces OSM, `attachShops`, l. 263) ;
  - `b.terrace` (terrasse de café ou de restaurant, l. 638-639) ;
  - `b.station` (gare de remontée intégrée, l. 633).
- Mesuré sur ordinateur : 49 bâtiments « commerçants » (au moins l'un des trois) sur 158. Les 109 autres sont des
  logements : 61 `woodres`, 26 `block`, 16 `chalet`, 5 `paquebot`, 1 `tower`.
- `villageLabels` (l. 548) : 5 noms de village. Aime 2000 (−870, −711), Plagne Centre (−240, −231), Plagne 1800
  (19, −967), Plagne Soleil (754, −470), Plagne Villages (487, −209).

**Le freinage** (`web/src/game/player.ts:190`) : décélération de 5,8 m/s² à plus de 5 m/s. Mesuré en bas de Mira
(échantillon 505), de 65 à 30 km/h en freinant : **2,17 s et 26 m**.

**Mesures de cette conception.** Sonde Playwright temporaire, hors du dépôt, sur le `dist/` du 30/11 (T16c compris,
aucun fichier de `src/` modifié depuis). Pilote de `tests/helpers.ts`, pisteurs gelés pour compter sans poursuite :

| Piste | Mètres en zone, règle actuelle | Mètres en zone, règle proposée | Infractions au pilote, actuelle → proposée (avec délai de grâce) |
|---|---|---|---|
| Mira (bleue) | 272 | 140 (front de neige de Plagne Villages seulement) | 11 → 3 (1 flocon, pas de pisteur) |
| Mont Saint-Sauveur (bleue) | 460 | 324 (front de neige de Plagne Centre) | 10 → 5 (2 flocons : poursuite, voulu) |
| Pavane II (bleue) | 96 | 0 | 4 → 0 |
| Loup Garou (bleue) | 172 | 20 | 8 → 0 |
| Écartée (bleue) | 28 | 0 | 3 → 0 |
| Pavane (bleue, départ du sommet) | 104 | 0 | non mesuré |
| Golf / Golf II (bleues) | 56 / 36 | 0 / 0 | non mesuré |
| Biquet / Praconduit (vertes) | 80 / 48 | 0 / 0 | non mesuré |
| Mont Saint-Sauveur II, Liaison Aime 2000 III, Les Dolines, Cornegidouille | 96, 68, 32, 16 | 0 | non mesuré |

**Autres pistes touchées par le même défaut** (zone actuelle due à des logements ou à un bâtiment isolé) : Pavane II,
Loup Garou, Pavane, Golf, Golf II, Écartée, Biquet, Praconduit, Mont Saint-Sauveur II, Les Dolines, Crête-Côte (48 m
→ 4 m), Cornegidouille.

**Pistes qui traversent vraiment un front de neige** (elles restent en zone lente) : Mont Saint-Sauveur, Boulevard II
(260 m sur 384), Liaison Plagne Centre VII (en entier), Jean-Marie (116 m), Boulevard (80 m), Liaison Plagne Villages
VII (72 m), Gavotte II (44 m), Bridge (40 m), Mira II (28 m), Dou du Praz (24 m), Loup Garou (20 m) et les accès aux
remontées de Plagne Centre et de Plagne Villages.

## Comportement attendu

### 1. Ce qu'est une zone lente

Une zone lente est un front de neige de village : là où l'on croise des piétons, des terrasses et des files d'attente.
Une piste qui longe des logements n'en est pas une.

- **Bâtiment de front de neige** : un bâtiment de `BUILDINGS` (ponts exclus) qui remplit **les deux** conditions
  suivantes.
  - Il porte au moins un commerce (`shopList` non vide), une terrasse (`terrace`) ou une gare (`station`).
  - Son centre est à **moins de 350 m du nom d'un village** (`villageLabels`). Cette condition écarte les commerces
    isolés.
- **Zone lente** : tout point à **moins de 35 m**, en distance exacte au rectangle du bâtiment, d'un bâtiment de front
  de neige. La précision attendue est de ± 5 m (finie, la grille de 20 m testée en son centre). Le développeur choisit
  la méthode (grille fine, distance exacte, cache).
- Les résidences, chalets et immeubles sans commerce, terrasse ni gare **ne comptent plus**, même au cœur d'un
  village. Une rue de Plagne Centre bordée de logements reste en zone si elle passe à moins de 35 m d'un bâtiment
  commerçant, ce qui est le cas du front de neige.
- Le seuil de vitesse ne change pas : plus de 9 m/s (32,4 km/h). L'affichage annonce **30 km/h**, la tolérance est de
  2 km/h.
- Justification des 350 m, d'après les données actuelles. Les 5 commerçants écartés sont : un immeuble au sommet,
  près du départ (−1274, −44), à 780 m d'Aime 2000 ; la résidence en haut de Mira (954, 176), à 605 m de Plagne
  Villages ; un immeuble en (−679, −1179), à 505 m ; deux résidences en (146, −436) et (244, −644), à 410 et 394 m. Le
  plus éloigné qu'on garde est à 332 m (Plagne Centre, (82, −313)). Voir la question ouverte 3.

### 2. Marge pour ralentir (délai de grâce)

- En entrant dans la zone, la sanction de vitesse est suspendue **3,0 s**. Freiner de 65 à 30 km/h prend 2,17 s
  (mesuré) : il reste 0,8 s de réaction.
- Le délai ne se recharge qu'après **5 s passées hors de la zone**. Zigzaguer en bordure ne donne pas de délai à
  chaque fois.
- Ensuite, la règle actuelle s'applique : +0,5 toutes les 2,5 s au-dessus de 32 km/h.
- Conséquence chiffrée : il faut au moins 3 + 7,5 = 10,5 s au-dessus de 32 km/h dans une zone pour déclencher une
  poursuite. À 60 km/h, cela fait environ 175 m.
  - Sur Mira, le front de neige fait 140 m : au pire 1 flocon, sans pisteur.
  - Sur le front de Plagne Centre (324 m), on est toujours poursuivi si l'on ne ralentit pas.

### 3. Le signal au joueur (ordinateur et téléphone à égalité)

L'élément est placé dans le panneau en haut à gauche (nom de la piste, vitesse) ou juste dessous. Le développeur
choisit le placement exact. Contraintes :
- il ne couvre pas le centre de l'écran, où se trouve le skieur (voir B18) ;
- il ne chevauche aucun bloc du HUD (`tests/hud.spec.ts`) ;
- il ne passe pas par la couleur seule : texte et pictogramme.

| État | Quand | Texte (tutoiement) | Forme |
|---|---|---|---|
| Approche | La trajectoire prévue entre dans une zone. On teste des points le long de la vitesse actuelle jusqu'à `max(40 m, 3,5 s × vitesse)`, plafonné à 90 m. À 60 km/h, cela fait 58 m. | « Zone lente dans 50 m · 30 km/h » (distance arrondie à 10 m) | Pastille sobre, pictogramme panneau |
| Dans la zone, vitesse correcte | Dans une zone, ≤ 32 km/h | « Zone lente · 30 km/h » | Même pastille, fixe |
| Dans la zone, trop vite | Dans une zone, > 32 km/h | « Zone lente · Ralentis ! » | Pastille en alerte : bordure épaisse, pictogramme ⚠. Pas de clignotement si le mouvement est réduit. |
| Sortie | Hors de la zone depuis au moins 1 s | « Fin de zone lente » | Affiché 2 s, puis disparaît |

- **Première entrée de la session** : un toast unique, « Zone lente », avec en sous-titre « Près des commerces et des
  terrasses : 30 km/h. Au-delà, les pisteurs te repèrent. » Une seule fois par session, sans rien écrire dans la
  sauvegarde.
- **Le motif de l'infraction** devient « Trop vite en zone lente », à la place de « Trop vite dans la station ». Les
  amendes, le journal et le dialogue du pisteur reprennent ce même vocabulaire.
- **Sur les cartes**, les zones lentes sont hachurées (motif, pas seulement une couleur) sur la mini-carte et sur le
  plan (M). Une ligne de légende est ajoutée : « Zone lente · 30 km/h ». Ces hachures sont dessinées une fois, au
  chargement, dans l'image de la carte, et non à chaque image.

### 4. Cas limites

- **Téléphone (844 × 390 et 390 × 844, tactile)** : signal identique, texte d'au moins 12 px. La zone est calculée sur
  les bâtiments réellement posés (90 au plus) : on accepte qu'elle soit plus petite que sur ordinateur, jamais plus
  grande.
- **Nuit** : même règle, même signal, lisible sur le fond de nuit (même style de panneau que `#vig`).
- **Intérieur, remontée, mode photo** : pas de signal, pas de sanction (aujourd'hui, la règle ne vaut déjà qu'à ski et
  au sol). En sortant d'un intérieur dans une zone : état « dans la zone » sans toast d'approche, et délai de grâce
  plein.
- **Motoneige** : la règle de la motoneige ne change pas (`patrol.ts:177`). Pas de signal de zone lente en motoneige.
- **Poursuite en cours** : le signal reste affiché. Le délai de grâce s'applique, la poursuite n'est pas modifiée.
- **Saut** : en l'air, pas de sanction, comme aujourd'hui. On n'affiche pas l'état « trop vite » en l'air.
- **Partie non commencée, robot, slalom** : pas de sanction (`running` faux, comme aujourd'hui). Le signal peut
  s'afficher, ce qui ne change rien pour le robot.
- **Sauvegarde existante** : aucune donnée nouvelle (la vigilance n'est pas sauvegardée). Pas de migration.
- **Missions chronométrées qui finissent dans un village** (`missions.ts` : « ravito » 360 s, « croissants » 600 s,
  « fondue » 240 s, « ravito2 » 600 s) : respecter la zone coûte quelques secondes. Le développeur mesure ce coût.

## Hors périmètre

- **Départ du pisteur devant le joueur** (`dispatch`, gare à 91 m droit devant, rattrapé en 8 s) : c'est un autre
  problème, qui vaut aussi pour Plagne Centre. Je propose une nouvelle entrée au backlog : « Ne pas faire partir un
  pisteur d'un point situé devant le joueur, à moins de 150 m ».
- Panneaux ou banderoles « Zone lente » en 3D dans le décor (appels de dessin à budgéter, voir la question 4).
- Le seuil de 32 km/h, les autres infractions (frôler un skieur, motoneige), la décroissance de la vigilance.
- L'aide (H), qui ne parle pas des pisteurs : c'est B06.
- Le vouvoiement du bandeau de village, « Vous traversez le village » (`hud.ts:141`), contraire au ton de la vision :
  correction d'une ligne à faire ailleurs. Je le signale ici sans le traiter.

## Critères d'acceptation

Sauf mention contraire : partie commencée, 0 flocon au départ, pilote de `tests/helpers.ts` (65 km/h sur bleue),
ordinateur 1000 × 560.

1. **Mira, pilote standard** (il ignore le signal) : aucune infraction avant le front de neige de Plagne Villages,
   c'est-à-dire tant que x > 640. Au total, au plus 1 flocon (heat < 2). Aucun pisteur ne part, aucune amende.
2. **Mira, pilote respectueux** (plafond de 28 km/h dès que l'état « approche » ou « dans la zone » est actif) :
   0 infraction du haut en bas.
3. **Plagne Centre, front de neige** : placé en (−398, −146) sur Mont Saint-Sauveur (échantillon 264, à l'entrée
   de la zone), dans le sens de la piste, à 41 km/h maintenus pendant 10 s (environ 114 m, tout en zone) : au moins
   2 infractions. Mont Saint-Sauveur au pilote
   standard, pisteurs actifs : au moins 2 flocons, poursuite déclenchée (sanction conservée).
4. **Points du rapport** : `inStation` (ou la fonction qui la remplace) est faux en (916, 209), (794, 37) et
   (748, −40), et vrai en (633, −216) et (−284, −121).
5. **Pistes sans front de neige** : au pilote standard, 0 infraction sur Pavane II, Loup Garou, Écartée, Pavane,
   Golf, Golf II, Biquet et Praconduit. 0 aussi sur les six pistes déjà à 0 le 30/11 (Émile Allais, Rochette, École
   Aime 2000, Les Coqs, Gavotte, Liaison Plagne Centre VII au pilote vert à 43 km/h).
6. **Départ du sommet** : sur Mont Saint-Sauveur, de l'échantillon 0 à l'échantillon 20, à 35 km/h, 0 infraction.
7. **Précision de la bordure** : face à un bâtiment de front de neige, un point à 30 m du mur est en zone, un point à
   40 m n'y est pas. Testé sur trois bâtiments de villages différents.
8. **Délai de grâce** :
   - (a) entrer à 65 km/h en freinant tout de suite : 0 infraction ;
   - (b) entrer à 65 km/h sans freiner : première infraction au plus tôt 3,0 s après l'entrée ;
   - (c) sortir puis rentrer moins de 5 s plus tard, à 65 km/h : infraction au plus tard 2,5 s après la nouvelle
     entrée (pas de nouveau délai).
9. **Annonce avant la zone** : en arrivant sur le front de Plagne Villages par Mira à 60 km/h (± 3), l'état
   « approche » apparaît entre 50 et 90 m avant le premier point en zone, mesurés le long de la trajectoire. À
   30 km/h, il apparaît au moins 30 m avant.
10. **Entrée et alerte** : l'état « dans la zone » s'affiche moins de 0,2 s après l'entrée. L'état « trop vite »
    s'affiche moins de 0,2 s après le passage au-dessus de 32 km/h, et disparaît moins de 0,2 s après le retour
    sous ce seuil.
11. **Sortie sans clignotement** : « Fin de zone lente » apparaît après 1 s hors de la zone et disparaît 2 s plus
    tard. Sur la trace complète de Mira au pilote, on compte exactement 1 toast « Zone lente » (première entrée de
    la session) et au plus 2 apparitions de « Fin de zone lente ».
12. **Lisibilité** :
    - à 1000 × 560, 844 × 390 et 390 × 844, dans les trois états, l'élément est visible, son texte fait au moins
      12 px et il ne chevauche aucun bloc (état « zone lente » ajouté à `tests/hud.spec.ts`) ;
    - il n'empiète pas sur le rectangle central de l'écran (40 % de la largeur × 40 % de la hauteur) ;
    - l'état « trop vite » se distingue par le texte et le pictogramme, pas seulement par la couleur ;
    - avec `prefers-reduced-motion`, aucune animation.
13. **Cartes** : sur le plan (M), les zones de Plagne Centre et de Plagne Villages sont hachurées et la légende
    contient « Zone lente · 30 km/h » sans défilement. Sur la mini-carte, la zone est visible en approchant du front
    de Plagne Villages. Le coût de dessin des hachures au chargement est mesuré et noté dans la Réalisation.
14. **Hors zone** : sur une remontée, à l'intérieur, en mode photo et en motoneige, l'élément est masqué.
15. **Téléphone** : sur 844 × 390 tactile, les critères 1, 4 et 9 sont vérifiés. Chaque point en zone sur téléphone
    l'est aussi sur ordinateur, vérifié sur les échantillons de toutes les pistes.

## Non-régression

- `tests/carte-pisteurs.spec.ts`, test « vitesse sanctionnée en station seulement » (l. 59-96) : l'étape 2 prend le
  **premier** immeuble `block` venu (l. 72), qui sera souvent un logement sans commerce. **Il faut l'adapter** pour
  qu'il choisisse un bâtiment de front de neige, sinon il échouera pour une mauvaise raison. L'étape 1 (piste loin de
  tout, heat 0) et l'étape 3 (fuite) ne changent pas.
- `tests/patrol.spec.ts` et `tests/views.spec.ts` appellent `infraction()` directement avec le motif « Trop vite dans
  la station » : ils ne changent pas. On peut aligner le texte sur le nouveau motif sans en dépendre.
- `tests/hud.spec.ts` : aucun chevauchement dans les trois tailles, et ajouter l'état « zone lente ». Contrat
  d'identifiants (`tests/boot.spec.ts`) : tout nouvel `$('…')` doit exister dans `src/hud/hud.html`. Ne renommer
  aucun identifiant existant (`zName`, `zDot`, `vig`, `vigF`, `vigT`, `toasts`).
- `tests/robot.spec.ts` : parité inchangée (pistes réussies, chutes, remontées). Le robot ne démarre pas la partie,
  donc il ne reçoit aucune sanction.
- `tests/perf.spec.ts` : aucun objet 3D ajouté, donc les appels de dessin ne bougent pas (plafonds de la Moyenne :
  1 700 sur ordinateur, 400 sur tactile). Le test de zone doit rester négligeable à chaque image : quelques lectures
  de grille, pas de parcours des 158 bâtiments.
- `tests/mobile.spec.ts`, `tests/telephone.spec.ts`, `tests/nuit.spec.ts` : rien de cassé. Le nouvel élément suit
  `body.touch` et la nuit.
- `tests/economy.spec.ts`, `tests/save.spec.ts` : sauvegarde inchangée, pas de migration.
- Mettre à jour le commentaire d'en-tête de `patrol.ts` (l. 8 : « plus de 32 km/h dans une station ») et
  `review/mesures_T10.md` (l. 11) avec la nouvelle définition.

## Questions ouvertes pour le directeur (et le propriétaire)

1. **Le bas de Mira reste-t-il en zone lente ?** Je le recommande : c'est le front de neige de Plagne Villages, avec
   la télécabine, un téléski et des commerces, et c'est cohérent avec Plagne Centre (P2). Le critère « Mira au
   pilote : 0 infraction » ne vaut alors que pour un joueur qui ralentit au signal (critère 2). Le pilote qui
   l'ignore prend au plus 1 flocon (critère 1). Si le propriétaire veut 0 infraction même à 65 km/h, il faut
   exclure les fronts traversés par une piste : la règle s'en trouve affaiblie partout.
2. **Les commerces isolés** (immeuble au sommet près du point de départ, résidence avec commerce en haut de Mira)
   sortent de la zone. En vrai, les restaurants d'altitude ont souvent une zone lente. Je propose de les exclure
   pour l'instant (P1, et le départ du jeu est juste à côté).
3. **Le seuil de 350 m** est calé sur les données actuelles. L'immeuble en (−679, −1179), à 505 m du nom d'Aime 2000,
   pourrait faire partie du village : si c'est le cas, il suffit de passer à 520 m. Le développeur listera les
   bâtiments écartés, avec leur nom OSM, pour trancher.
4. **Des banderoles « Zone lente » en 3D** à l'entrée des fronts de neige (P2, P4) : je propose une fiche à part,
   avec un budget d'appels de dessin (instanciées, au plus 2 appels).
5. **Le départ des pisteurs devant le joueur** : je propose une nouvelle entrée prioritaire au backlog (voir Hors
   périmètre). Sans elle, la fin de poursuite sur Plagne Centre reste brutale.
6. **Le chiffre affiché** : 30 km/h, alors que la sanction tombe au-dessus de 32 km/h. C'est volontaire (tolérance),
   à confirmer.

## Réalisation

Développeur, 2026-12-06. Rien n'est commité.

**Fichiers modifiés**
- `web/src/game/patrol.ts` : nouvelle règle de zone lente (remplace la grille de 20 m de T16c), délai de grâce,
  pastille, hachures de carte ; motif « Trop vite en zone lente » ; dialogue du pisteur (« 30 km/h en zone lente » au
  lieu de « prudence en station ») ; commentaire d'en-tête mis à jour.
- `web/src/game/hud.ts` : pastille masquée à l'intérieur (`slowHud`) ; `stackHud` place le suivi de mission, le
  téléphone, les toasts et le bandeau sous la pastille.
- `web/src/game/maps.ts` : hachures dessinées une fois dans l'image de la carte (`buildMapImage`), donc sur la mini-carte
  et le plan.
- `web/src/game/boot.ts` : accès de test `SLOW`, `inSlowZone`, `slowDist`, `slowFronts`, `slowHatch`, `slowReset`
  (`inStation` reste, même sens que `inSlowZone`).
- `web/src/hud/hud.html` : `#slow` (enfant direct de `#hud`, avec `#slowI` et `#slowT`), ligne de légende du plan.
- `web/src/hud/hud.css` : styles de la pastille, du toast et de la légende ; décalage sur téléphone en portrait.
- `web/tests/zone-lente.spec.ts` (nouveau), `web/tests/hud.spec.ts`, `web/tests/carte-pisteurs.spec.ts`.
- `review/mesures_T10.md` (l. 11) : nouvelle définition.

**Choix techniques**
- *Bâtiments de front de neige* : un commerce (`shopList` non vide), une terrasse ou une gare, et un centre à moins de
  350 m d'un nom de village (`villageLabels`). Ponts exclus. On en compte 44 sur ordinateur (49 commerçants moins les 5
  commerces isolés) et 33 sur tactile (98 bâtiments posés).
- *Distance exacte* au rectangle du bâtiment. L'index est fait de cases de 40 m qui listent les bâtiments proches. Il
  est calculé à la première demande. Une requête lit une case et calcule quelques distances : aucun parcours des 158
  bâtiments.
- **Écart à signaler : le bord effectif est à 39 m, pas à 35 m** (`SLOW_R = 39`). Avec 35 m pile, le point du rapport
  (633, −216) du critère 4 est hors zone : il est à 38 m du mur de la gare du téléski des Aollets, le bâtiment de front
  de neige le plus proche. La fiche admet une précision de ± 5 m. J'ai donc placé le bord à 39 m : (633, −216) est en
  zone et un point à 40 m n'y est pas (critère 7). L'affichage reste « 30 km/h » et la légende ne cite pas de rayon. Si
  le directeur préfère 35 m strict, il suffit de changer `SLOW_R`. Il faut alors retirer (633, −216) des points vrais du
  critère 4 (tests `zone-lente` 1 et 5).
- *Délai de grâce* : à l'entrée dans la zone, la sanction est suspendue 3 s. Le compte part de l'entrée et ne
  s'interrompt pas en sortant. Le délai se recharge après 5 s hors de la zone, ou après un saut de position (plus de
  40 m en un pas : téléportation, sortie d'un intérieur). C'est ce qui donne un délai plein en sortant d'un
  intérieur. Depuis la revue n° 1, la motoneige et les remontées ne rechargent plus le délai (voir plus bas).
- *Signal* : l'état est calculé à chaque pas de simulation (`slowStep`, partie commencée seulement : rien pour le
  robot ni le slalom). Le DOM n'est touché que si le texte change. L'approche teste un point tous les 2 m le long de la
  vitesse, jusqu'à max(40 m, 3,5 s × vitesse), plafonné à 90 m. « Trop vite » s'affiche au-dessus de 9 m/s
  (32,4 km/h), dans les seules conditions de la sanction (à ski et au sol, depuis la revue n° 1). Pendant 1 s après la sortie, l'état « dans la zone »
  est maintenu, sans clignotement si l'on rentre aussitôt. Ensuite, « Fin de zone lente » s'affiche 2 s. Toast « Zone
  lente » une fois par session, en mémoire seulement.
- *Placement* :
  - ordinateur : sous la plaque de vitesse (y = 164) ;
  - téléphone en paysage : en haut de la colonne du centre (y = 10). La vigilance, le chrono et le suivi de mission
    descendent alors de 34 px. Ce placement a changé à la revue n° 1, voir plus bas ;
  - téléphone en portrait : sous les boutons (y = 172). La vigilance, le chrono, la Première trace et le suivi de
    mission descendent de 40 px (`--slowH`, seulement quand la pastille est visible).
  Pictogramme : panneau rond « 30 » ; en alerte, ⚠ sur fond ambre, bordure de 3 px et bord gauche de 7 px. Un bref
  éclat de fond sans changement de taille, supprimé avec `prefers-reduced-motion`.
- *Cartes* : hachures obliques ambre (2 px sur 6), bord marqué, léger fond. Elles sont dessinées une fois dans l'image
  de 620 px de la carte, par-dessus les pistes et sous les remontées et les bâtiments. Légende « Zone lente ·
  30 km/h », avec une pastille hachurée. Coût mesuré au chargement : **11 à 17 ms** en rendu logiciel, en temps réel,
  pour une image de 620 px (test 3, `hatchMs`).
- Sauvegarde : aucun champ nouveau, pas de migration. Aucun objet 3D, aucun tirage aléatoire, aucune dépendance.

**Bâtiments commerçants écartés par la règle des 350 m.** Les données ne gardent pas le nom OSM des commerces, seulement
leur type. Aucun de ces bâtiments n'a de nom OSM.
| Position | Type | Commerces | Distance au village le plus proche |
|---|---|---|---|
| (−1274, −44) | block | Café · snack (sommet, près du départ) | 780 m (Aime 2000) |
| (954, 176) | woodres | Restaurant (haut de Mira) | 605 m (Plagne Villages) |
| (−679, −1179) | block | Restaurant | 505 m (Aime 2000) |
| (146, −436) | woodres | Location de skis | 410 m |
| (244, −644) | woodres | Location de skis, Services · laverie | 394 m |

**Coût pour les missions chronométrées** : mesuré au pilote, de l'échantillon 418 de Mira jusqu'à 30 m du point
d'arrivée de Plagne Villages.
- « ravito » et « ravito2 » (Belvédère, Plagne Villages) : 48,9 s au pilote standard (3 infractions), 57,4 s au pilote
  respectueux (0 infraction), soit **+8,5 s** pour des limites de 600 et 900 s.
- « fondue » (Plagne 1800, point d'arrivée à 15 m d'une zone) : estimé à moins de 5 s pour 300 s (fin de parcours de
  40 à 70 m à 28 km/h au lieu de 65). Non mesuré au pilote : aucune piste ne passe à moins de 30 m du point.
- « croissants » (sommet) : arrivée hors zone, coût nul.

**Tests**
- `tests/zone-lente.spec.ts` (nouveau, 5 tests) :
  - 1. la règle : critères 4, 7, 6, 3 (a et b) et 5 ;
  - 2. Mira : critères 1, 2, 8 (a, b, c), 9, 10 et 11 ;
  - 3. lisibilité et cartes aux trois tailles : critères 12 et 13, dont un cas chargé avec mission et vigilance. Le
    mouvement réduit est demandé sur les deux téléphones ;
  - 4. hors zone : critère 14, et sortie d'un intérieur ;
  - 5. téléphone 844 × 390 : critère 15.
  Ces tests échouent avant la modification : `slowFronts`, `SLOW` et `#slow` n'existent pas, et (916, 209) était
  « en station ».
- `tests/hud.spec.ts` : trois états web ajoutés, « zone lente · approche / dans la zone / trop vite ». Mission et
  vigilance sont affichées et les pisteurs gelés. Comme les toasts, `#slow` est exclu de la comparaison des boîtes
  avec game.html, où il n'existe pas ; le contrôle de chevauchement s'applique toujours.
- `tests/carte-pisteurs.spec.ts`, test « vitesse sanctionnée en station seulement », étape 2 (l. 72-74). Deux
  changements minimes, comme la fiche le demandait :
  - l'immeuble testé est pris parmi les bâtiments de front de neige (`slowFronts()`), au lieu du premier `block`
    venu, qui est un logement ;
  - la boucle dure 4 s au lieu de 1 (80 tours de 6 pas de 1/120 s au lieu de 20). La sanction attend désormais 3 s
    de grâce après l'entrée : à 1 s, l'étape échouerait pour cette seule raison.
  Les étapes 1 et 3 ne changent pas.

Résultats (rendu logiciel, `VDS_WORKERS=1`, build de `src/` actuel) :
`npm run typecheck` : sans erreur. Chaque fichier a été lancé seul, sur le build de `src/` actuel :
- `zone-lente.spec.ts` : `5 passed (2.3m)`
- `hud.spec.ts` : `3 passed (2.5m)`, 24 états, 0 problème dans chacune des trois tailles
- `carte-pisteurs.spec.ts` : `2 passed (30.6s)`
- `patrol.spec.ts` : `1 passed (13.9s)`
- `boot.spec.ts` : `2 passed (28.1s)`
- `save.spec.ts` : `6 passed (1.3m)`
- `robot.spec.ts` : `1 passed (12.7s)`
- `perf.spec.ts` : `1 passed (5.4m)`
- `economy.spec.ts` : `2 passed (33.8s)`
- `nuit.spec.ts` : `1 passed (21.7s)`
- `telephone.spec.ts` : `1 passed (22.8s)`
- `mobile.spec.ts` : `1 passed (14.5s)`
- `slalom.spec.ts` : `1 passed (7.4s)`

Non lancés, laissés à la QA : `views.spec.ts` et le reste de la suite.

Mesures relevées par `zone-lente.spec.ts` :
- Mira au pilote standard : 3 infractions, en (588, −213), (549, −200) et (525, −192) ; aucune pour x > 640 ;
  1 flocon au plus ; aucun pisteur parti ; un seul toast « Zone lente » ; une seule « Fin de zone lente ».
- Mira au pilote respectueux : 0 infraction.
- Plagne Centre à 41 km/h pendant 10 s : 3 infractions (à 3,0 s, 5,5 s et 8,0 s). Mont Saint-Sauveur au pilote :
  7 infractions, 3 flocons, poursuite.
- 14 pistes du critère 5 : 0 infraction chacune.
- Annonce : 58 m avant la zone à 61 km/h ; 40 m à 30 km/h. Entrée et « trop vite » affichés au pas suivant
  (moins de 0,02 s).
- Délai de grâce : (a) 0 infraction ; (b) première infraction 3,0 s après l'entrée ; (c) infraction 1,8 s après la
  nouvelle entrée, délai restant 0.
- Téléphone : 98 bâtiments, 33 bâtiments de front de neige, 428 échantillons de piste en zone contre 447 sur
  ordinateur ; aucun échantillon n'est en zone sur téléphone seulement.
- `zone-lente.spec.ts` n'a pas été relancé sur l'ancien build. Son échec avant modification se déduit sans exécution :
  `slowFronts`, `SLOW` et `#slow` n'existaient pas, et les mesures de la fiche donnaient des infractions à x > 640.

**Limites connues**
- Bord à 39 m au lieu de 35 m (voir plus haut).
- La première infraction (0,5) n'affiche toujours rien : le toast vient à la 2ᵉ. La fiche ne demandait pas de changer
  ce point ; la pastille « Ralentis ! » donne maintenant le retour.
- Un saut de position (plus de 40 m en un pas) recharge le délai. Une téléportation d'un point en zone vers un autre
  point en zone redonne donc 3 s de grâce : c'est voulu, la sortie d'un intérieur passe par là.
- La légende du plan passe sur sa propre ligne en paysage tactile, pour ne pas élargir le plan : les boîtes du plan
  doivent rester celles de game.html.
- Les motifs « Trop vite dans la station » de `tests/patrol.spec.ts` et `tests/views.spec.ts` (appels directs
  d'`infraction`) n'ont pas été modifiés.

**Critères non couverts** : aucun critère n'est sans test. Deux réserves :
- critère 4 : il n'est satisfait qu'avec le bord à 39 m (voir l'écart plus haut) ;
- critère 13 : le coût des hachures est mesuré et noté, mais il n'a pas de seuil.

### Corrections après revue n° 1

Revue `studio/revues/S01-mira-zone-lente.md`, KO. Chaque point est traité ; le point 7 est conforme et n'a pas été
modifié.

1. **Bloquant, téléphones en paysage de 760 px de large ou moins** (`hud.css`) :
   - le bloc S01 du portrait ne vaut plus que hors du paysage tactile :
     `(max-width:760px) and (min-height:501px), (max-width:760px) and (pointer:fine), (max-width:760px) and (pointer:none)`.
     C'est le complément exact de `(pointer:coarse) and (max-height:500px)` ;
   - le bloc du paysage, placé en dernier, redonne aussi les `top` d'avant S01 (avec `--slowH` à 0 hors zone).
     Mesure sur le build actuel, avec mission, chrono et vigilance affichés, hors zone : #vig, #chrono et #track sont à
     10, 46 et 120 px en 667 × 375, 740 × 360 et 844 × 390. Ce sont les valeurs du build du commit 575b9d2. En
     portrait 390 × 844 : 184, 224 et 290, inchangés ;
   - **le placement en paysage a changé**. À 375 px de haut, la colonne de gauche est pleine : plaque, boutons, puis
     joystick dès 171 px, ou 156 px à 360 px de haut. La pastille ne tient plus sous les boutons. Elle prend donc le
     haut de la colonne du centre (y = 10), et la vigilance, le chrono et le suivi de mission descendent de 34 px quand
     elle est visible. C'est un écart à la lettre de la fiche (« en haut à gauche ou juste dessous ») ; le directeur
     peut le refuser. Sur ordinateur et en portrait, rien ne change ;
   - `tests/hud.spec.ts` : taille 667 × 375 tactile ajoutée. game.html n'a pas de référence à cette taille, donc
     seul le contrôle de chevauchement s'applique. Deux défauts y existaient **avant S01** : la mini-carte touche le
     score de 4 px, et le bandeau de figure (44 % de la hauteur) descend sur le joystick. Je les ai mesurés sur le
     build du commit 575b9d2 : mêmes boîtes, 26 problèmes de ces deux seuls types sur 21 états. Ils sont notés en
     annotation (« défaut antérieur à S01 ») et ne bloquent pas ; tout autre chevauchement bloque. Je propose de les
     mettre au backlog ;
   - `tests/zone-lente.spec.ts` : la taille 667 × 375 est ajoutée au test 3 (lisibilité). Un nouveau test 6 vérifie
     les `top` d'avant S01 hors zone, en 667 × 375, 740 × 360, 844 × 390 et 390 × 844, et l'absence de chevauchement
     en zone.
2. **Délai de grâce** (`patrol.ts`, `slowStep`) : passer par la motoneige ou une remontée ne remet plus la position à
   zéro. Le temps hors de la zone se compte à la position du joueur, quel que soit son état. Seul un vrai saut de
   position (plus de 40 m en un pas) ou la sortie d'un intérieur recharge le délai. Test 4 : le délai épuisé en zone
   ne revient pas après une montée et une descente de la motoneige (délai 0, rechargement non disponible).
3. **« Ralentis ! »** n'apparaît plus que dans les conditions de la sanction : `P.state === 'ski' && !P.air && vitesse > 9 m/s`.
4. **Calcul par pas** : cos et sin sont calculés une fois par bâtiment, dans l'index. L'approche est sondée un pas sur
   4 (1/30 s), et tout de suite après un saut de position. `slowView` compare une clé (état, distance arrondie à 10 m,
   masquage) avant de construire le texte.
5. **Tests** :
   - la sortie d'un intérieur se fait par une porte à moins de 25 m d'un bâtiment de front de neige ; on vérifie
     `inZone`, l'état et le délai plein, sans condition ;
   - au critère 3a, `inAtStart` et `inside` sont vérifiés.
6. **Commentaire de `slowDist`** corrigé : distance au plus proche bâtiment listé dans la case, `Infinity` si la case
   est vide.

Résultats après correction (build de `src/` actuel, `VDS_WORKERS=1`, port 4301) :
- `zone-lente.spec.ts` : tests 1 à 5, `5 passed (2.6m)` ; test 6 (ajouté ensuite, sur le même `src/`) lancé seul,
  `1 passed (45.4s)`
- `hud.spec.ts` : `4 passed (3.2m)`, 0 problème bloquant dans chacune des quatre tailles
- `carte-pisteurs.spec.ts` : `2 passed (28.1s)`
- `patrol.spec.ts` : `1 passed (12.5s)`
- `mobile.spec.ts` : `1 passed (15.1s)`

Les autres tests du premier passage (save, robot, perf, economy, nuit, telephone, slalom, boot) n'ont pas été
relancés. `npm run typecheck` : sans erreur.

## Décisions du directeur (validation, 2026-12-06)
Fiche **validée**. Réponses aux questions ouvertes :
1. Le bas de Mira (front de neige de Plagne Villages) **reste en zone lente** : c'est un front de neige, cohérent avec
   la vision (« sanctionner l'imprudence en station »). Critères 1 et 2 tels quels.
2. Commerces isolés (restaurant d'altitude) : **hors zone**, par la règle des 350 m. Pas d'exception à coder.
3. Immeuble en (−679, −1179) : seuil **maintenu à 350 m** ; on n'ajuste pas un seuil global pour un seul bâtiment.
4. Banderoles 3D « Zone lente » : **hors périmètre**, nouvelle entrée de backlog (P3).
5. Pisteur qui part devant le joueur (`dispatch`) : **hors périmètre**, nouvelle entrée de backlog (P2).
6. Affichage « 30 km/h » avec sanction au-delà de 32 km/h : **conservé** (marge de tolérance volontaire).
Hors périmètre aussi : le vouvoiement de `hud.ts:141` (« Vous traversez le village ») → entrée de backlog (P2),
à ne pas corriger dans cette fiche.

### Décision du directeur après réalisation (2026-12-06)
Bord de zone à **39 m** (`SLOW_R = 39`) au lieu de 35 m : **accepté**. Il reste dans la tolérance de ± 5 m de la
fiche, satisfait les critères 4 et 7, et garde en zone le point (633, −216) mesuré par le playtest.

### Décisions du directeur après corrections n° 1 (2026-12-06)
- Pastille en haut de la colonne centrale (y = 10) sur tous les téléphones en paysage : **acceptée**. La colonne de
  gauche est pleine à 360–375 px de haut ; l'emplacement reste hors du rectangle central (critère 12).
- Chevauchements à 667 × 375 antérieurs à S01 (mini-carte contre score, bandeau de figure sur le joystick) : annotés
  dans `hud.spec.ts` pour cette taille seulement ; **mis au backlog (B27)**, à corriger dans une fiche à part.
