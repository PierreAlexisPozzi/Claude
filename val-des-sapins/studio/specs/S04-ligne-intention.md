# S04-ligne-intention : le chrono ne part que si le skieur prend la piste

- **Backlog** : B32 · **Pilier** : P1 (la glisse d'abord), P3 (toujours une raison de rejouer), P4 (compris sans manuel) · **Taille** : M
- **Statut** : livré (revue OK avec remarques, QA OK 12/12)

## Problème joueur
Depuis le départ du jeu, le skieur qui part vers la Grande Pente passe sous la banderole DÉPART de Java en biais, et le
chrono de Java part. Le propriétaire l'avait signalé : « dans le jeu ça me lance le chrono d'une des pistes alors qu'il
me faudrait le temps de me diriger vers la piste que je souhaite ». La preuve est dans la QA de S03, sonde Q5
(`studio/qa/S03-ligne-armee.md`) : la ligne de Java est franchie à 42° et 44° de l'axe, à 12 et 23,4 km/h, et le chrono
part à s ≈ 0.

La sonde de cette fiche montre que le cas est plus large que Q5. Sur 612 trajets depuis le départ du jeu, **30 lancent
le chrono d'une piste qu'on ne vise pas** (28 Java, 2 Stade). Les angles de franchissement vont de 25° à 44°.

## État actuel
Code de `web/src/game/chronos.ts` :
- `inAxis` (ligne 41) : la vitesse horizontale fait au plus 45° avec l'axe `u` de la ligne (`COS45`, ligne 33). La même
  fonction sert à deux endroits :
  - pour **armer** la ligne (ligne 64), au franchissement, entre les poteaux (`|w| ≤ hw`), sans vitesse minimale ;
  - pour **lancer** le chrono (ligne 68), tant que la ligne est armée. Il faut aussi l'état `ski` ou `air` et une
    vitesse d'au moins 2,5 m/s (9 km/h).
- Bande : 12 m en aval de la ligne (`ARM_BAND`, ligne 38). On désarme en sortant de la bande par l'amont, l'aval ou le
  côté (ligne 57).
- Au lancement, `chrono.t` vaut 0 et `it[k0]` vaut 0 (`chronoBegin`).
- Après 6 s hors piste, le chrono est annulé avec le toast « Chrono annulé · <piste> · Sortie de piste » (ligne 83).
  C'est ce que voit le joueur Q5, environ 6 s après le « Départ · Java ».
- Tables par piste déjà en place dans `web/src/game/progression.ts` : `CHRONO_K0 = { Java: 9 }` (ligne 26) et
  `CHRONO_U = { 'Puy du Fou': -0.613 }` (ligne 32).

### Mesures (sonde `tests/_gd_S04.spec.ts`, supprimée)
La sonde a tourné sur le build du code actuel. Elle a été supprimée ; une copie est gardée dans le dossier temporaire de
session.

**Géométrie autour du départ du jeu** (`L.out` du Télésiège Bécoin : −1263,3 ; 207,8 ; altitude 592 m) :

| Ligne DÉPART | Distance au départ | Cap de `u` | Position du départ dans le repère de la ligne | Remarque |
|---|---|---|---|---|
| Java (`S[9]`) | 27,7 m | 59° | s = −20,2 m, w = −18,9 m | même altitude ; c'est la seule ligne en aval proche |
| Stade de slalom (`S[3]`) | 43,3 m | 106° | s = −24,6 m, w = +35,6 m | 5 m plus bas |
| Mont Saint-Sauveur | 208 m | 92° | — | 23 m plus bas |
| Gavotte, Grande Pente | 328 et 338 m | — | — | **60 m plus haut** : on ne les atteint pas depuis le départ |
| les 5 autres | de 600 à 1 700 m | — | — | — |

La Grande Pente n'est atteignable qu'à partir de sa partie basse, autour de `S[55]` à `S[75]` (altitude de 560 à
514 m). Pour y aller, on part vers le nord-nord-est, cap 15° à 35°. Ce trajet longe le départ de Java (cap 59°, puis
65° à 69° après `S[15]`) **sur environ 20 à 45 m** avant de s'en écarter.

**Balayage** : 612 trajets depuis le départ. Le pilote de test (`steerTo`) vise un échantillon sur cinq de 11 pistes
(Java, Stade, Mont Saint-Sauveur et II, Grande Pente, Gavotte, Pavane et II, Morbleu, Liaison Aime 2000, Les Coqs), à
moins de 450 m. Quatre vitesses plafond : 12, 20, 30 et 45 km/h. Le trajet dure 50 s au plus, puis le skieur suit la
piste visée pendant 8 s. Pour chaque franchissement, on relève l'angle avec `u` à chaque pas dans la bande de 12 m.

| Famille | Angle au franchissement | Angle minimal **dans la bande**, à ≥ 9 km/h | Que se passe-t-il ensuite |
|---|---|---|---|
| Parasite : vers la Grande Pente (`S[30]` à `S[60]`), ligne de Java | 25° à 44° | **23,1°** (`S[60]`, 12 km/h) ; ≥ 24,7° ailleurs | le cap reste entre 23° et 45° jusqu'à 25 m ; sortie du couloir de Java (13 m de l'axe de la piste) entre 18 et 49 m |
| Parasite : vers Liaison Aime 2000 `S[80]`, ligne du Stade | 44° et 45° | 42,3° | sortie par l'aval, près du poteau (w ≈ 9 m) |
| Parasite : on descend Mont Saint-Sauveur et on passe la ligne de l'École Aime 2000 (6 cas sur 12, sonde complémentaire) | 42° à 44°, à 61 km/h | 41,6° | sortie par le côté |
| Voulu : depuis le départ vers Java, en visant `S[4]` à `S[9]` (critère 14 de S02 : `S[7]`) | 5° à 16° | — | lancé sur la ligne |
| Voulu : depuis le départ vers Java, **en coupant** vers `S[10]` à `S[13]` | 24° à 37° | **passe sous 20° entre 0,7 et 11,4 m** | il tourne dans l'axe de la piste |
| Voulu : critère 11 de S02, depuis `S[1]`, « avancer » et pilote, 10 pistes | 0° à **22,1°** (pilote d'Émile Allais) ; Crête-Côte « avancer » : 20,8° | — | lancé sur la ligne |
| Voulu : départs arrêtés de S03 (critères 1, 2 et 12), 10 pistes | ≤ 5,1° au moment des 9 km/h | — | — |
| Voulu : slalom (`slalom.spec.ts`), HUD (`hud.spec.ts`) | 8,3°, 0,9° et 2,7° | — | — |

Ce qu'on en tire :
1. **Au franchissement, on ne peut pas trancher.** Coupé vers Java, on passe à 24°-37°. En route vers la Grande Pente,
   on passe à 25°-44°, au même endroit (w de −9,7 à +1,5 m). Les deux trajets ne se distinguent qu'**après** la ligne :
   celui qui prend Java se remet dans l'axe en moins de 12 m, l'autre garde son biais.
2. **Un seuil unique ne suffit pas.**
   - Un seuil sous 23° pour toutes les pistes retarderait les départs voulus à 20,8° et 22,1° du critère 11. Ils ne
     partiraient plus sur la ligne.
   - À 25°, quatre départs parasites vers la Grande Pente restent lancés.
   - Le seuil strict doit donc ne valoir que pour Java : c'est la seule ligne que longe un trajet vers une autre piste.
3. **Une confirmation après la ligne est écartée** (lancer le chrono sans l'afficher, puis confirmer au bout de 40 à
   50 m dans le couloir de la piste). Trois raisons :
   - le skieur qui file tout droit depuis `S[1]`, alors que la piste tourne, sort lui aussi du couloir à 24-27 m
     (Crête-Côte, Émile Allais, Puy du Fou) ;
   - il faudrait réécrire les assertions « toast et `t = 0` au pas du franchissement » de `camera-depart.spec.ts` et
     `ligne-armee.spec.ts` ;
   - le « Départ » s'afficherait 3 s après la banderole sur toutes les pistes.

## Comportement attendu

### 1. Armer : inchangé
Une ligne s'arme au franchissement d'amont en aval, entre les poteaux, à 45° au plus de `u`, sans vitesse minimale,
comme dans S03. `chronoArmed()` désigne donc encore Java pour le skieur qui va vers la Grande Pente : c'est voulu. Le
cas est désarmé en sortie de bande, comme aujourd'hui.

### 2. Lancer : un cap plus strict, propre à chaque piste
Le chrono d'une ligne armée part au premier pas où toutes ces conditions sont vraies (le reste de S03 est inchangé) :
- état `ski` ou `air` ;
- `P.vel.length() ≥ 2,5` m/s ;
- la vitesse horizontale fait **au plus `capLancement(p)`** avec `u`, où :
  - **`capLancement` vaut 30° par défaut** (au lieu de 45°) ;
  - **il vaut 20° pour Java**, dans une table par piste comme `CHRONO_K0` et `CHRONO_U`. Le développeur choisit le nom.

Justification des valeurs :

| Seuil | Ce qu'il laisse passer sur la ligne | Ce qu'il arrête | Marge mesurée |
|---|---|---|---|
| 30° (défaut) | tous les départs voulus du critère 11 (≤ 22,1°), les départs arrêtés (≤ 5,1°), le slalom, le HUD | Liaison → Stade (≥ 42,3°), Mont Saint-Sauveur → École (≥ 41,6°) | 7,9° côté voulu ; 11,6° côté parasite |
| 20° (Java) | Java depuis `S[1]`, au pilote et en avançant (13,5° à 14,8°) ; Java depuis le départ en visant `S[7]` (10° à 13°, critère 14 de S02) | les 28 trajets vers la Grande Pente (≥ 23,1° dans toute la bande) | 5,2° côté voulu sur la ligne ; 3,1° côté parasite |

Pour Java, le skieur qui coupe vers `S[10]`-`S[13]` (24° à 37°) n'est plus lancé sur la ligne. Il l'est dans la bande,
dès qu'il passe sous 20°, entre s = 0,7 et 11,4 m selon les mesures. Ce n'est pas « refuser » ce départ : c'est attendre
qu'il soit dans la piste.

**Ce qui n'est pas pris** : un seuil d'armement plus strict. Il couperait aussi les départs voulus en biais, qu'aucun
redressement ne rattraperait.

### 3. Équité : un départ lancé en biais compte depuis la banderole
Avec la règle 2, on peut passer la ligne vite et en biais, puis se redresser dans la bande. Si le chrono partait à 0 au
redressement, jusqu'à 12 m parcourus vite ne seraient pas comptés. C'est une prime au biais :
- environ 1,7 s mesurées pour Java, en coupant vers `S[13]` à 23,5 km/h ;
- environ 0,7 s à 60 km/h.

Ce n'est pas le cas de S03, où la partie non comptée se fait sous 9 km/h. D'où la règle suivante.
- Au pas où la ligne s'arme, on retient l'instant et la vitesse.
- **Départ lancé** : la vitesse est d'au moins 2,5 m/s au franchissement et ne passe jamais sous 2,5 m/s jusqu'au
  lancement. `chrono.t` vaut alors, au lancement, **le temps écoulé depuis le franchissement**. C'est 0 si le lancement a
  lieu au même pas, ce qui est le cas courant, inchangé.
- **Départ arrêté** : dans tous les autres cas (franchissement lent, arrêt ou chute dans la bande), `chrono.t` vaut 0 au
  lancement, comme dans S03.
- `it[k0] = 0` dans tous les cas, sinon `ghostStart` ne vaudrait plus `k0` et le fantôme serait rejeté.
- **Fantôme enregistré** : ses images doivent rester datées depuis la banderole. Image `k` = position au temps
  `k × GHOST_DT` (0,1 s, `chronos.ts:255`). Après un départ lancé en biais de durée `t0`, les `round(t0 / 0,1)` premières
  images sont donc à remplir. Deux possibilités : les positions retenues pendant l'armement, ou à défaut la position du
  lancement. Le développeur choisit.
- **Fantôme rejoué et temps intermédiaires** : ils lisent `chrono.t`. Partir de `t0` les aligne sur un fantôme
  enregistré depuis la banderole. Il n'y a rien à faire de plus.
- Le toast « Départ · <piste> » et le son partent au lancement. Le HUD affiche alors directement `t0` (au plus 1,8 s
  mesuré), ce qui est exact : le temps compte depuis la banderole.

### 4. Cas limites
- **Téléphone** (844 × 390, tactile) : même règle. Le joystick donne le même cap.
- **Nuit** : rien ne dépend de l'heure.
- **Intérieur** : désarme, comme dans S03. Le temps d'armement retenu est oublié.
- **Poursuite des pisteurs** : la règle s'applique normalement. Une capture est une téléportation, donc elle désarme.
- **Remontée** : désarme. Aucune arrivée de remontée ne franchit de ligne (critère 12 de S02).
- **Saut** : en l'air au franchissement, dans l'axe et à 9 km/h ou plus, le chrono part au pas du franchissement (S03,
  critère 3). En l'air en biais au-delà du seuil, la ligne est armée et le chrono part à la réception, une fois le
  skieur redressé, avec `t0` selon la règle 3.
- **Mode photo** : `dt` = 0, l'état est figé.
- **Sauvegarde existante** : format inchangé. Les fantômes et les records déjà enregistrés restent valides : `k0` et la
  ligne ne changent pas. Rien de nouveau n'est sauvegardé.
- **Chrono en cours** : aucun franchissement n'arme (inchangé).

## Hors périmètre
- Le faux départ suivi d'une remontée au-dessus de la ligne (B33).
- Les allocations dans la détection de ligne (B34). La règle ne doit pas en ajouter : voir la non-régression.
- Les autres pistes : aucune autre ligne n'est longée par un trajet vers une autre piste dans les mesures. Pas de seuil
  propre à une autre piste que Java.
- Tout repère « ligne armée » ou message « redresse-toi pour lancer le chrono ». Si le playtest montre qu'un joueur ne
  comprend pas pourquoi son chrono de Java ne part pas, ce sera une fiche « prise en main ».
- Le seuil d'armement (45°), la bande (12 m), le seuil de 9 km/h, la position et l'axe des lignes, les références.
- Le texte du carnet (`journal.ts:73`), qui reste vrai. Il vouvoie le joueur (« vous quittez ») ; c'est une remarque à
  part pour le directeur.

## Critères d'acceptation
Notations :
- « départ du jeu » : `L.out` / `outYaw` du Télésiège Bécoin ;
- « viser `S[i]` » : `__auto.steerTo(S[i].x, S[i].z, cap, 1)` jusqu'à 8 m du point, puis le suiveur de piste
  (`follower` de `camera-depart.spec.ts`) pendant 8 s, 50 s au plus ;
- angle : celui de la vitesse horizontale avec `u` ;
- les chutes sont relevées par `s.clear()`, comme dans la sonde.

1. **Cas Q5.** Depuis le départ du jeu, viser `S[30]` de la Grande Pente à 20 et 45 km/h plafond :
   - la ligne de Java est franchie entre les poteaux, à 40°-45°, et `chronoArmed()` désigne Java au pas du
     franchissement ;
   - **aucun chrono** ne part pendant tout le trajet ;
   - `chronoArmed()` repasse à `null` en sortie de bande.
2. **Viser une piste ne lance que son propre chrono.** Depuis le départ du jeu, on vise chaque échantillon multiple de 5
   à moins de 450 m du départ. Pistes : Java, Stade de slalom, Mont Saint-Sauveur, Mont Saint-Sauveur II, Grande Pente,
   Gavotte, Pavane, Pavane II, Morbleu, Liaison Aime 2000, Les Coqs. Vitesses plafond : 12, 20, 30 et 45 km/h.
   - **Aucun** chrono d'une autre piste que la piste visée ne part : 0 cas, contre 30 aujourd'hui (Java 28, Stade 2).
   - Le test consigne le nombre de trajets (environ 600) et, pour chaque franchissement non voulu, l'angle minimal
     dans la bande.
   - Pour Java, ce minimum doit être d'au moins 22° (marge ≥ 2° sur le seuil).
3. **Mont Saint-Sauveur puis École.** Depuis le départ, viser `S[50]` à `S[75]` de Mont Saint-Sauveur (pas de 5), à 30 et
   45 km/h, puis suivre la piste 25 s : aucun chrono de l'École Aime 2000. Aujourd'hui : 6 cas sur 12.
4. **Java pris depuis le départ, sur la ligne.** Le critère 14 de S02 (`camera-depart.spec.ts`, viser `S[7]` puis suivre)
   reste vrai sans modification : chrono de Java, `idx` = 9, `0 ≤ s < 0,5` m, `|w| ≤ 10`. On ajoute la mesure de
   l'angle au franchissement, qui doit être ≤ 15°.
5. **Java pris en coupant.** Depuis le départ du jeu, viser `S[10]`, `S[11]`, `S[12]` et `S[13]` de Java, à 20 et
   45 km/h plafond, puis suivre Java :
   - le chrono de Java part dans tous les cas, avec `0 ≤ s ≤ 12` m et `|w| ≤ 10` m ;
   - l'angle est ≤ 20° au lancement ;
   - le test consigne l'angle au franchissement (attendu de 24° à 37° pour une partie des cas) et `s` au lancement.
6. **Équité du départ lancé en biais.** Dans les cas du critère 5 où le lancement a lieu après le pas du franchissement,
   et sans passage sous 2,5 m/s entre les deux :
   - `chrono.t` au pas du lancement est égal au temps écoulé depuis le franchissement, à 1/120 s près ;
   - `it[9]` vaut 0 ;
   - le toast « Départ · Java » est affiché à ce pas.
7. **Départs arrêtés inchangés.** Les critères 1 et 2 de S03 (`ligne-armee.spec.ts`) restent vrais sans modification, en
   particulier `chrono.t = 0` au lancement.
8. **Fantôme d'un départ lancé en biais.** On fait une descente complète de Java en coupant vers `S[12]` à 45 km/h
   (critère 5), puis le pilote jusqu'à l'arrivée.
   - Le fantôme enregistré a `ghostStart === 9`.
   - Son nombre d'images vaut `round(t / 0,1)` à ± 2 près, avec `t` le temps final.
   - Son image d'indice `round(t0 / 0,1)` est à moins de 1,5 m de la position du lancement.
   - À la descente suivante, `ghostFor(Java)` le renvoie.
9. **Les 10 pistes restent chronométrées sur la ligne.** Le critère 11 de S02 (depuis `S[1]`, « avancer » et pilote,
   20 cas) reste vrai sans modification : lancement au pas du franchissement, `s ≤ 0,5` m, `chrono.t` = 0, toast. Le
   test consigne l'angle maximal (22,1° aujourd'hui), qui doit rester ≤ 30° et, pour Java, ≤ 20°.
10. **Pas de départ en travers.** Les critères 10 de S02 (±60°, 20 cas) et 6 et 7 de S03 restent vrais sans
    modification.
11. **Départ du jeu et arrivées de remontée.** Les critères 9, 12 et 15 de S02 restent vrais sur les deux formats :
    4 scénarios de 8 s, pilote vers Pavane, arrivées des remontées.
12. **Seuils dans le code.** La table par piste contient Java à 20°, le défaut est de 30°. Le test le vérifie : un
    skieur armé à 1 m/s dans l'axe tourne ensuite à 25° de `u` à 15 km/h imposés.
    - Pour Java, aucun chrono ne part en 2 s dans la bande.
    - Pour le Stade de slalom, le chrono part au premier pas.

## Non-régression
- **Tests à garder verts sans modification de leurs assertions** : `camera-depart.spec.ts` (5 tests),
  `ligne-armee.spec.ts` (3 tests), `slalom.spec.ts` (parité avec `game.html` ; angle mesuré de 8,3° au franchissement),
  `hud.spec.ts` (le chrono du slalom part, 2,7°), `robot.spec.ts`, `save.spec.ts`, `zone-lente.spec.ts`,
  `boot.spec.ts`, `mobile.spec.ts`, `telephone.spec.ts`.
- **Sauvegarde** : format inchangé, aucune migration. Les fantômes et records existants restent rejoués (même `k0`,
  même ligne).
- **HUD** : aucun identifiant ajouté ni retiré. `#chrono` peut afficher une valeur non nulle au lancement (règle 3).
- **Performances** : la règle ajoute une comparaison par pas et deux nombres retenus à l'armement. Aucune allocation par
  pas de plus que celles déjà relevées par B34. Les appels de dessin ne changent pas.
- **Parité du robot** : les temps de référence (`CHRONO_REF`) ne bougent pas. Le pilote part dans l'axe, donc sur la
  ligne, à t = 0.
- **Sonde** : `tests/_gd_S04.spec.ts` a été supprimée. Les critères 1, 2, 3, 5, 6, 8 et 12 sont à écrire dans un test
  durable, par exemple `tests/ligne-intention.spec.ts`. Le balayage du critère 2 a pris environ 50 s dans la sonde.

## Décisions du directeur (07/12/2026)
1. Seuil de lancement 30° (20° pour Java, table par piste) : **accepté**. Les marges de Java sont étroites
   (3,1° côté parasites, 0,6 m côté redressement) : la réalisation consigne les angles mesurés, et le prochain
   playtest vérifiera qu'aucun départ voulu sur Java n'est perdu.
2. Temps compté depuis la banderole quand le passage s'est fait sans descendre sous 9 km/h : **accepté** (équité ;
   départ arrêté inchangé, fantôme comblé).
3. Chrono caché puis confirmé : **écarté**, comme proposé.
4. Vouvoiement de `journal.ts:73` : ajouté à B25, hors fiche.

## Réalisation

### Fichiers modifiés
- `web/src/game/progression.ts` : table `CHRONO_CAP = { 'Java': 20 }` (degrés) et `chronoCap(p)` (30 par défaut), à
  côté de `CHRONO_K0` et `CHRONO_U`.
- `web/src/game/chronos.ts` :
  - `startLine(p)` rend en plus `cl`, le cosinus du cap de lancement de la piste (les champs existants sont inchangés ;
    la comparaison de `camera-depart.spec.ts` porte sur `x`, `z`, `ux`, `uz`, `hw`) ;
  - armement inchangé (45°, `inAxis`) ; lancement : état `ski` ou `air`, `P.vel.length() ≥ 2,5` et cosinus de l'angle
    avec `u` ≥ `cl` (règle 2) ;
  - règle 3 : `ARMED` retient `t` (temps depuis le franchissement), `fly` (≥ 2,5 m/s, à ski ou en l'air, au
    franchissement puis à chaque pas) et `recT`. Au lancement, `chrono.t = ARMED.t` si `fly`, sinon 0 ;
    `it[k0] = 0` dans tous les cas (`chronoBegin` inchangé) ; toast et son au lancement, comme avant.
- `web/tests/ligne-intention.spec.ts` (nouveau, 3 tests).

### Choix techniques
- **Fantôme comblé avec les positions réelles.** Pendant l'armement d'un départ lancé, les images sont enregistrées
  avec la même règle que `chronoTrack` (accumulateur `recT`, une image chaque fois qu'il passe 0,1 s), dans un tableau
  de module réutilisé (`ARM_REC`, vidé à chaque armement). Au lancement, elles sont recopiées dans `chrono.rec` et
  `chrono.recT` reprend l'accumulateur. Le fantôme obtenu est donc **exactement** celui qu'aurait enregistré un chrono
  parti au pas du franchissement : mêmes images, même cadence, même format (x, y, z, cap arrondis). Il est rejoué
  comme tout autre fantôme (vérifié : `ghostFor(Java)` le renvoie et la descente suivante le rejoue).
- Convention existante des images, conservée : `chronoTrack` pousse la première image après 0,1 s de chrono, donc
  l'image `j` est la position à environ `(j + 1) × 0,1` s. La fiche suppose `k × 0,1` s. Je n'ai pas changé cette
  convention (hors périmètre, elle touche tous les fantômes existants et celui du moniteur). Le critère 8 passe quand
  même : l'image `round(t0 / 0,1)` est à 0,97 m de la position du lancement (l'image précédente à 0,32 m).
- Pas de nouvel objet par pas : `ARMED` est créé à l'armement, comme avant, avec trois champs de plus ; les images de
  l'armement vont dans un tableau réutilisé (une écriture toutes les 0,1 s, seulement pendant un armement lancé).
- Départ arrêté : dès qu'un pas armé est sous 2,5 m/s ou hors des états `ski` / `air` (chute), `fly` passe à faux,
  le temps et les images ne sont plus tenus, et le chrono part à 0 sans image comblée (S03 inchangé).
- Intérieur, téléportation, remontée, motoneige : désarment comme avant ; `ARMED` est oublié avec son temps.
- Aucun tirage aléatoire, rien de sauvegardé de plus, aucun identifiant du HUD touché.

### Tests et résultats
Ordre : test écrit, lancé sur le build de la base 5f31f57 (échec attendu), puis sur le build modifié.

| Fichier | Avant (base) | Après |
|---|---|---|
| `tests/ligne-intention.spec.ts` (critères 1 à 6, 8, 9, 12) | `3 failed` (critère 1 : Java lancé à 43,7° ; critère 5 : lancé à 25,5° ; critère 8 : aucun départ lancé en biais) | `3 passed (1.3m)` |
| `tests/ligne-armee.spec.ts` (critères 7, 10 de S03 ; inchangé) | — | `3 passed (50.9s)` |
| `tests/camera-depart.spec.ts` (critères 4, 9, 10, 11 ; inchangé) | — | `5 passed (7.5m)` |
| `tests/slalom.spec.ts` + `tests/hud.spec.ts` (inchangés) | — | `5 passed (3.8m)` |
| `tests/robot.spec.ts` + `tests/save.spec.ts` + `tests/boot.spec.ts` (inchangés) | — | `9 passed (2.5m)` |

`npm run typecheck` : sans erreur. Aucun test existant n'a été modifié.

### Mesures consignées par le test
- **Critère 1 (Q5)** : ligne de Java franchie à 43,7° (20 km/h plafond, 12,1 km/h) et 43,9° (45 km/h, 23,4 km/h),
  w = 0,76 et 0,72 m ; `chronoArmed()` = Java au pas du franchissement ; sortie par le côté, `chronoArmed()` = null ;
  aucun chrono.
- **Critère 2** : 612 trajets (28 s). Chronos d'une autre piste : **0** (30 avant). Franchissements non voulus : Java 29
  (dont un à 7,2 km/h jamais à 9 km/h dans la bande), angle minimal dans la bande à ≥ 9 km/h **23,1°** (Grande Pente
  `S[60]`, 12 km/h) ; Stade 2, minimum 42,3°.
- **Critère 3** : ligne de l'École franchie dans 6 cas sur 12 (39,6° à 42,3°, 61 km/h), aucun chrono de l'École.
- **Critère 4** : `S[7]` à 65 km/h, Java franchie à **10,2°**, lancée au pas du franchissement, s = 0,002 m, w = −1,88 m.
- **Critères 5 et 6** (angle au franchissement → lancement) :

  | Cible, plafond | Franchissement | Lancement : angle, s, w | `t0` (pas) |
  |---|---|---|---|
  | `S[10]`, 20 | 10,2° | 10,2°, 0,03 m, −4,26 m | 0 (même pas) |
  | `S[10]`, 45 | 25,5° | 19,8°, 0,85 m, −3,09 m | 0,133 s (16) |
  | `S[11]`, 20 | 32,9° | 19,8°, 2,59 m, −4,19 m | 0,842 s (101) |
  | `S[11]`, 45 | 34,2° | 19,6°, 4,56 m, −3,30 m | 0,808 s (97) |
  | `S[12]`, 20 | 29,3° | 19,9°, 6,46 m, −3,90 m | 2,025 s (243) |
  | `S[12]`, 45 | 30,5° | 19,9°, 7,35 m, −2,96 m | 1,267 s (152) |
  | `S[13]`, 20 | 26,9° | 19,8°, 10,29 m, −3,62 m | 3,000 s (360) |
  | `S[13]`, 45 | 26,3° | 19,7°, 11,54 m, −3,32 m | 1,900 s (228) |

  Dans les 7 cas lancés après le franchissement, aucun passage sous 9 km/h ; `chrono.t` = pas × 1/120 exactement,
  `it[9]` = 0, toast « Départ · Java » au pas du lancement.
- **Critère 8** : descente complète en coupant vers `S[12]` à 45 km/h : `t0` = 1,267 s, 13 images comblées (toutes
  dans la bande, de s = 0,6 à 7,7 m), temps final 50,28 s, **502 images** (round(t / 0,1) = 503), `ghostStart` = 9,
  image 13 à 0,97 m du lancement, `ghostFor(Java)` le renvoie, rejoué à la descente suivante. Le même trajet sur la
  base (lancé à 30,5° au franchissement) donnait aussi **50,28 s** : le départ en biais ne rapporte plus rien.
- **Critère 9** : angle maximal 21,3° (Émile Allais, pilote ; 20,8° Crête-Côte « avancer ») ; Java 13,5° ; les 20
  départs partent au pas du franchissement, `t0` = 0, toast.
- **Critère 12** : `acos(startLine(p).cl)` = 20° pour Java, 30° pour les 9 autres. Armé à 1 m/s puis 25° à 15 km/h :
  Java, aucun chrono en 2 s (241 pas, dans la bande, deux côtés) ; Stade, chrono au premier pas, `t0` = 0.

### Angles mesurés pour Java et marges (décision 1 du directeur)
| Cas | Mesure | Seuil | Marge |
|---|---|---|---|
| Parasites vers la Grande Pente : angle minimal dans la bande (≥ 9 km/h) | 23,1° | 20° | **3,1°** |
| Voulu, sur la ligne, depuis `S[1]` (« avancer » et pilote) | 13,5° | 20° | 6,5° |
| Voulu, sur la ligne, depuis le départ en visant `S[7]` | 10,2° | 20° | 9,8° |
| Voulu, en coupant (`S[10]` à `S[13]`) : distance au lancement | jusqu'à 11,54 m (`S[13]`, 45 km/h) | 12 m (bande) | **0,46 m** |
| Autres pistes, voulu (critère 9) | 21,3° | 30° | 8,7° |
| Autres lignes, parasites (Stade, École) | 42,3° et 39,6° | 30° | 9,6° |

### Écarts et limites
- **Marge de redressement de Java : 0,46 m**, un peu moins que les 0,6 m annoncés (11,54 m mesurés pour `S[13]` à 45
  km/h, contre 11,4 m dans la sonde). Un joueur qui coupe encore plus serré que `S[13]` sortirait de la bande avant
  d'être sous 20° : la ligne est désarmée et aucun chrono ne part. À vérifier au playtest, comme prévu par le
  directeur.
- **`t0` jusqu'à 3,0 s** (`S[13]` à 20 km/h plafond, 12 à 19 km/h), au-delà des 1,8 s annoncés : le HUD affiche alors
  3,0 s au « Départ ». C'est exact (temps depuis la banderole), mais plus visible que prévu.
- Convention des images du fantôme : voir « Choix techniques » (image `j` ≈ `(j + 1) × 0,1` s, inchangée).
- Critère 4 : l'angle (≤ 15°) est mesuré dans `ligne-intention.spec.ts` (même scénario que le critère 14 de S02, sur
  ordinateur) ; `camera-depart.spec.ts` n'est pas modifié et passe sur les deux formats.
- Critères 7, 10 et 11 : couverts par `ligne-armee.spec.ts` et `camera-depart.spec.ts`, inchangés et verts.
- Non lancés ici (suite complète de la QA) : `zone-lente`, `mobile`, `telephone`, `perf` ; `views` non lancé (consigne).
- La sonde du game designer n'a pas été copiée dans `tests/` ; aucune sonde `tests/_*.spec.ts` ne reste.
