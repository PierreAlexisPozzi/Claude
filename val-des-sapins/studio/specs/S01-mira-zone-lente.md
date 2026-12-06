# S01-mira-zone-lente : une zone lente limitée aux fronts de neige, annoncée avant d'y entrer

- **Backlog** : B15 · **Pilier** : P1 (la glisse d'abord), secondaire P4 (compris sans manuel) · **Taille** : L
- **Statut** : validé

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

_(rempli par le développeur : fichiers modifiés, choix, tests ajoutés et résultats, limites.)_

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
