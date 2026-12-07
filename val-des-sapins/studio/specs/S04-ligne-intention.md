# S04-ligne-intention : le chrono ne part que si le skieur prend la piste

- **Backlog** : B32 · **Pilier** : P1 (la glisse d'abord), P3 (toujours une raison de rejouer), P4 (compris sans manuel) · **Taille** : M
- **Statut** : validé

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
_(rempli par le développeur : fichiers modifiés, choix, tests ajoutés et résultats, limites.)_
