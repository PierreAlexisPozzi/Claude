OK avec remarques

# Revue S03-ligne-armee : la ligne DÉPART reste armée après le franchissement

- **Fiche** : `studio/specs/S03-ligne-armee.md` (décisions du directeur du 07/12/2026 comprises)
- **Diff relu** : non commité sur la base b943718. Fichiers : `web/src/game/chronos.ts`, `web/src/game/interiors.ts`,
  `web/src/game/boot.ts`, `web/tests/ligne-armee.spec.ts` (nouveau), section « Réalisation » de la fiche.
- **`npm run typecheck`** : vert. La suite Playwright n'a pas été lancée : c'est le rôle de la QA.

## Synthèse
Le code suit la fiche, règle par règle :
- **Armement** : franchissement de < 0 à ≥ 0, `|w| ≤ hw`, vitesse dans l'axe à 45° au plus, aucun minimum de vitesse,
  tous les états sauf `lift` et `sled`, ni chrono en cours ni téléportation.
- **Une seule ligne armée** : une seule variable `ARMED`, remplacée à chaque nouveau franchissement.
- **Désarmement** : téléportation de plus de 3 m dans le plan, `lift` ou `sled`, `s < 0`, `s > 12`, `|w| > hw`, entrée
  dans un bâtiment, lancement.
- **Lancement** : états `ski` ou `air`, vitesse d'au moins 2,5 m/s, dans l'axe ; `it[k0] = 0` est inchangé.

Je n'ai trouvé aucun constat bloquant ni important. Les remarques portent sur le coût par pas et sur l'hygiène des
tests.

## Vérifications faites (sans constat)

### Ordre d'un pas (`chronos.ts:47-76`)
1. Le saut est mesuré contre `LAST`, puis `LAST` est mis à jour.
2. La ligne armée est désarmée si une condition est remplie.
3. Les franchissements sont cherchés : `LINE_S` est mis à jour pour toutes les lignes, même si l'on saute la suite.
4. Le lancement est tenté.

Le cas courant (franchissement à 9 km/h ou plus dans l'axe) arme puis lance au même pas : le comportement de S02 est
conservé. Quand un chrono tourne, `ARMED` est forcément `null` : l'armement exige `!chrono` et le lancement remet
`ARMED` à `null`. La règle « chrono lancé : désarme » est donc tenue.

### Téléportations
| Téléportation | Effet sur la ligne armée |
|---|---|
| Plan, « Haut » et « Bas » | La simulation est en pause pendant le plan. Le premier `stepSim` qui suit mesure le saut et désarme. |
| Touche R (`respawnNearestLift`) | Elle s'exécute dans `stepSimCore`, avant `riderStep` et donc avant `chronoStep` : désarmement au même pas. |
| Capture par les pisteurs | `patrolStep` est appelé après `chronoStep` (`progression.ts:142`) : désarmement au pas suivant, ce qui reste dans la tolérance du critère 5 (« au plus tard au pas qui suit »). |

### Bâtiment
- `enterDoor` est la seule entrée en intérieur : `INSIDE.open = true` n'est écrit qu'à `interiors.ts:140`. L'appel à
  `chronoDisarm()` y suffit.
- Pendant l'intérieur, `stepSim` n'est pas appelé (`loop.ts:44-49`). À la sortie, `exitInterior` met la vitesse à 0 :
  `inAxis` est faux, donc la sortie ne peut pas armer.

### Ordre d'initialisation des modules
- Le cycle existait déjà : `chronos → hud → interiors → player → progression → chronos`. La nouvelle arête directe
  `interiors → chronos` ne change pas l'ordre d'évaluation.
- `chronoDisarm` n'est appelée qu'à l'exécution. `ARMED`, `LAST`, `ARM_BAND` et `TELE_JUMP` sont des déclarations de
  module sans dépendance, comme `LINE_S` avant elles.
- Aucun nouveau `__init_*`. `chronoCool = 0` est retiré proprement de `__init_6379`.

### Suppression de `chronoCool`
- Plus aucune référence dans `src/` ni dans `tests/` (`grep`).
- Après une arrivée : il faut un vrai franchissement d'amont en aval. Le critère 12 mesure 110,8 m au plus court
  entre une arrivée et la ligne DÉPART d'une autre piste : aucun enchaînement involontaire.
- Après une annulation, quelle qu'elle soit : même raisonnement. `chronoAbort` ne laisse plus aucun état résiduel à part
  `chrono = null`.
- Les attentes de 800 pas de `camera-depart.spec.ts` sont devenues inutiles. Elles restent sans effet, et le
  développeur l'a signalé.

### Fantôme et temps intermédiaires
- `chronoBegin`, `ghostFor`, `ghostStart` et `chronoEnd` sont inchangés, et `it[k0] = 0` est gardé.
- Si le lancement a lieu jusqu'à 12 m après `S[k0]`, `chronoTrack` (`chronos.ts:137`) remplit les échantillons sautés
  avec `t ≈ 0`, sans trou. `ghostStart` vaut donc toujours `k0`.
- Slalom : la première porte est à l'échantillon 14 (`buildSlalom`, environ 40 m plus loin). Un lancement dans la bande
  ne peut pas faire manquer de porte.

### Déterminisme, sauvegarde, HUD
- Déterminisme : aucun tirage aléatoire, aucun objet de scène.
- Sauvegarde : aucune donnée sauvegardée ajoutée. L'état armé repart de `null` après un rechargement, et la première
  valeur de `s0` est nulle.
- HUD : aucun élément ajouté. `chronoArmed` n'est exposé que dans `window.__ski`.

### Cas limites
- **Mode photo, plan, dialogues** : pas de `stepSim`, donc l'état armé est figé.
- **Nuit, téléphone** : la règle ne dépend ni de l'heure ni du format.
- **Contre-pentes** (Crête-Côte, Émile Allais, Puy du Fou) : un skieur lent qui recule repasse à `s < 0`, ce qui
  désarme. S'il repart vers l'aval, il réarme : c'est conforme.

### Tests (`tests/ligne-armee.spec.ts`)
Tous passent par `stepSim`, donc par le vrai chemin `riderStep → chronoStep`, et non par un appel direct.
- **Critères 1 et 2** : ils exigent un franchissement sous 9 km/h. La situation est bien jouée.
- **Critère 3** : vrai saut à la touche de saut, état `air` et lancement vérifiés au pas du franchissement.
- **Critère 5 (e)** : le test prouve l'utilité de `chronoDisarm`. Sans cet appel, `armedIn` ne serait pas `null` (pas
  de saut, puisqu'aucun pas n'est simulé entre `enterDoor` et la lecture), et le retour au même point ne déclencherait
  pas de saut non plus.
- **Critères 6 et 7** : le cas « milieu » compense à juste titre la géométrie du cas S02, qui sort de la bande par le
  côté.

## Constats

### 1. remarque : allocations à chaque pas dans `chronoStep`
- **Où** : `web/src/game/chronos.ts:40` (`lineSW`) et `:54` (`LAST = { x, z }`).
- **Ce qui ne va pas** : `lineSW` renvoie un objet neuf, une fois par piste chronométrée (10 fois), plus une fois pour
  `ARMED`. S'y ajoute l'objet `LAST`. Cela fait environ 12 objets par pas, soit près de 1 400 allocations par seconde à
  120 Hz. La boucle de S02 n'en faisait aucune.
- **Conséquence** : un coût faible, mais une pression continue sur le ramasse-miettes du téléphone, sur un chemin
  exécuté même quand aucun chrono ne tourne.
- **Correction suggérée** :
  - calculer `s` et `w` en ligne, comme avant ;
  - ou faire écrire `lineSW` dans un objet réutilisé ;
  - garder `LAST` en deux nombres, `lastX` et `lastZ`, avec un booléen.

### 2. remarque : critère 4, « Sortie de piste » joué par un appel direct à `chronoAbort`
- **Où** : `tests/ligne-armee.spec.ts:179`.
- **Ce qui ne va pas** : le test ne joue pas les 6 s hors piste.
- **Pourquoi le raccourci reste valable** : `chronoAbort` est appelée telle quelle par le jeu (`chronos.ts:82`). Depuis
  la suppression de `chronoCool`, elle ne laisse plus aucun état à part `chrono = null`. Le test prouve donc bien
  l'absence de délai.
- **Limite** : la situation « franchir la ligne moins de 0,5 s après une sortie de piste » est de toute façon
  physiquement impossible, puisque la sortie suppose d'être loin de la piste. Ce cas protège surtout contre le retour
  d'un délai.
- **Côté arrivée** : `chronoFinish` s'exécute réellement au pas suivant. Le test force seulement `chrono.idx`.
- **Correction suggérée** : aucune obligatoire. Le commentaire du test pourrait dire explicitement que ce cas vérifie
  l'absence d'état résiduel après `chronoAbort`.

### 3. remarque : critère 5 (f), état `lift` forcé et `P.liftSkip` laissé derrière
- **Où** : `tests/ligne-armee.spec.ts:248-251`.
- **Ce que le test prouve** : il force `state: 'lift'` avec `liftSkip: 1`. `stepLift` sort alors tôt
  (`player.ts:561`), donc le skieur ne bouge pas : c'est bien la branche `ride` de `chronoStep` qui désarme. La fiche
  autorise ce forçage.
- **Ce qui ne va pas, point 1 : aucun embarquement réel n'est joué.** L'embarquement réel (`player.ts:547`) ne déplace
  pas le joueur lui-même. Le placement sur le siège se fait ensuite dans `stepLift`. L'affirmation de la réalisation,
  « l'embarquement réel téléporte le skieur à la gare », n'est pas vérifiée par le test. Les deux chemins (saut ou
  état `lift`) désarment de toute façon.
- **Ce qui ne va pas, point 2 : un état résiduel reste après le cas.**
  - Après le pas forcé, `s.teleport` remet l'état `ski`, mais `P.liftSkip` reste à environ 0,99 s. Il n'est décrémenté
    que dans `stepLift`.
  - Dans ce test, cela n'a aucun effet : aucune remontée n'est prise ensuite.
  - Mais si un cas ajouté plus tard prenait une remontée, `skipLift` serait silencieusement ignoré (`player.ts:572` :
    `P.liftSkip > 0` provoque un `return`).
- **Correction suggérée** :
  - remettre `P.liftSkip = 0` après le cas ;
  - éventuellement, ajouter un cas d'embarquement réel par `tryAction` près d'une gare, ce qui prouverait le désarmement
    sur le chemin du jeu.

### 4. remarque : le critère 4 écrit un record et un fantôme d'environ 0,5 s
- **Où** : `tests/ligne-armee.spec.ts:165-195`.
- **Ce qui ne va pas** : l'arrivée forcée appelle la vraie `chronoFinish`. Elle enregistre dans le stockage du contexte,
  pour Java et pour le Stade de slalom :
  - un record (`RIDER.runs`) d'environ 0,5 s avec médaille d'or ;
  - un fantôme valide (`ghostStart === k0`).
- **Conséquence** : aucune pour l'instant, car le contexte est fermé à la fin du test et le test 3 ouvre un contexte
  neuf (il s'appuie d'ailleurs sur une sauvegarde vierge, ligne 435). Mais un cas ajouté après le critère 4 dans le même
  test trouverait ce fantôme et ce record.
- **Correction suggérée** : un commentaire, ou bien vider `GHOSTS` et `RIDER.runs` pour ces deux pistes à la fin du
  critère 4.

### 5. remarque (antérieure à S03, hors périmètre) : impossible de relancer après un faux départ sans annuler
- **Situation** : le skieur part, puis remonte à pied au-dessus de la ligne pour recommencer. Le chrono en cours n'est
  pas annulé, car la recherche `idx − 3 … idx + 24` trouve encore la piste. Le franchissement suivant n'arme rien
  (règle 1 : « chrono en cours »).
- **Contournements existants** : la touche R (téléportation de plus de 40 m) ou une sortie de piste de 6 s.
- **Statut** : le comportement est identique en S02. Ce n'est pas un défaut de ce diff.
- **Suggestion** : une piste pour le backlog. Annuler et réarmer quand on refranchit sa propre ligne d'amont en aval
  serait cohérent avec l'esprit de la demande du propriétaire.

## Hors de cette revue
Non vérifié ici, à confirmer par la QA :
- les chiffres de la réalisation (mesures des critères 12 et 13, « 3 passed ») ;
- la non-régression Playwright : `camera-depart`, `robot`, `slalom`, `hud`, `interieurs`, `patrol`, `sorties` et `save`.
