# S02-camera-depart : un départ qui montre le skieur et la pente, sans chrono imposé

- **Backlog** : B16 (et demande du propriétaire du 06/12 sur le chrono) · **Pilier** : P4 (compris sans manuel),
  P5 (téléphone à égalité), P1 (la glisse d'abord) · **Taille** : M (A : S ; B : S à M ; C : S)
- **Statut** : livré (revue OK avec remarques, QA OK 19/19 ; écarts arbitrés par le directeur, voir « Décisions du directeur après réalisation »). Trois parties :
  - partie A : point de départ ;
  - partie B : déclenchement des chronos ;
  - partie C : ligne de départ de Java déplacée.

## Problème joueur
Sur téléphone (844 × 390, tactile), la toute première image après « Chausser les skis » montre un plafond gris, un sol
bleuté et un panneau « Pavane · Piste bleue » en gros plan : ni skieur ni pente, même 2 s plus tard (rapport du
30/11, §3, captures `review/playtest/26_depart_telephone.jpg` et `28_depart_telephone_2s.jpg` ; caméra mesurée en
(−1238, 596, 215)). Sur ordinateur (capture 23), le skieur est visible, mais le dessous de la gare barre le haut de
l'écran d'une bande bleu sombre.

Le propriétaire signale aussi : « dans le jeu ça me lance le chrono d'une des pistes alors qu'il me faudrait le temps
de me diriger vers la piste que je souhaite ». C'est mesuré : depuis le départ actuel, il suffit d'avancer pour
lancer le chrono de Java en 0,92 s, après 1,2 m, avant même la banderole « DÉPART » (détail plus bas).

## État actuel
Le game designer a fait une sonde le 06/12, sur le `dist/` du 30/11, avec la graine 12345 de `tests/helpers.ts` :
`openGame`, `start`, puis 120 images à 1/60 s.

**Le point de départ est la poulie de la gare d'arrivée.**
- `boot.ts:70` pose le joueur sur `SPAWN_LIFT().exit`, cap `exitYaw`. La remontée de départ est le Télésiège Bécoin
  (`pistes.ts:187`).
- Mesures pour ce télésiège :
  - `L.exit` = (−1245,40 ; 218,01) ;
  - `L.T` (poulie du haut) = (−1245,65 ; 217,33), soit **0,7 m** de `L.exit` ;
  - le cap de départ (−1,212 rad) est à 4° de l'axe de la ligne (−1,279 rad). La caméra de poursuite se place donc
    dans l'axe de la ligne, côté arrivée des sièges, sous le capot de la gare.
- Le capot du modèle « tsd » (`fauna.ts:314-325`) s'étend de +3,4 m à −14 m autour de la poulie, le long de la
  ligne. Son plancher technique est une boîte grise à `cableH − 0,65` m (`fauna.ts:321`), et des hublots sont posés
  sur les côtés (`fauna.ts:318`).

**Pourquoi c'est pire sur téléphone : le recul de la caméra.**
- `camera.ts:51-52` donne le recul et la hauteur de la caméra :

  | Format | Recul | Hauteur |
  |---|---|---|
  | Ordinateur | 6,6 m | 2,5 m |
  | Tactile (× 1,35, « T6 ») | 8,91 m | 3,375 m |

- Mesures après 2 s :
  - **ordinateur 1000 × 560** : caméra en (−1239,76 ; 595,18 ; 215,87), sous le capot. Le skieur est visible et le
    dessous du capot fait la bande bleue ;
  - **téléphone 844 × 390** : caméra en (−1237,60 ; 596,06 ; 215,06), soit 3,4 m au-dessus du sol. Elle est à la
    hauteur du plancher du capot, entre ses parois à hublots. Le plancher masque le skieur, et le « sol bleuté » de la
    capture est le dessus de ce plancher. Les captures du rapport sont reproduites.
- Le champ de vision est le même (62°, `camera.ts:64`). L'image du téléphone est plus large (2,16 contre 1,79) mais
  ce n'est pas la cause. Les bâtiments chargés ne sont pas en cause non plus : c'est la gare de la remontée qui
  masque.
- `clampCamera` (`camera.ts:20-29`) ne tient compte que du relief et des tunnels. Aucun bâtiment, aucune gare.

**La solution existe déjà pour les arrivées en remontée, mais pas pour le départ.**
- T15c a calculé pour chaque télésiège et télécabine un point d'arrivée `L.out` / `L.outYaw` (`exits.ts:54-84`) :
  - à 16–32 m de la gare, hors des bâtiments et des obstacles ;
  - tourné vers les sorties ;
  - avec la caméra hors de la gare.
- Ce point est utilisé à l'arrivée en remontée (`player.ts:582`) et par « Haut » sur le plan (`player.ts:605`). Le
  commentaire `exits.ts:5` dit explicitement que **le départ garde `L.exit`**.
- Pour le Bécoin, `L.out` = (−1263,26 ; 207,85) et `outYaw` = 3,125 rad, à 20,5 m de `L.exit`. Sorties : Java
  (rouge), Pavane (bleue), Stade de slalom (rouge), Morbleu (noire).
- En posant le joueur sur ce point (sonde), après 2 s :
  - la caméra est en (−1263,37 ; 594,69 ; 214,45) sur ordinateur et en (−1263,40 ; 595,56 ; 216,76) sur téléphone ;
  - le skieur est au centre, la piste damée descend devant et le ciel est dégagé, sur les deux formats ;
  - la pente devant le skieur descend de 0,96 m à 12 m et de 4,13 m à 30 m.

**Ailleurs.** Sonde géométrique : caméra placée au recul réel derrière le point d'arrivée, puis test de l'emprise au
sol des gares (rectangle `inStation` de `exits.ts:36`) et des 158 `BUILDINGS`.

| Situation | Résultat |
|---|---|
| Arrivée en remontée (`L.out`) | 10 sur 10 hors emprise, à 6,6 m comme à 8,91 m |
| Retour au pied d'une remontée (`respawnNearestLift`, `player.ts:588`) | 10 sur 10 hors emprise |
| Plan, boutons « Bas » et « Haut » (`maps.ts:167`) | mêmes points que les deux lignes précédentes |
| Missions | ne téléportent pas : `PLACES` sert de cible (`missions.ts:98`) |
| Sortie d'un bâtiment (`exitInterior`, `interiors.ts:168` : sur le seuil, tourné vers l'extérieur) | **233 portes sur 268** placent la caméra dans l'emprise du bâtiment, à 6,6 m comme à 8,91 m |

Pour la sortie de bâtiment, 3 portes ont été vues sur téléphone (studio, bar, services). Le skieur est invisible sur
les 3 : vue sur les parois intérieures ou sous l'avancée du toit. C'est le même défaut, mais c'est un autre
problème, traité hors de cette fiche (voir « Hors périmètre » et la décision 3).

**Déclenchement des chronos.**
- `chronoStep` (`chronos.ts:23-36`) lance le chrono d'une piste chronométrée (`CHRONO_REF`, `progression.ts:167` :
  10 pistes, dont Java et le Stade de slalom) dès que trois conditions sont réunies :
  - le skieur est **dans un disque** de rayon `p.w/2 + 3` m autour de l'échantillon `S[3]`. Pour Java comme pour le
    slalom, ce rayon vaut 16 m ;
  - la vitesse dépasse 2,5 m/s (9 km/h) ;
  - la vitesse a **une composante quelconque** dans le sens de la piste : produit scalaire positif, donc jusqu'à 90°
    d'écart.
- Il n'y a ni ligne à franchir, ni cône d'orientation, ni délai après une apparition. Seul `chronoCool` existe :
  c'est le délai qui suit un chrono précédent.
- La banderole « DÉPART » (`chronos.ts:183-199`) est purement visuelle. Elle mesure `min(14, p.w − 4)` m de large,
  donc 14 m pour Java, et elle est posée en travers de la piste à `S[3]`.

Sonde du 06/12 : un départ, puis 8 s de simulation. Pour chaque cas, `s` est la distance le long de Java depuis sa
ligne de départ (négative en amont) et `w` l'écart latéral.

| Point de départ | Commande | Résultat |
|---|---|---|
| Actuel (`L.exit`, s = −5,9 m, w = 1,4 m) | aucune | Pas de chrono : le skieur reste à 2 km/h |
| Actuel | avancer | **Chrono Java à 0,92 s**, à 9 km/h, après 1,2 m, encore 4,7 m avant la ligne |
| Nouveau (`L.out`, s = +4,6 m, w = −16,3 m) | avancer tout droit (vers Pavane) | **Chrono du Stade de slalom à 5,69 s**, à 33,7 km/h : le disque du slalom attrape la descente de Pavane |
| Nouveau | avancer en tournant à droite | **Chrono Java à 1,42 s**, à 9 km/h, cap à 51° de la piste, 3,9 m **après** la ligne |
| Nouveau | avancer en tournant à gauche | Pas de chrono |
| Nouveau | tourné vers Java, puis avancer | Pas de chrono : le skieur est déjà en aval de la ligne et en sort |

Arrivées en remontée :
- vraie montée du Bécoin, puis 4 s de glisse à l'arrivée : pas de chrono ;
- pour les 10 télésièges et télécabines, aucun `L.out` n'est dans un disque de départ avec un cap dans le sens de la
  piste (test géométrique).

Le défaut vient donc de la règle, et l'ancien comme le nouveau point de départ le subissent. Changer le point de
départ ne suffit pas.

## Arbitrages

**Caméra : corriger le point de départ, pas d'évitement général dans cette fiche.**
| | Point de départ = `L.out` (retenu) | Évitement des obstacles par la caméra à chaque image |
|---|---|---|
| Effet sur le problème | Le supprime sur les deux formats (mesuré) | Le supprimerait, mais la caméra serait collée au skieur sous le capot : le départ resterait sous un toit, sans ciel |
| Coût par image | Nul | Lancers de rayons impossibles sur les maillages regroupés : la sonde a levé des exceptions sur les objets assemblés. Il faudrait des volumes analytiques (gares, bâtiments) testés à chaque image |
| Simplicité | 1 ligne dans `boot.ts`, même règle que les arrivées en remontée (T15c) | Nouveau système : volumes, lissage, cas des passages étroits, des tunnels et des remontées |
| Effets de bord | Seuls l'état initial (`boot`) et la vue `jeu-depart` changent | Changerait toutes les vues « jeu » et pourrait faire sauter la caméra en ville ; risque pour le déterminisme des captures |

Le départ est le seul point de placement du joueur qui n'a pas profité de T15c. Le corriger coûte peu et donne un
vrai départ « face à la pente ». L'évitement général reste une piste pour les sorties de bâtiment (fiche à part).

**Chrono : franchissement orienté de la ligne de départ, retenu.** Trois règles ont été comparées.

| Règle | Avantages | Inconvénients |
|---|---|---|
| Zone neutre autour du point d'apparition (pas de chrono à moins de X m) | — | Ne règle pas le cas du slalom, déclenché à 5,7 s et à plus de 40 m. X est arbitraire. Le joueur qui veut partir tout de suite dans la piste chronométrée serait obligé de s'éloigner puis de revenir |
| Vitesse minimale plus haute | — | Le cas du slalom se déclenche à 33,7 km/h. Rendrait difficiles les départs lents, mais voulus |
| **Franchir la ligne « DÉPART », dans le sens de la piste (retenue)** | Correspond à ce que le joueur voit : on part en passant sous la banderole. Même logique que les portes du slalom (`slalomStep`, `chronos.ts:165`). Couvre tous les cas mesurés, et tous les points d'apparition sans règle spéciale | Le temps part à la ligne et non plus dans le disque : les temps sont plus courts d'environ 0,5 à 1 s (voir non-régression) |

## Comportement attendu

### Partie A : point de départ (`boot.ts`)
- Au lancement (« Chausser les skis » ou Entrée), le joueur est posé sur `SPAWN_LIFT().out`, avec le cap
  `SPAWN_LIFT().outYaw` et une vitesse nulle. C'est le même point et le même cap qu'une arrivée par ce télésiège.
- **Repli** : si la remontée de départ n'a pas de `L.out` calculé (`outPass` absent, téléski ou version sans les
  données de La Plagne), on garde le comportement actuel : `L.exit` et `exitYaw`.
- Le bandeau de départ reste « Sommet · <altitude> m ». L'altitude affichée passe de 2 339 à 2 338 m, puisque le
  point est 0,5 m plus bas. Le texte ne change pas (décision 4).
- Rien ne change dans le calcul de la caméra (`camera.ts`) ni de `L.out` (`exits.ts`).
- `L.exit` reste le point des PNJ, des missions et de la cible « sommet » (`missions.ts:285`).
- Le point de vue « sommet » de la mission de visite (rayon 32 m, `missions.ts:214`) est toujours validé depuis le
  nouveau départ (20,5 m < 32 m).
- Cas limites :
  - **Téléphone** : même point. Le recul de 8,91 m est hors de la gare (mesuré).
  - **Mouvement réduit** : la règle est la même.
  - **Nuit et heure enregistrée** (`initHours`) : sans effet, le point ne dépend pas de l'heure.
  - **Sauvegarde existante** : la position du joueur n'est pas sauvegardée, donc il n'y a ni migration ni effet.
  - **Mode photo, intérieur, poursuite, remontée** : sans objet au départ.

### Partie B : déclenchement des chronos (`chronos.ts`, `chronoStep`)
Un chrono de piste démarre au pas de simulation où **toutes** ces conditions sont vraies :
1. **Franchissement de la ligne de départ.**
   - Chaque piste chronométrée a un indice de départ `k0` : 3 par défaut, comme aujourd'hui, et 9 pour Java
     (partie C).
   - La ligne passe par `S[k0]`, perpendiculairement à la direction `u` = (`S[k0+3]` − `S[k0]`) normalisée. Pour
     `k0` = 3, c'est la même direction que le test actuel.
   - Avec `s` la distance signée le long de `u` depuis `S[k0]`, il faut `s < 0` au pas précédent et `s ≥ 0` au pas
     courant. Une apparition en aval de la ligne (`s ≥ 0`) ne déclenche jamais rien.
2. **Dans la largeur de la banderole.** L'écart latéral au moment du franchissement vérifie
   `|w| ≤ min(14, p.w − 4)/2 + 3` m. Pour Java, cela fait 10 m : la banderole mesure 14 m, plus 3 m de tolérance de
   chaque côté.
3. **Dans le sens de la piste.** La vitesse horizontale fait **au plus 45°** avec `u`. Justification :
   - un départ voulu vers la banderole mesure 11° (ancien départ, en avançant) ;
   - un joueur qui s'oriente mesure 51° (nouveau départ, en tournant à droite) ;
   - le pilote automatique des tests vise `S[2]` → `S[6]`, donc moins de 10° à la ligne.
4. Vitesse au moins 2,5 m/s (9 km/h), état `ski`, `chronoCool` écoulé : **inchangé**.

Ce qui ne change pas :
- l'annulation : remontée, motoneige, téléportation, sortie de piste plus de 6 s ;
- l'arrivée, les médailles, les messages « Départ · <piste> » et « Fantôme · … » ;
- le slalom et ses portes : la première est à `S[14]`, après la ligne ;
- le format des fantômes et des records.

Il n'y a pas de règle spéciale pour l'apparition :
- à l'arrivée en remontée, le joueur glisse à 3 m/s dans le cap `outYaw` sans commande. La règle 1 ne se déclenche
  que s'il franchit une ligne ;
- le critère 12 vérifie qu'aucune arrivée ne le fait.

Cas limites :
- **téléphone** : même règle, le joystick donne la même vitesse ;
- **poursuite des pisteurs** : inchangé ;
- **départ juste en aval d'une ligne** : c'était le cas du nouveau départ avec la ligne de Java à `S[3]`. La
  partie C règle ce cas en déplaçant la ligne de Java.

### Partie C : ligne de départ de Java déplacée (décision du propriétaire)
**Géométrie de Java** (sonde du 06/12) : 213 échantillons, espacés de 3,7 à 4,0 m, largeur 26 m, piste rouge.
- Le haut de la piste part de la gare vers l'ouest : de `S[0]` (−1239,9 ; 215,6) à `S[6]` (−1261,4 ; 225,6).
- Elle fait ensuite une épingle (`S[6]` → `S[8]`), puis repart vers le nord-est, en ligne droite.
- Le nouveau départ `L.out` (−1263,26 ; 207,85) est à environ 20 m **au sud** de l'épingle.

Trajectoires mesurées depuis `L.out`, en avançant :
- **vers Pavane, tout droit** : plein sud, x ≈ −1263, z de 208 à 154 en 8 s ;
- **en s'orientant sur place**, à gauche comme à droite : boucles dans x de −1273 à −1253 et z de 196 à 209,5 ;
- **vers Java** : vers le nord, x ≈ −1264, z de 208 à 233 en 6 s, 23 km/h, jusqu'à l'épingle.

**Nouvelle ligne : à `S[9]` (−1255,6 ; 234,5), au lieu de `S[3]` (−1251,2 ; 219,7).**
- Elle est déplacée de **23,6 m le long de la piste**, soit 6 échantillons.
- Direction `u` = `S[9]` → `S[12]`, cap 1,04 rad (nord-est). Demi-largeur de franchissement : 7 + 3 = 10 m.
- Distance à `L.out` : 27,8 m.
- Dans le repère de cette ligne, `L.out` est 20,2 m en amont et 18,9 m sur le côté. Il est hors de la largeur de
  franchissement, donc aucun déclenchement sur place.

Pourquoi `S[9]` :
- c'est le premier échantillon après l'épingle où **tous** les chemins vers Java se rejoignent dans l'axe de la
  piste : depuis `L.out` par le nord, comme depuis le haut de la piste par l'épingle ;
- un joueur qui suit Java la franchit donc avec un cap proche de `u` (moins de 45°) ;
- à `S[6]` ou `S[7]`, dans l'épingle, le cap de celui qui suit la piste fait jusqu'à 60° avec `u` : il ne serait
  pas chronométré.

Ce qui ne la déclenche pas :
- **Pavane** : la descente part vers le sud, donc `s` diminue et la ligne n'est jamais franchie ;
- **s'orienter sur place** : les boucles restent à `s` < −13 m ;
- **aller tout droit vers le nord sans suivre Java** : la ligne est franchie vers z ≈ 250 avec un cap à environ 61°
  de `u`, ce qui est refusé (règle 3). Ce joueur quitte d'ailleurs Java.

Ce qui change avec la ligne :
- **Banderole « DÉPART · JAVA · CHRONO »** (`chronos.ts:186`) : posée à `S[k0]`, donc à `S[9]`. La banderole
  d'arrivée ne change pas.
- **Repère « Départ · <piste> » des missions chrono** (`missions.ts:156`) : il passe aussi à `S[k0]`. Aucune mission
  ne vise Java aujourd'hui (les missions chrono visent la Grande Pente), mais la règle doit valoir pour toutes les
  pistes.
- **Chrono** : il démarre avec `idx = k0`, et le temps de passage vaut 0 à `k0` (aujourd'hui `chrono.it[3] = 0`,
  `chronos.ts:84`).
- **Longueur chronométrée** : de 823 m (`S[3]` → `S[209]`) à environ **800 m**, soit −2,9 %.
- **Temps de référence et médailles.**
  - Le pilote automatique met 3,85 s de `S[3]` à `S[9]`, sur 57,5 s au total (sonde).
  - Valeur de départ : `CHRONO_REF['Java']` = 65 × (1 − 3,85/57,5) ≈ **61 s**, au lieu de 65.
  - Médailles : or 61 s, argent 73 s, bronze 92 s, au lieu de 65, 78 et 98 s.
  - Mesure de contrôle : le pilote, qui fixe déjà toutes les références, refait Java avec la nouvelle ligne. Son temps
    doit être compris entre 59 et 63 s ; sinon, on prend son temps arrondi.
- **Records de Java** (`RIDER.runs['Java']`) : conservés tels quels, médailles comprises. Ils ont été faits sur un
  parcours plus long d'environ 4 s : ils seront battus facilement, sans perte de données. Aucune migration.
- **Fantômes de Java** (clé `valdessapins.ghosts`).
  - Le nombre d'échantillons est inchangé : `ghostFor` (`chronos.ts:66-69`) rejouerait donc un ancien fantôme,
    décalé de 23,6 m et de 3,85 s. Ce n'est pas comparable.
  - **Proposition, sans changer le format** : un fantôme n'est rejoué que si son premier temps de passage non nul
    (le 0 de `g.it`) est à l'indice `k0` de la piste. Les anciens fantômes ont ce 0 à l'indice 3, le fantôme intégré
    du slalom aussi : seuls ceux de Java sont écartés.
  - Le même test sert dans `chronoEnd` (`chronos.ts:127`) : un ancien fantôme de Java est considéré comme non valide
    et il est **remplacé par la prochaine descente chronométrée terminée**. D'ici là, il reste stocké tel quel.
- **Robot** : `runPiste` part de `S[3]` et ne lit pas le chrono. Il passe sous la nouvelle banderole sans effet.
- **Autres objets** : le panneau de piste (`assembly.ts:750`, posé à `S[3]`) ne bouge pas, ce n'est pas la
  banderole du chrono. Joseph se tient sur Java vers l'échantillon 5, décalé de 24 m (`missions.ts`, entrée
  `joseph`) : à vérifier contre les poteaux de la nouvelle banderole (critère 18).

## Hors périmètre
- Les sorties de bâtiment (233 portes sur 268, caméra dans le bâtiment). C'est un problème distinct, à inscrire au
  backlog (décision 3).
- Tout évitement d'obstacles par la caméra, et toute modification de `updateCamera` ou `clampCamera`.
- Le texte du bandeau de départ (par exemple lister les sorties comme à l'arrivée).
- L'écran d'accueil coupé (B17) et le toast qui couvre le skieur (B18).
- Le changement de remontée de départ et le recul de la caméra sur téléphone (T6).
- La recalibration générale des temps de référence (`CHRONO_REF`) et le réenregistrement du fantôme intégré du
  slalom (Bastien, `chronos.ts:212`). Avec la nouvelle règle, ils sont plus cléments d'environ 1 s. Le directeur en
  fait une entrée de backlog P3, à traiter si le playtest le demande. Seule la référence de Java change ici
  (partie C).
- Le déplacement des lignes des autres pistes.
- La lisibilité de la banderole « DÉPART » et tout indice « passe sous la banderole pour lancer le chrono ».

## Critères d'acceptation

Critères 1 à 8 : partie A. Critères 9 à 13 : partie B. Critères 14 à 19 : partie C.

Les mesures se font avec le pilotage de `tests/helpers.ts` (`openGame`, `start`), sur deux formats :
**ordinateur 1000 × 560** et **téléphone 844 × 390** (`hasTouch`, `isMobile`).

1. Juste après `start`, sur les deux formats :
   - la position du joueur est à moins de 0,5 m (en plan) de `SPAWN_LIFT().out` ;
   - `P.yaw` = `SPAWN_LIFT().outYaw` à 0,01 rad près ;
   - `P.state` vaut `'ski'`.
2. Après 2 s (120 images à 1/60 s, sans commande), la caméra est à plus de 1 m de l'emprise de toute gare, sur les
   deux formats. L'emprise est le rectangle `inStation` de `exits.ts:36`, haut et bas, pour toutes les remontées.
   La caméra est aussi hors de l'emprise de tout `BUILDINGS` (rectangle `x, z, rot, w, d`, marge 0,5 m).
3. Même instant, mêmes formats : on prend 20 points régulièrement espacés sur le segment qui va de la caméra à la tête
   du skieur (`P.pos` + 1,2 m). Aucun de ces points n'est dans l'emprise d'une gare ou d'un bâtiment (mêmes
   rectangles, marge 0).
4. Même instant, mêmes formats : la tête du skieur, projetée par `camera.project`, est dans le cadre.
   - Valeurs exigées : x dans [−0,5 ; 0,5] et y dans [−0,5 ; 0,5] (coordonnées normalisées).
   - Valeur mesurée par la sonde : x ≈ 0, y ≈ −0,09.
5. **Pente visible devant.** Le relief à 30 m devant le skieur (dans le cap `outYaw`) est au moins 2 m plus bas que
   sous le skieur (mesuré : −4,13 m). Ce point du relief, projeté par la caméra, est dans le cadre (|x| < 1 et
   |y| < 1).
6. **Arrivée en remontée sur téléphone.** `tests/sorties.spec.ts` est rejoué à 844 × 390 tactile, ou le test reçoit
   en plus le recul tactile de 8,91 m. Pour chaque télésiège et télécabine, la caméra est hors de l'emprise des gares
   (critère 2). Cela garantit que le nouveau départ et les arrivées restent sains sur téléphone.
7. **Captures pour le testeur de jeu.** Il faut une capture à 2 s sur chaque format, ajoutée aux vues ou faite par
   une sonde. Sur l'une comme sur l'autre, le skieur est visible et entier, le ciel occupe le haut de l'image, et
   aucun toit ni plancher de gare n'apparaît. La vue `jeu-depart` de `tests/views.json` est l'une de ces captures.
8. **Repli.** Sur une remontée de départ sans `outPass`, le joueur est posé comme aujourd'hui (`L.exit`, `exitYaw`).
   Un test unitaire ou une sonde le vérifie avec un `L.out` forcé à `undefined`.

9. **Pas de chrono en s'orientant au départ.** Depuis le nouveau départ, sur les deux formats, on joue 4 scénarios
   de 8 s : avancer tout droit ; avancer en tournant à gauche ; avancer en tournant à droite ; rester immobile.
   Dans aucun cas un chrono ne démarre (`__ski.chrono` reste `null`).
   - Aujourd'hui : slalom à 5,69 s tout droit, Java à 1,42 s à droite.
10. **Pas de chrono sans franchir la ligne.** Le skieur est posé dans le disque actuel d'une piste chronométrée, en
    amont de la ligne, mais avec un cap à 60° de `u`. Après 4 s à plus de 9 km/h, aucun chrono n'a démarré.
    - Cas Java : s = −5 m, w = 0.
    - Aujourd'hui : le chrono démarre.
11. **Chrono au franchissement voulu.** Le skieur est posé à `S[1]` d'une piste chronométrée, cap `S[1]` → `S[6]`,
    puis avance. Le chrono démarre au pas où `s` passe de négatif à positif, à 0,5 m près de la ligne. À ce
    moment, `chrono.t` vaut 0 et le toast « Départ · <piste> » est affiché.
    - Pistes vérifiées : les 10 de `CHRONO_REF`.
12. **Arrivées en remontée.** Vraie montée (comme `sorties.spec.ts`), puis 4 s sans commande à l'arrivée : aucun
    chrono, pour chaque télésiège et télécabine.
13. **Chrono après un détour.** On part du haut de Java (`S[1]`) et l'on suit la piste par l'épingle. Le chrono de
    Java démarre au franchissement de `S[9]` et non avant : `__ski.chrono` reste `null` jusqu'à `S[8]`.
14. **Ligne de Java franchie naturellement depuis le départ.** On part du nouveau départ, sans téléportation, sur
    les deux formats. Le pilote vise `S[7]`, puis suit les échantillons de Java (`steerTo`, plafond 65 km/h). Le
    chrono de Java démarre en moins de 15 s, au franchissement de la ligne de `S[9]` : `chrono.p.name` vaut
    `'Java'`, `chrono.idx` vaut 9 et `|w|` ≤ 10 m.
15. **Pas de Java ni d'autre chrono vers Pavane.** C'est le critère 9 : 8 s tout droit, à gauche, à droite et
    immobile, aucun chrono. On ajoute 20 s du pilote sur Pavane depuis le nouveau départ : aucun chrono non plus.
16. **Nouvelle référence de Java.**
    - `medalTimes(Java)` vaut [92, 73, 61] (valeur de départ).
    - Le pilote, de la ligne `S[9]` à l'arrivée, met entre 59 et 63 s ; si ce n'est pas le cas, on ajuste la
      référence à son temps arrondi et on le note dans « Réalisation ».
    - Le carnet (onglet des pistes, `journal.ts:72`) affiche les nouveaux temps.
17. **Fantômes et records de Java.**
    - On prépare une sauvegarde avec un fantôme de Java enregistré à l'ancienne (`it[3] = 0`) et un record
      `RIDER.runs.Java` = 70 s, médaille argent.
    - Après chargement, `ghostFor(Java)` renvoie `null`, le record et la médaille sont intacts, et
      `valdessapins.ghosts` contient toujours l'ancien fantôme.
    - Après une descente de Java terminée, le fantôme est remplacé (`it[9] = 0`), même si la descente est plus lente.
    - Le fantôme intégré du slalom reste rejoué.
18. **Banderole.**
    - Les deux poteaux de la banderole « DÉPART · JAVA · CHRONO » sont à moins de 0,5 m de la ligne de `S[9]`.
    - Il n'y a plus de banderole de départ à `S[3]`.
    - Aucun poteau n'est à moins de 2 m d'un obstacle (`obstacles`), d'un bâtiment, d'un pylône de remontée ou de
      Joseph.
19. **Repère de mission.** Pour une mission `chrono` fictive sur Java, le repère « Départ · Java » est à `S[9]`
    (`missions.ts:156`).

## Non-régression
- **`tests/boot.spec.ts`, test « parité : état initial identique à game.html ».** La position de départ change :
  ce test va échouer.
  - Il compare `pos` et `yaw` après 2 s à la référence figée `tests/baselines/etat-initial.json` : pos
    (−1246,060767 ; 592,675051 ; 218,230586), yaw −1,212259.
  - `game.html` n'existe plus (`../index.html` est absent, donc `HAS_LEGACY` est faux) : la référence **ne peut pas
    être réenregistrée**.
  - Proposition : ajouter une exception documentée dans le test, sur le modèle de l'exception T15d (Funiplagne).
    Le test vérifierait que `pos` est à moins de 0,5 m de `SPAWN_LIFT().out` et que `yaw` vaut `outYaw`, puis
    reprendrait `pos` et `yaw` de la référence pour comparer le reste à l'identique : pistes, remontées, bâtiments,
    arbres, PNJ, missions, appels de dessin.
  - La référence elle-même n'est pas modifiée. Exception **acceptée** (décision 1), avec un commentaire qui renvoie à
    S02.
- **`tests/boot.spec.ts`, test « démarrage »** (contrat d'identifiants du HUD) : inchangé.
- **`tests/views.spec.ts`** : la vue `jeu-depart` change, c'est voulu (critère 7). Les autres vues sont à caméra fixe
  ou placée : aucun changement attendu.
- **`tests/hud.spec.ts`** (3 formats, état « repos » mesuré au départ) : le cartouche affiche « Pavane » au lieu de
  « Java » et un panneau de piste peut entrer dans le champ. Seuls les chevauchements du HUD sont testés : le test
  doit rester vert sans nouveau problème.
- **`tests/mobile.spec.ts`, `tests/telephone.spec.ts`** : ils démarrent puis téléportent ou appellent les fonctions
  directement. Ils doivent rester verts.
- **`tests/robot.spec.ts`** : il ne part pas du point de départ (`runPiste` téléporte), donc la parité est inchangée.
- **`tests/sorties.spec.ts`** : `L.out` n'est pas modifié. Il doit rester vert, en plus du critère 6.
- **`tests/perf.spec.ts`** : il téléporte à Plagne Centre. Aucun coût par image n'est ajouté. Plafonds : 1 700
  appels de dessin sur ordinateur, 400 en tactile. La sonde mesure 267 appels sur ordinateur et 246 sur téléphone au
  départ actuel ; le nouveau départ doit être comparable.
- **Sauvegarde** : rien n'est touché, aucune migration.
- **`tests/slalom.spec.ts`** (le slalom compte 38 portes). Le test part de `S[2]`, une ligne en amont : la descente
  propre doit toujours démarrer (`started`), passer les **38 portes sur 38 avec 0 manquée**, et la descente droit
  dans la pente doit garder `straight.miss` au-dessus de 5.
  - La référence figée `tests/baselines/slalom.json` donne `clean.best` = 86,25 s.
  - Le temps part désormais à la ligne et non dans le disque : `clean.best` va **baisser d'environ 0,5 à 1 s**.
  - Proposition d'exception documentée, sur le modèle de celle de `boot` :
    `reference − 2 s ≤ clean.best ≤ reference`, tout le reste identique (`gates`, `ghost`, `clean.gates`,
    `clean.miss`, `straight`).
  - Exception **acceptée** par le directeur (décision 6). Commentaire du test renvoyant à S02.
- **`tests/hud.spec.ts`, état « chrono »** : le test part de `S[2]` avec une vitesse dans le sens de la piste et
  200 pas (1,67 s à environ 8 m/s). La ligne est donc franchie, et le chrono doit être affiché comme avant.
- **`tests/robot.spec.ts`** : `runPiste` part de `S[3]` et ne lit pas les chronos. La parité est inchangée, Java
  compris.
- **Chronos des autres pistes** : `k0` = 3, donc la ligne et la banderole sont au même endroit qu'aujourd'hui. Seule
  la règle de franchissement change (partie B).
- **Fantômes et records.**
  - Clé `valdessapins.ghosts` et `RIDER.runs` : le format ne change pas, et un fantôme enregistré avant reste rejoué
    (même nombre d'échantillons).
  - Il démarrera environ 0,5 à 1 s « en avance » au départ, et les anciens records sont un peu plus faciles à
    battre. C'est acceptable sans migration.
  - Contrôle : la sauvegarde d'un record après une descente est inchangée (`tests/economy.spec.ts` et
    `tests/save.spec.ts` restent verts).

## Décisions du directeur (06/12, après arbitrage du propriétaire)
1. **Exception documentée dans `boot.spec.ts` : acceptée.**
   - Modèle : l'exception T15d.
   - Seules la position et l'orientation de départ sont exclues de la comparaison avec `etat-initial.json`. Elles
     sont vérifiées contre `SPAWN_LIFT().out` et `outYaw`.
   - Un commentaire du test renvoie à S02.
2. **Départ face à Pavane (bleue) : accepté.**
3. **Sorties de bâtiment** (233 portes sur 268, caméra dans le bâtiment) : hors périmètre. Le directeur en fait une
   entrée de backlog P1.
4. **Sorties listées dans le bandeau de départ** : hors périmètre.
5. **Nouvelle exigence du propriétaire** : au départ, aucun chrono de piste ne se lance tout seul. Le chrono ne
   démarre qu'au franchissement voulu d'un départ chronométré, dans le sens de la piste. Elle est intégrée en
   partie B.

6. **Exception documentée sur `slalom.json` : acceptée par le directeur.** `clean.best` doit être compris entre la
   référence − 2 s et la référence, avec 38 portes sur 38 et 0 manquée ; tout le reste est identique.
7. **Ligne de Java déplacée : décision du propriétaire.** Elle doit être franchie naturellement depuis le nouveau
   départ, sans remonter, et ne rien déclencher vers Pavane ou en s'orientant sur place. Voir la partie C.
8. **Recalibrage général des temps et du fantôme de Bastien** : hors périmètre. Le directeur en fait une entrée de
   backlog P3, conditionnée au playtest.

## Questions ouvertes
Aucune pour le propriétaire.

Point d'attention pour le directeur : l'ancien fantôme de Java n'est plus rejoué. Il reste stocké jusqu'à la
prochaine descente chronométrée de Java, qui le remplace. Le format ne change pas et aucun record ni aucune médaille
n'est perdu (critère 17).

## Réalisation

### Fichiers modifiés
- `web/src/game/boot.ts` : `spawnPose(L)` (nouveau) donne le point de départ : `L.out` / `outYaw` si `L.outPass` et
  `L.out` existent, sinon `L.exit` / `exitYaw` (repli). `boot()` l'utilise. Exposés à `window.__ski` pour les tests :
  `SPAWN_LIFT`, `spawnPose`, `startLine`, `ghostFor`, `chronoAbort`, `CHRONO_GATES`.
- `web/src/game/progression.ts` : `CHRONO_K0 = { Java: 9 }` et `chronoK0(p)` (3 par défaut) ; `CHRONO_REF['Java']`
  65 → 61 (médailles 92 / 73 / 61) ; `CHRONO_U = { 'Puy du Fou': -0.613 }`, axe imposé de la ligne (décision 2
  après réalisation).
- `web/src/game/chronos.ts` :
  - `startLine(p)` : ligne par `S[k0]`, `u` = `S[k0+3]` − `S[k0]` normalisé (ou le cap de `CHRONO_U`), demi-largeur
    `min(14, p.w − 4)/2 + 3` ;
  - `chronoStep` : à chaque pas, distance signée `s` à la ligne de chaque piste chronométrée (table `LINE_S`, mise à
    jour même chrono lancé, pour ne jamais garder une valeur périmée). Départ si `s` passe de < 0 à ≥ 0, `|w|` ≤
    demi-largeur, vitesse horizontale à 45° au plus de `u`, plus les conditions inchangées (`ski`, 2,5 m/s,
    `chronoCool`). Un saut de plus de 3 m d'un pas à l'autre (téléportation) n'est pas un franchissement (1 pas =
    1/120 s, soit 0,3 m à 130 km/h) ; premier pas sans valeur précédente : rien ;
  - chrono démarré avec `idx = k0`, `it[k0] = 0` ; intermédiaires calculés depuis `k0` (identique pour `k0` = 3) ;
  - `ghostStart(g)` : premier indice non nul de `g.it`. `ghostFor` et `chronoEnd` exigent `ghostStart(g) === k0` :
    l'ancien fantôme de Java n'est plus rejoué, reste stocké, et la prochaine descente terminée le remplace ;
  - banderole DÉPART posée à `S[k0]` (orientation inchangée, `S[k0]` → `S[k0+1]` : 1,6° de `u` pour Java, poteaux à
    0,19 m de la ligne) ; pour une piste de `CHRONO_U` (Puy du Fou), la banderole DÉPART suit l'axe imposé ;
    `CHRONO_GATES` garde la position des poteaux pour les tests.
- `web/src/game/missions.ts` : repère « Départ · <piste> » à `S[chronoK0(p)]`.
- `web/tests/boot.spec.ts` (exception documentée, décision 1) : la partie au nouveau départ vérifie la position à
  moins de 0,5 m de `L.out`, le cap à 0,01 rad de `outYaw`, l'état `ski`, et des appels de dessin à moins de 1,1 fois
  la référence. Puis une **seconde partie, ramenée sur l'ancien départ** (`L.exit`, `exitYaw`, avant `start`), est
  comparée à l'identique à `etat-initial.json`, position et cap après 2 s et appels de dessin compris. C'est plus
  strict que « reprendre pos et yaw de la référence » : les appels de dessin ne sont comparables que vus du même
  endroit (366 au nouveau départ contre 365 dans la référence prise à l'ancien).
- `web/tests/slalom.spec.ts` (exception documentée, décision 6) : `référence − 2 s ≤ clean.best ≤ référence`, 38 portes,
  0 manquée, le reste identique. **Retouche du scénario** : l'attente avant la descente droit dans la pente passe de
  300 à 800 pas. Le commentaire disait « laisse passer le délai entre deux chronos » (6 s), mais 300 pas ne font que
  2,5 s. L'ancien disque rattrapait le skieur après le délai, la ligne non : sans la retouche, `straight` ne démarrait
  plus (0 porte manquée). Avec elle, `straight` = { miss: 38, started: true }, comme la référence.

### Tests ajoutés : `web/tests/camera-depart.spec.ts` (5 tests)
| Test | Critères |
|---|---|
| départ (ordinateur) et départ (téléphone 844 × 390, tactile) | 1, 2, 3, 4, 5, 7 (capture `test-results/camera-depart/depart-<format>.png`, haut de l'image clair et bleuté), 9, 15, 14 ; appels de dessin sous les plafonds |
| chronos : ligne, biais, repli, banderole, repère | 8 (`spawnPose` avec `out` ou `outPass` indéfini), 10 (les 10 pistes, ± 60°, 15 km/h imposés), 11 (les 10 pistes), 13, 18, 19 |
| Java : référence, fantôme, record | 16, 17 |
| arrivées en remontée sur téléphone | 6, 12 (10 télésièges et télécabines, vraie montée, 12 images puis 4 s sans commande) |

Mesures principales :
- départ, à 2 s : caméra en (−1263,37 ; 594,69 ; 214,45) sur ordinateur et en (−1263,40 ; 595,56 ; 216,76) sur
  téléphone ; tête du skieur projetée en (0 ; −0,09) et (0 ; −0,10) ; relief à 30 m : −4,13 m ; aucun des 20 points
  du segment caméra → tête n'est dans une gare ou un bâtiment ;
- tout droit, à gauche, à droite, immobile (8 s) et pilote sur Pavane (20 s) : aucun chrono, sur les deux formats ;
- Java depuis le départ (viser `S[7]`, puis suivre la piste) : chrono de Java à 7,5 s, `idx` 9, s = 0,05 m,
  w = −1,8 m, 23 km/h ;
- cap à 60° (s = −5 m, w = 0) : la ligne est franchie entre les poteaux à 15 km/h, aucun chrono (20 cas sur 20) ;
- depuis `S[1]` en avançant : chrono à s ≤ 0,05 m sur les 10 pistes, `chrono.t` = 0, toast « Départ · <piste> » ;
  Java à `S[9]` après être passé par `S[8]` ;
- banderole de Java : poteaux à ±0,19 m de la ligne, obstacle le plus proche à 26 m, remontée à 14 m, Joseph à 25 m ;
- arrivées en remontée (téléphone) : caméra hors des gares (recul 9,2 m), aucun chrono, 10 sur 10.

Le carnet affiche 1:32.0 / 1:13.0 / 1:01.0 pour Java.

### Résultats
- `npm run typecheck` : OK.
- `npx playwright test tests/camera-depart.spec.ts` : `5 passed (6.3m)`.
- Contre le `dist/` d'avant la modification : `5 failed` sur les 4 premiers tests du fichier et sur la parité de
  `boot`. Le test des arrivées passait déjà : aucune arrivée ne franchissait de ligne, comme le disait la fiche.
  Les échecs « avant » viennent surtout des accesseurs absents (`SPAWN_LIFT`, `ghostFor`). La preuve de
  comportement tient aux mesures de la fiche (Java à 1,42 s, slalom à 5,69 s) et au temps du slalom, passé de 86,25
  à 85,45 s.
- Non-régression, `boot`, `slalom`, `robot`, `save`, `economy` : `10 passed (2.3m)` au premier passage, avec 2 échecs
  `boot` et `slalom` corrigés ci-dessus. Puis `boot` et `slalom` : `3 passed (52.0s)`.
- `hud`, `sorties`, `perf`, `mobile`, `telephone`, `zone-lente`, `patrol` : `15 passed (13.8m)`.
- `robot` : parité inchangée (113/115 pistes, 17 chutes).
- `views` n'a pas été lancé : la vue `jeu-depart` changera, c'est voulu. Les captures du critère 7 sont faites par
  le test.

### Décisions du directeur après réalisation
1. **Critère 16 : référence de Java gardée à 61 s.** Le rapport référence / pilote (61 / 53,6 ≈ 1,14) est cohérent
   avec l'ancien Java (65 / 55 ≈ 1,18) et avec `robot.json` (1,0 à 1,4). Le critère devient : « pilote < 61 s et
   rapport référence / temps du pilote entre 1,0 et 1,4 ». Test adapté : 53,6 s, rapport 1,14.
2. **Puy du Fou : un joueur qui suit la piste doit être chronométré.** Réalisé sans déplacer la ligne (toujours à
   `S[3]`) :
   - son axe est orienté selon la direction moyenne des deux approches mesurées : tout droit depuis `S[1]` (cap
     −0,831 rad au franchissement) et pilote qui suit la piste (cap −0,395 rad). La moyenne est −0,613 rad
     (`CHRONO_U`), contre −1,338 rad pour `S[3]` → `S[6]` ;
   - angles au franchissement avec le nouvel axe : 13° tout droit, 5° pour le pilote (contre 29° et 54° avant) ;
   - la banderole DÉPART de Puy du Fou est tournée dans cet axe ;
   - le cas à ±60° reste valide : 20 cas sur 20 sans chrono, Puy du Fou compris ;
   - cas générique ajouté au test : sur les 10 pistes, le skieur qui avance tout droit et le pilote qui suit la piste
     depuis `S[1]` déclenchent tous deux le chrono, à 45° au plus (de 0° à 21°), sur la ligne, `t` = 0, avec le toast.
     Le test vérifie aussi que sa ligne recalculée est celle du jeu (`startLine`).
3. **Écarts 3, 4 et 5 acceptés.** Pour l'écart 4 : au départ, le téléphone dessine 342 appels, soit une **marge de
   58 appels sous le plafond de 400**. C'est à surveiller pour toute fiche qui ajoute des objets visibles depuis le
   sommet du Bécoin.

Résultats après ces décisions, en premier plan, port 4301 :
- `camera-depart.spec.ts` : `5 passed (6.3m)` ;
- `boot.spec.ts` et `slalom.spec.ts` : `3 passed (52.1s)`.

### Écarts et limites (avant les décisions ci-dessus)
1. **Critère 16, mesure de contrôle : non tenue, référence laissée à 61 s, décision du directeur attendue.**
   - Le pilote met **53,6 s** de la ligne `S[9]` à l'arrivée en descente isolée (1 chute) et **50,2 s** dans la
     séquence du test `robot` (0 chute ; 55,3 s depuis `S[3]`, donc 5,1 s de `S[3]` à la ligne et non 3,85 s).
     On est loin de la fourchette 59–63 s.
   - La prémisse « le pilote fixe les références » ne tient pas : dans `robot.json`, les références valent 1,0 à
     1,4 fois le temps du pilote (Java 65 pour 55 s, Grande Pente 72 pour 64 s, slalom 79 pour 61 s, Gavotte 185
     pour 158 s).
   - La règle de repli (« on prend son temps arrondi ») donnerait 50 ou 54 s. L'or de Java serait alors au temps du
     pilote, soit nettement plus dur qu'avant et que les autres pistes. C'est un choix d'équilibrage que je n'ai pas
     fait seul.
   - 61 s garde le rapport habituel : environ 1,15 à 1,2 fois le pilote.
   - Le test vérifie seulement que le pilote fait moins de 61 s (l'or reste à sa portée) et consigne son temps.
2. **Puy du Fou : la règle des 45° refuse le pilote qui suit la piste.**
   - Le haut de la piste tourne à angle droit autour de `S[3]` : la tangente y fait environ 50° avec
     `u` = `S[3]` → `S[6]`.
   - Posé à `S[1]` et avançant tout droit (lecture littérale du critère 11), le skieur franchit la ligne à 29° et le
     chrono part. En revanche, le pilote qui suit les échantillons la franchit à 54° et **n'a pas de chrono**
     (mesure consignée par le test, non exigée).
   - Les 9 autres pistes partent dans les deux cas.
   - Un joueur qui prend le virage par l'extérieur peut donc ne pas être chronométré sur Puy du Fou.
   - Pistes possibles, hors fiche : `u` pris sur la tangente locale, ou une ligne de Puy du Fou déplacée. À arbitrer.
3. **Appels de dessin au départ** : 356 sur ordinateur et 342 sur téléphone, contre 267 et 246 à l'ancien départ
   (même mesure : 120 images, puis `renderInfo`). C'est sous les plafonds (1 700 et 400), mais la marge tactile
   tombe à 58. La vue embrasse maintenant la pente et le stade de slalom. `perf` (Plagne Centre) est inchangé.
4. Intermédiaires « Inter 1/2/3 » : calculés depuis `k0` au lieu de 3. C'est identique pour les 9 autres pistes ;
   pour Java, les quarts portent sur le parcours chronométré.
5. Le texte du carnet (« Le chrono démarre en passant la banderole DÉPART… ») reste juste. Il vouvoie encore,
   mais il est hors périmètre.
6. Pas de migration : ni le format de sauvegarde ni celui des fantômes ne change. L'ancien fantôme de Java reste
   dans `valdessapins.ghosts` jusqu'à la prochaine descente de Java terminée (critère 17 vérifié).
