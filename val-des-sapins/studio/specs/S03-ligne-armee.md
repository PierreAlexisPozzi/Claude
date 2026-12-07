# S03-ligne-armee : la ligne DÉPART reste armée après le franchissement

- **Backlog** : B30 · **Pilier** : P3 (toujours une raison de rejouer), P4 (compris sans manuel) · **Taille** : M
- **Statut** : validé

## Problème joueur
Le joueur qui s'arrête devant la banderole DÉPART puis repart, qui la passe en sautant, ou qui la passe juste après
une autre arrivée, n'est **jamais chronométré**, sans aucun message. Pour retenter, il doit remonter en amont de la
ligne. La preuve est dans la revue S02, constat 1 (`studio/revues/S02-camera-depart.md`) : arrêté à moins d'environ
1 m de la ligne, on la franchit à 2 à 2,4 m/s, sous le seuil de 2,5 m/s. Aucun test ne joue ce cas. Le propriétaire
demande que le chrono parte « quand il arrive sur la piste choisie », après avoir eu le temps de s'y diriger (fiche
S02, décision 5).

## État actuel
Code du commit 55d3a21, `web/src/game/chronos.ts` :
- `chronoStep`, lignes 40-48. Pour chaque piste chronométrée, on calcule `s`, la distance signée le long de l'axe `u`
  (négative en amont), et `w`, l'écart latéral. Le franchissement (`crossed`) est retenu si les quatre conditions
  suivantes sont réunies au même pas :
  - `s` passe de < 0 à ≥ 0 ;
  - `s − s0 ≤ 3` m (filtre des téléportations, mesuré sur l'axe seulement) ;
  - `|w| ≤ hw` = `min(14, p.w − 4)/2 + 3` m (ligne 28 ; 10 m pour Java) ;
  - la vitesse horizontale fait au plus 45° avec `u`.
- Ligne 50 : le chrono ne part que si, **au même pas**, `P.state === 'ski'`, `P.vel.length() ≥ 2,5` m/s (9 km/h) et
  `chronoCool ≤ 0`. Sinon, le franchissement est perdu : au pas suivant, `s0 ≥ 0`.
- `chronoCool` (ligne 36) vaut 6 s après une arrivée (`chronoFinish`, ligne 71) et 2 s après une annulation pour
  « Sortie de piste » (`chronoAbort`, ligne 68). Il n'a pas d'autre usage (`grep chronoCool`).
- Au départ, `chronoBegin` (lignes 104-112) fixe `chrono.idx = k0` et `it[k0] = 0`. `ghostFor` et `chronoEnd` ne
  gardent un fantôme que si `ghostStart(g) === k0` (lignes 87-92 et 150). Les temps intermédiaires partent de `k0`
  (lignes 129-136).
- Annulations : remontée et motoneige dans `chronoStep` (ligne 58) ; événements `ride`, `teleport` et `sled` dans
  `progression.ts:157-159` ; sortie de piste de plus de 6 s (ligne 64).
- États du joueur : `ski`, `air`, `rail`, `crash`, `lift`, `sled` (`player.ts:312, 412, 427, 516, 547`).
  `standUp` (`player.ts:445-446`) remet la vitesse à 0 après une chute.
- Téléportations, toutes à vitesse nulle : `teleport` (`boot.ts:116`), capture par les pisteurs
  (`patrol.ts:370`), `teleportLiftTop` (`player.ts:602`), `exitInterior` (`interiors.ts:161`, seuil de la porte).

**Chiffres de l'accélération au départ** (`player.ts:187-202`, neige damée `mu` = 0,038 d'après `pistes.ts:211`,
frottement 0,37 m/s², traînée négligeable sous 3 m/s) :

| Pente | Sans commande : distance pour passer de 0 à 2,5 m/s | Avec « avancer » (poussée de 2,4 m/s² sous 6,5 m/s) |
|---|---|---|
| 20 % (rouge) | 2,0 m | 0,8 m |
| 10 % | 5,2 m | 1,0 m |
| 7 % | 10,0 m | 1,1 m |
| 0 % | ne part pas | 1,5 m |

Je n'ai pas mesuré la pente au droit des 10 lignes : c'est une mesure demandée (critère 12).

## Comportement attendu

### 1. Armer la ligne au franchissement
Une ligne est **armée** au pas où le joueur la franchit avec la géométrie actuelle :
- `s` passe de < 0 à ≥ 0 ;
- `|w| ≤ hw` ;
- la vitesse horizontale est non nulle et fait au plus 45° avec `u`.

Les conditions supplémentaires sont les suivantes :
- **Vitesse** : aucun minimum pour armer. Un départ à 1 m/s arme.
- **États** : tous sauf `lift` et `sled`. En particulier, un franchissement en l'air (`air`), en grind (`rail`) ou
  pendant une chute (`crash`) arme.
- **Téléportation** : un déplacement de plus de 3 m **dans le plan** d'un pas à l'autre n'est pas un franchissement.
  Un pas dure 1/120 s, soit 0,35 m à 42 m/s, la vitesse plafond (`player.ts:211`). Cela remplace le test `s − s0 > 3`
  et clôt la partie « filtre sur l'axe » de B31, puisque la même mesure sert au désarmement (règle 3).
- **Chrono en cours** : un franchissement n'arme rien.
- **Une seule ligne armée à la fois** : un nouveau franchissement remplace l'armement précédent.

### 2. Lancer le chrono tant que la ligne est armée
À chaque pas, tant qu'une ligne est armée, le chrono de sa piste part dès que les trois conditions suivantes sont
vraies :
- état `ski` ou `air` ;
- `P.vel.length() ≥ 2,5` m/s (9 km/h, seuil inchangé) ;
- vitesse horizontale à 45° au plus de `u`. Cela empêche un départ en travers vers une autre piste, à l'intérieur de
  la bande.

Le cas courant ne change pas. Un skieur qui franchit la ligne à 9 km/h ou plus, dans l'axe, arme et lance au même pas :
le chrono part sur la ligne, comme aujourd'hui (critère 11 de S02).

**Le délai entre deux chronos (`chronoCool`) ne bloque plus un départ à la ligne.** Justification :
- il servait à éviter un redéclenchement dans l'ancien disque de 16 m ;
- avec une ligne orientée, refranchir la même ligne impose de remonter en amont ;
- passer sous la banderole d'une autre piste dans son sens est un départ voulu, au sens de la décision 5 du
  propriétaire (S02) ;
- garder ce délai avec une bande de 12 m ne réglerait presque rien : à 10 m/s, la bande est traversée en 1,2 s, pour
  un délai de 6 s.

Le développeur peut supprimer `chronoCool` ou le laisser inutilisé ; ce n'est pas une donnée sauvegardée.

### 3. Désarmer
La ligne armée est désarmée au premier pas où l'une de ces conditions est vraie :

| Condition | Chiffre |
|---|---|
| Remontée en amont | `s < 0`. Un nouveau franchissement réarme normalement |
| Sortie en aval de la bande | `s > 12` m |
| Sortie sur le côté | `|w| > hw` (même demi-largeur que pour armer) |
| Téléportation | déplacement de plus de 3 m dans le plan d'un pas à l'autre : plan, « Haut », « Bas », touche R, capture par les pisteurs, arrivée de remontée |
| Remontée ou motoneige | état `lift` ou `sled` |
| Entrée dans un bâtiment | ouverture d'un intérieur. Pendant l'intérieur, la simulation est figée et rien n'est évalué |
| Chrono lancé | sur n'importe quelle piste |

Il n'y a **pas de limite de temps**. Le joueur peut s'arrêter dans la bande, regarder, puis partir : c'est la demande du
propriétaire. Une chute dans la bande ne désarme pas. Après `standUp`, le joueur repart de l'arrêt et le chrono part à
9 km/h.

**Pourquoi une bande de 12 m.** Sans commande, il faut 10 m pour atteindre 9 km/h sur une pente de 7 %, et 5 m sur
10 % (tableau ci-dessus). Avec « avancer », il faut moins de 1,5 m partout. 12 m couvrent donc un départ « en se
laissant glisser » jusqu'à environ 6,5 % de pente. La bande reste courte devant une descente (Java, ligne à l'arrivée :
plusieurs centaines de mètres). Dans la bande, le joueur roule sous 9 km/h : ce qu'il n'est pas chronométré ne peut
pas lui faire gagner de temps sur un départ lancé (voir règle 4).

### 4. Temps affiché : il part de 0 à l'instant du lancement
- `chrono.t = 0` au pas du lancement, `chrono.idx = k0` et `it[k0] = 0`, comme aujourd'hui. **Garder `it[k0] = 0`
  même si le lancement a lieu quelques mètres après `S[k0]`** : sinon, `ghostStart` ne vaudrait plus `k0`, et le
  fantôme enregistré serait rejeté par `ghostFor` et `chronoEnd`.
- Le toast « Départ · <piste> » et le son partent au lancement, comme aujourd'hui.
- **Choix écartés** :
  - **dater le départ à l'instant du franchissement** : le joueur qui s'arrête 30 s dans la bande verrait ces 30 s
    comptées, ce qui contredit la demande ;
  - **ajouter un temps fictif `s / v`** pour la partie de la bande déjà parcourue : c'est plus juste à l'arrondi
    près, mais cela décale le fantôme (son image 0 est prise au lancement) et l'affichage ne commencerait plus à 0.
    La complexité est disproportionnée pour un gain de quelques dixièmes, sur des départs lents.
- **Équité (médailles, fantômes, B26)** :
  - **départ lancé** (≥ 9 km/h sur la ligne) : rien ne change, le chrono part sur la ligne ;
  - **départ arrêté** : les mètres parcourus sous 9 km/h ne sont pas comptés. On ne peut pas en tirer avantage, car un
    skieur arrêté arrive à 9 km/h plus tard et plus lentement qu'un skieur lancé. Les références (`CHRONO_REF`) ont
    été mesurées par le pilote, qui part arrêté à `S[3]` (`tests/helpers.ts`, `runPiste`) ;
  - **B26 n'est pas aggravé** pour les départs lancés. Le critère 13 mesure l'écart sur Java.
- **Temps intermédiaires et fantôme** : ils comparent des temps comptés depuis le lancement, des deux côtés.
  - Après un départ lancé, rien ne change.
  - Après un départ arrêté, le fantôme part jusqu'à 12 m derrière le joueur à `t = 0`, et l'écart affiché (`chD`,
    « Inter n ») est favorable au joueur pour la même raison. C'est accepté : l'écart est borné par la bande.
- **Fantôme enregistré depuis un départ arrêté** : il est valide (`it[k0] = 0`) et rejoué normalement.

### 5. Cas limites
- **Téléphone** (844 × 390, tactile) : même règle. « Avancer » au joystick donne la même poussée.
- **Nuit** : la règle ne dépend pas de l'heure.
- **Intérieur** : désarme. La sortie (`exitInterior`) remet la vitesse à 0. Elle ne peut pas armer, sauf si le seuil
  de la porte est juste en amont d'une ligne et que le joueur la franchit ensuite : c'est alors un vrai franchissement.
- **Poursuite des pisteurs** : armer et lancer marchent normalement. Une capture est une téléportation : elle désarme.
- **Remontée** : désarme. L'arrivée à 3 m/s dans `outYaw` ne franchit aucune ligne (critère 12 de S02, inchangé).
- **Mode photo** : `dt` = 0, l'état armé est figé.
- **Saut** : franchir la ligne en l'air à 9 km/h ou plus, dans l'axe, lance le chrono au pas du franchissement, en
  l'air. Plus lent, la ligne est armée et le chrono part après la réception, dans la bande.
- **Sauvegarde** : l'état armé n'est pas sauvegardé, le format ne change pas. Après un rechargement, rien n'est armé :
  la première valeur de `s` est nulle, comme aujourd'hui.
- **Chrono en cours sur une autre piste** : une ligne franchie n'arme rien (règle 1).

### 6. Pour les tests
Ajouter un accesseur de test qui donne la ligne armée, par exemple `__ski.chronoArmed()` → `{ piste, s, w }` ou
`null`. Il ne touche pas au contrat d'identifiants du HUD.

## Hors périmètre
- Tout message ou repère « prêt » pendant que la ligne est armée. Si un playtest montre qu'il manque, ce sera une
  fiche « prise en main ».
- Le recalibrage des références et du fantôme de Bastien (B26).
- Les autres points de B31 : banderoles des 9 autres pistes, bords de Java, portes en aval, marges des tests.
  **Exception** : le filtre des téléportations, désormais mesuré dans le plan (règle 1).
- La largeur de franchissement (constat 4 de la revue S02), le seuil de 9 km/h et l'angle de 45° : inchangés.
- Le texte du carnet, qui reste juste (« Le chrono démarre en passant la banderole DÉPART… »).

## Critères d'acceptation
Notations :
- `g = startLine(p)` ;
- « en axe » : cap et vitesse dans la direction `u` ;
- vitesse « imposée » : réécrite à chaque pas par `setVel`, comme dans `camera-depart.spec.ts`.

Les critères 1 à 9 se jouent sur les **10 pistes** de `chronoPistes()`, sauf mention contraire. Avant chaque cas, le
chrono en cours est annulé.

1. **Arrêt puis départ juste avant la ligne.** Le skieur est posé à `s` = −0,3 m, `w` = 0, en axe, vitesse nulle.
   « Avancer » est maintenu.
   - Le franchissement se fait à moins de 9 km/h. Le test le consigne et l'exige, pour prouver que le cas est joué.
   - Le chrono de la piste part en moins de 6 s, avec `0 ≤ s ≤ 12` m et `|w| ≤ hw` au lancement.
   - Au pas du lancement, `chrono.t` vaut 0 et le toast « Départ · <piste> » est affiché.
   - Aujourd'hui, aucun chrono ne part.
2. **Arrêt juste après la ligne.** Le skieur est posé à `s` = −0,5 m et franchit la ligne en axe à 1 m/s imposé. Il
   est ensuite immobilisé 3 s entre `s` = 0,5 et 2 m (vitesse remise à 0 à chaque pas), puis il maintient « avancer ».
   - Pendant l'arrêt, `chronoArmed()` désigne la piste et aucun chrono ne part.
   - Après la reprise, le chrono part dans les mêmes conditions qu'au critère 1.
3. **Ligne franchie en l'air.** Sur Java, le Stade de slalom et Snowpark : le skieur est en l'air (`state === 'air'`)
   au pas où `s` passe de < 0 à ≥ 0, à 9 km/h ou plus, en axe.
   - L'envol se fait par un vrai saut, touche de saut, avec élan imposé en amont. Le test ajuste la distance d'élan
     et vérifie l'état au franchissement.
   - Le chrono part à ce pas, avec `s ≤ 0,5` m et `chrono.t` = 0.
4. **Franchissement pendant le délai.** Sur Java et le Stade de slalom, deux situations :
   - moins de 1 s après la fin d'un chrono terminé (`chronoFinish`) ;
   - moins de 0,5 s après une annulation « Sortie de piste ».

   Dans les deux cas, le skieur franchit la ligne en axe à 8 m/s imposés, depuis `s` = −5 m. Le chrono part au pas du
   franchissement, avec `s ≤ 0,5` m. Aujourd'hui, aucun chrono ne part.
5. **Désarmement.** Le skieur arme la ligne en la franchissant à 1 m/s imposé, puis joue l'un des cas suivants.
   Dans chaque cas, `chronoArmed()` vaut `null` au plus tard au pas qui suit l'événement. Ensuite, 3 s à 15 km/h
   imposés en axe ne lancent **aucun** chrono, sauf en (c).
   - (a) **Côté** : il glisse latéralement à 2 m/s jusqu'à `|w| > hw + 0,5` m.
   - (b) **Aval** : il glisse en axe à 2 m/s jusqu'à `s > 12,5` m.
   - (c) **Amont** : il revient à `s` = −3 m (`s < 0` désarme). Puis il refranchit la ligne à 15 km/h : le chrono part
     sur la ligne (`s ≤ 0,5` m). La ligne a été réarmée normalement.
   - (d) **Téléportation** : `teleport` vers `s` = +5 m, `w` = +5 m, donc dans la bande avec un saut de plus de 3 m.
   - (e) **Bâtiment** : `enterDoor` sur une porte quelconque, puis `exitInterior`.
   - (f) **Remontée** : passage à l'état `lift`, par embarquement réel si l'accesseur le permet, sinon forcé pendant
     un pas.
6. **En travers, la ligne n'est pas armée.** Cas du critère 10 de S02 : le skieur part à `s` = −5 m, cap à ±60° de
   `u`, à 15 km/h imposés, et franchit la ligne entre les poteaux.
   - Il n'y a pas d'armement : `chronoArmed()` reste `null`.
   - 0,5 s après le franchissement, le cap est remis en axe à 15 km/h pendant 3 s, en restant dans la bande : aucun
     chrono ne part.
   - Il y a 20 cas sur 20 (10 pistes × 2 côtés).
7. **Pas de départ en travers depuis la bande.** Le skieur arme à 1 m/s en axe, s'arrête à `s` = 1 m, puis part à
   70° de `u` à 15 km/h imposés jusqu'à sortir sur le côté : aucun chrono ne part.
8. **Départs lancés inchangés.** Le critère 11 de S02 (`camera-depart.spec.ts`, départs depuis `S[1]`, en avançant
   et avec le pilote) reste vrai : lancement au pas du franchissement, `s ≤ 0,5` m, `chrono.t` = 0, toast.
9. **Aucun départ depuis une autre piste ni au point de départ.** Les critères 9, 12 et 15 de S02 restent vrais sur
   les deux formats, sans modification des scénarios :
   - 4 scénarios de 8 s au départ ;
   - pilote vers Pavane ;
   - arrivées des 10 remontées.
10. **Fantôme d'un départ arrêté.** Le skieur réalise une descente complète de Java depuis un départ arrêté
    (critère 1).
    - Le fantôme enregistré a `ghostStart === 9`.
    - À la descente suivante, `ghostFor(Java)` le renvoie.
11. **Sauvegarde.** Le contenu de `valdessapins.ghosts` et des records (`RIDER.runs`) garde le même format. Le
    critère 17 de S02 reste vrai.
12. **Mesure consignée (pas de seuil)** : pour chacune des 10 lignes :
    - la pente au droit de la ligne, en % ;
    - la distance de lancement depuis l'arrêt à `s` = −0,3 m, sans commande et avec « avancer » ;
    - la distance, dans le plan, entre chaque arrivée (`S[n−4]`) et la ligne DÉPART la plus proche d'une autre piste.

    Si une arrivée est à moins de 30 m d'une ligne de départ, le directeur en est informé : c'est un enchaînement de
    chronos possible depuis que le délai ne bloque plus (règle 2).
13. **Mesure consignée (B26)** : temps du pilote sur Java dans deux cas :
    - départ arrêté à `s` = −0,3 m, avec « avancer » ;
    - départ depuis `S[1]` (lancé).

    On consigne l'écart, sans seuil. Il sert à B26.

## Non-régression
- `tests/camera-depart.spec.ts` : les 5 tests restent verts sans assouplissement. Les critères 6, 8 et 9 ci-dessus en
  dépendent.
- `tests/boot.spec.ts` (parité et exception S02), `tests/slalom.spec.ts` : la référence `slalom.json` est
  inchangée. Le scénario `straight` doit toujours démarrer et manquer 38 portes.
- `tests/robot.spec.ts` : parité inchangée, soit 113 pistes sur 115 et 17 chutes. Le chrono n'agit pas sur la
  physique, mais vérifie que le pilote, posé à `S[3]` par `teleport`, n'arme rien de façon inattendue.
- `tests/save.spec.ts` : aucun changement de format ni de migration.
- `tests/hud.spec.ts` : l'état « chrono » part de `S[2]` à vitesse imposée, donc par un départ lancé. Contrat
  d'identifiants du HUD inchangé : aucun élément ajouté.
- `tests/sorties.spec.ts`, `tests/interieurs.spec.ts`, `tests/patrol.spec.ts` : verts. Ces tests couvrent les
  téléportations, les intérieurs et la capture.
- Appels de dessin : aucun objet ajouté. Les plafonds sont inchangés : marge de 58 appels au départ sur téléphone
  (S02).
- `npm run typecheck` vert.

## Questions ouvertes (pour le directeur, à soumettre au propriétaire si besoin)
1. **Délai entre deux chronos supprimé pour les départs à la ligne** (règle 2). On peut donc enchaîner deux chronos
   si une arrivée débouche sur une ligne DÉPART ; le critère 12 dira si c'est le cas.
   - Alternative : garder le délai, la ligne restant armée jusqu'à sa fin. Mais un passage à vitesse normale pendant
     le délai resterait non chronométré.
2. **Temps compté depuis le lancement**, pas depuis la ligne (règle 4). Un départ arrêté ne compte pas ses premiers
   mètres sous 9 km/h, soit au plus 12 m.
3. **Départ en l'air accepté** (règles 2 et 5), alors que le chrono ne partait jusqu'ici qu'en état `ski`.

## Décisions du directeur (07/12/2026)
1. Délai entre deux chronos supprimé pour les départs à la ligne : **accepté**. Le délai servait à éviter les relances
   en boucle d'un départ en tout point ; avec une ligne orientée, ce risque n'existe plus. Si le critère 12 montre une
   arrivée qui débouche à moins de 12 m d'une ligne DÉPART, le signaler dans la réalisation sans changer la règle.
2. Temps compté depuis le lancement : **accepté** (aucun avantage possible sur un départ lancé).
3. Départ en l'air : **accepté**.
4. Pas de message « prêt » quand la ligne est armée : accepté pour cette fiche ; à revoir au prochain playtest.
5. Filtre de téléportation mesuré dans le plan (partie de B31) : accepté dans le périmètre.

## Réalisation
_(rempli par le développeur : fichiers modifiés, choix, tests ajoutés et résultats, limites.)_
