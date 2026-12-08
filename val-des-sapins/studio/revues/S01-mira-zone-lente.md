KO

# Revue de code : S01-mira-zone-lente

Relecteur de code, 2026-12-06. Diff non commité de la branche `claude/wizardly-fermi-gsa60v` : `patrol.ts`, `hud.ts`,
`maps.ts`, `boot.ts`, `hud.html`, `hud.css`, `tests/zone-lente.spec.ts` (nouveau), `tests/hud.spec.ts`,
`tests/carte-pisteurs.spec.ts`, `review/mesures_T10.md`. Lu avec la fiche (« Décisions du directeur » et
« Réalisation » compris) et `STUDIO.md`.

`npm run typecheck` : sans erreur.

## Constats

### 1. Bloquant : régression de mise en page sur les téléphones en paysage de 760 px de large ou moins
- **Fichier** : `web/src/hud/hud.css:457-467`, le bloc `@media (max-width:760px)` ajouté par S01.
- **Ce qui ne va pas** : ce bloc redéfinit `top` pour `#vig`, `#chrono`, `#line`, `#track` et `#phone` (valeurs du
  portrait, + `--slowH`). Il a la même spécificité que les règles du paysage tactile, l. 383-402 et 439-443
  (`@media (pointer:coarse) and (max-height:500px)`), et il est placé **après** elles. Or un téléphone en paysage
  de 760 px de large ou moins répond aux deux requêtes. Avant S01, le bloc du paysage venait en dernier et l'emportait.
  Maintenant, c'est le bloc du portrait qui gagne. Le bloc S01 suivant (l. 468) ne corrige que `#slow`.
- **Scénario mesuré** : sonde Chromium hors du dépôt, avec `<meta viewport>`, tactile et `body.touch.chrono-on.vig-on`.
  On a chargé l'ancienne feuille (`git show HEAD`) puis la nouvelle, et relevé le `top` en px.

  | Viewport | Feuille | `#vig` | `#chrono` | `#track` |
  |---|---|---|---|---|
  | 667 × 375 (iPhone SE/8, paysage) | avant | 10 | 46 | 120 |
  | 667 × 375 | après | **182** | **222** | **288** |
  | 740 × 360 (Android courant, paysage) | avant | 10 | 46 | 120 |
  | 740 × 360 | après | **182** | **222** | **288** |
  | 844 × 390 | avant / après | 10 | 46 | 120 |

  Les blocs descendent donc dans le bas de l'écran : sur 375 px de haut, le suivi de mission commence à 288 px. Le
  défaut est là **en permanence**, même loin de toute zone lente. Dans une zone, `--slowH` ajoute encore 40 px. Les
  chevauchements avec le joystick, les boutons ou `#prompt` sont probables, mais je ne les ai pas mesurés sur le jeu
  complet. Les tests ne le voient pas : `hud.spec.ts` et `zone-lente.spec.ts` testent 844 × 390, qui ne répond pas à
  `max-width:760px`.
- **Correction suggérée** : limiter le bloc au portrait, par exemple
  `@media (max-width:760px) and (orientation:portrait)` ou `and (min-height:501px)`. Autre solution : le placer avant
  le bloc du paysage de la l. 439. Ajouter une taille 667 × 375 ou 740 × 360 tactile au contrôle de chevauchement
  (au moins dans `zone-lente.spec.ts`).

### 2. Remarque : le délai de grâce se recharge dès qu'on quitte l'état « à ski », sans attendre 5 s
- **Fichier** : `web/src/game/patrol.ts:206-209`.
- Dans tout état non actif (`lift`, `sled`), `S.lx = null`. Au pas actif suivant, `fresh` vaut vrai et
  `graceOK = true`. Le délai plein revient donc après n'importe quel passage par la motoneige ou une remontée, même
  bref. Or la fiche dit « ne se recharge qu'après 5 s passées hors de la zone ».
- **Scénario** : on entre en zone à 65 km/h, on monte sur la motoneige (bouton moto) puis on en redescend aussitôt.
  On a de nouveau 3 s de grâce. L'abus est peu probable, puisqu'il faut s'arrêter, et la Réalisation documente le
  rechargement « au retour de la motoneige ou d'une remontée ».
- **Correction suggérée** : ne remettre `lx` à zéro (ou forcer `fresh`) que si la position a vraiment sauté, ou si
  `outT` hors état actif dépasse 5 s. Sinon, acter l'écart dans la fiche.

### 3. Remarque : « Ralentis ! » s'affiche sur un rail et pendant une chute, sans sanction possible
- **Fichier** : `web/src/game/patrol.ts:226`. `fast` ne teste que `P.state !== 'air'`, alors que la sanction exige
  `P.state === 'ski' && !P.air` (l. 284). Sur un rail ou en chute, à plus de 32 km/h dans une zone, la pastille passe
  en alerte alors qu'aucune infraction ne peut tomber. La fiche n'interdit explicitement que l'affichage en l'air.
  L'écart est mineur.
- **Correction suggérée** : `fast = P.state === 'ski' && !P.air && sp > 9`, l'exacte condition de la sanction.

### 4. Remarque : travail fait à chaque pas de simulation (120 Hz), acceptable mais améliorable
- **Fichier** : `web/src/game/patrol.ts:223` et `:237`.
- L'approche teste jusqu'à 45 points (tous les 2 m sur 90 m) à chaque pas de 1/120 s. Chaque `slowDist` recalcule
  `Math.cos(b.rot)` et `Math.sin(b.rot)` pour chaque bâtiment de la case. Dans les cases denses de Plagne Centre,
  cela fait quelques dizaines de milliers d'appels trigonométriques par seconde : négligeable devant le rendu, et
  conforme à « quelques lectures de grille ». Par ailleurs, `slowView` reconstruit la chaîne du texte à chaque pas,
  avant la comparaison (l. 237) : une petite allocation 120 fois par seconde tant que la pastille est affichée.
- **Correction suggérée** (facultative) : précalculer `cos`/`sin` dans `slowFronts`, sonder l'approche un pas sur 4,
  et comparer `v` et `Math.round(d / 10)` avant de construire la chaîne.

### 5. Remarque : deux assertions faibles dans `zone-lente.spec.ts`
- `tests/zone-lente.spec.ts:423` : la vérification de la sortie d'un intérieur (état « dans la zone » et délai plein)
  est sous `if (after.inZone)`. Si le point de sortie de la porte choisie tombe hors zone, le test passe sans rien
  vérifier. Il faudrait `expect(after.inZone).toBe(true)`, ou choisir une porte dont le point de sortie est en zone.
- `tests/zone-lente.spec.ts:118` (critère 3a) : `inside` et `inAtStart` sont calculés mais jamais vérifiés. Le test
  ne prouve donc pas que les 10 s se passent en zone. Le résultat noté (3 infractions) le laisse penser, mais
  l'assertion manque.

### 6. Remarque : commentaire inexact
- `web/src/game/patrol.ts:177` : selon la doc de `slowDist`, la fonction renvoie la distance « si elle est sous ~35 m ;
  sinon Infinity ». En fait, elle renvoie la distance au bâtiment le plus proche de la case de 40 m, qui peut dépasser
  39 m, et `Infinity` seulement si la case est vide. Écrire plutôt : « distance au plus proche bâtiment de front de
  neige listé dans la case ; Infinity si aucun ».

### 7. Remarque : la pastille fait bouger le suivi de mission sur ordinateur
- `web/src/game/hud.ts:225` : `#slow` occupe la place de `#track` et de `#phone` (top 164 px, colonne de gauche).
  `stackHud` les pousse donc d'environ 36 px à chaque apparition ou disparition de la pastille (approche, entrée,
  fin de zone). C'est conforme à la fiche, qui laisse le placement au développeur, et aucun chevauchement n'en
  résulte. C'est seulement un point à surveiller au prochain playtest : le saut se produit plusieurs fois par descente
  dans un village.

## Points vérifiés sans défaut
- **Règle** : un commerce, une terrasse ou une gare, à moins de 350 m d'un nom de village, ponts exclus ; distance
  exacte au rectangle. L'index de cases de 40 m est correct : rayon d'inscription = demi-diagonale + `SLOW_R`, donc
  aucun bâtiment n'est oublié. Il est construit à la première demande, après `buildVillages` (étape « Balisage… »),
  donc sur les bâtiments réellement posés, aussi sur téléphone. `SLOW_R = 39` est accepté par le directeur.
- **Sanction** : condition `SLOW.inZone && SLOW.grace <= 0`, calculée dans le même pas par `slowStep`, appelé avant
  le retour sur `PATROL.frozen`. Le motif « Trop vite en zone lente » et le dialogue du pisteur sont à jour. Il ne
  reste aucun « dans la station » dans `src/`.
- **Intérieur et mode photo** : `slowHud(INSIDE.open)` est appelé par `updateHud` aussi à l'intérieur (`loop.ts:48`),
  et `#hud` est masqué en mode photo. Remontée et motoneige sont hors des états actifs.
- **Sauvegarde** : aucun champ, aucune migration. Le toast unique est gardé en mémoire seulement.
- **HUD** : `#slow`, `#slowI` et `#slowT` existent dans `hud.html`. Aucun identifiant n'est renommé. `#slow` est
  couvert par le sélecteur générique `#hud > …` de `hud.spec.ts`. `prefers-reduced-motion` coupe l'animation
  (même spécificité, règle placée après).
- **Déterminisme** : aucun tirage, aucun `Math.random`. Les hachures sont dessinées une fois dans `buildMapImage`.
- **Imports** : nouveau cycle `patrol` ↔ `hud` (`toast` contre `slowHud`), sans danger, car il ne sert que dans des
  corps de fonctions. `villageLabels` est une liaison vivante lue à l'exécution.
- **Tests** : la plupart des critères sont joués en situation (pilote sur Mira, entrée et sortie réelles), et non
  vérifiés par un appel direct de la fonction. L'adaptation de `carte-pisteurs.spec.ts` est minimale et justifiée.

## Synthèse
Un constat bloquant, certain et démontré : la feuille de style S01 casse la mise en page du HUD sur les téléphones
en paysage de 760 px de large ou moins, hors de toute zone lente. La correction tient en une ligne (restreindre la
requête média), plus une taille de test. Les autres points sont des remarques.

---

# Revue n° 2

OK avec remarques

Relecteur de code, 2026-12-06. Diff non commité après les corrections n° 1 (`git diff` + `tests/zone-lente.spec.ts`),
lu avec la section « Corrections après revue n° 1 » et les « Décisions du directeur après corrections n° 1 »
(pastille en haut de la colonne centrale en paysage tactile et défauts antérieurs à 667 × 375 : acceptés).
`npm run typecheck` : sans erreur. Suite Playwright non lancée (rôle de la QA).

## Suivi des constats de la revue n° 1
1. **Bloquant (paysage ≤ 760 px)** : corrigé. Le bloc du portrait (`hud.css:459`) a pour condition
   `(max-width:760px) and ((min-height:501px) | (pointer:fine) | (pointer:none))`, soit le complément de
   `(pointer:coarse) and (max-height:500px)` (à la réserve près du constat 1 ci-dessous). Le bloc du paysage
   (`hud.css:472`), placé en dernier, redonne exactement les `top` d'avant S01 (comparés ligne à ligne aux l. 395-401
   et 440-443 : 0 / 36 / 74 / 110 px, `#phone` sans variante `vig-on` comme avant), plus `--slowH`. Spécificités
   identiques à l'existant, ordre correct. Vérifié par cas :
   - téléphone paysage ≤ 760 (667 × 375, 740 × 360) et > 760 (844 × 390) : seul le bloc paysage S01 s'applique ;
   - portrait (390 × 844) : bloc portrait, valeurs d'avant + 40 px en zone ;
   - ordinateur large : aucun des deux blocs, pastille à 164 px dans la colonne de gauche (inchangé) ;
   - fenêtre d'ordinateur étroite (≤ 760, `pointer:fine`) : bloc portrait, comme le reste de la mise en page ;
   - tablettes : 768 × 1024 et plus, aucun bloc (mise en page ordinateur) ; petite tablette en portrait ≤ 760 de
     large : bloc portrait ; téléphone en écran partagé (≤ 500 px de haut) : bloc paysage, comme avant S01.
   Le test 6 fige les `top` hors zone à 667 × 375, 740 × 360, 844 × 390 et 390 × 844.
2. **Délai de grâce** : corrigé. Dans la branche « non active » (`patrol.ts:209-213`), `lx`/`lz` ne sont plus remis à
   `null` ; `outT` se compte à la position quel que soit l'état. Rechargement seulement après 5 s hors zone, saut de
   plus de 40 m en un pas (impossible physiquement à 120 Hz) ou drapeau `fresh` posé par `slowHud(true)` à chaque
   image passée à l'intérieur (`loop.ts:48`), consommé au premier `slowStep` après `exitInterior` (`loop.ts:52`
   avant `:90`). La sortie d'un intérieur donne bien « dans la zone » et 3 s pleines, comme la fiche le demande
   (§ 3). Le test 4 joue l'aller-retour en motoneige dans la zone (délai 0, `graceOK` faux).
3. **« Ralentis ! »** : corrigé, `fast` reprend la condition exacte de la sanction (`patrol.ts:229`).
4. **Calcul par pas** : corrigé. `cos`/`sin` dans l'index ; approche sondée un pas sur 4 (`apN`), et tout de suite
   après un saut ; `apN` remis à 0 à chaque sondage. Le cache (`approachD`) ne retarde l'annonce que de 3 pas au plus
   (≈ 0,4 m à 60 km/h) : sans effet sur les critères 9 et 10 (« trop vite » et « dans la zone » ne passent pas par
   le cache). `slowView` compare la clé avant de construire le texte ; clé et texte arrondissent la distance de la
   même façon.
5. **Tests** : corrigé. Sortie d'intérieur sans condition (`zone-lente.spec.ts:435-437`, porte à moins de 25 m d'un
   front) ; critère 3a, `inAtStart` et `inside` vérifiés (l. 122-123).
6. **Commentaire de `slowDist`** : corrigé (`patrol.ts:180-181`).
7. **Saut du suivi de mission sur ordinateur** : inchangé, conforme (point de playtest seulement).

Annotations de `hud.spec.ts` : `isKnown` ne retient que les chaînes `« <état> : miniWrap × score ( »` et
`« <état> : trick × joyZone ( »`, pour la seule taille 667 × 375. Tout autre couple, tout débordement de modale et
toute autre taille restent bloquants ; l'ordre des identifiants est fixe (ordre du DOM), donc un couple inversé ferait
échouer le test au lieu d'être masqué. Elles ne masquent rien d'autre que les deux défauts antérieurs, sous la réserve
du constat 2. Sauvegarde, déterminisme, contrat HUD : sans changement depuis la revue n° 1 (rien de nouveau).

## Constats

### 1. Remarque : trou entre les deux requêtes média pour une hauteur entre 500 et 501 px
- **Fichier** : `web/src/hud/hud.css:459` et `:472`.
- Le complément est écrit avec `min-height:501px` alors que l'autre bloc dit `max-height:500px`. Un écran tactile de
  760 px de large ou moins et d'une hauteur fractionnaire entre 500 et 501 px CSS (rapport de pixels non entier,
  fenêtre partagée sur tablette) ne prend **aucun** des deux blocs S01, mais garde le bloc portrait d'avant
  (`hud.css:346`) : la pastille reste à son `top` d'ordinateur (gut + 150 px) et `--slowH` vaut 0, d'où un
  chevauchement probable avec `#vig`/`#chrono` (gut + 172 px) selon la largeur. Cas théorique, non mesuré.
- **Correction suggérée** : `(max-width:760px) and (min-height:500.02px)`, ou la forme niveau 4
  `(max-width:760px) and (not ((pointer:coarse) and (max-height:500px)))`.

### 2. Remarque (à vérifier) : en zone, à 667 × 375, la pastille peut aggraver le défaut annoté « trick × joyZone »
- **Fichier** : `web/src/game/hud.ts:225` (pastille ajoutée à `placed`), `web/tests/hud.spec.ts:146` (annotation).
- En paysage, avec la pastille visible, le suivi de mission descend de 34 px ; `stackHud` pousse le bandeau de figure
  sous le suivi, donc 34 px plus bas, plus loin sur le joystick. L'annotation masque ce couple quel que soit l'état et
  la surface du chevauchement. Aucun état de `hud.spec.ts` ne montre une figure en zone lente : la situation n'est ni
  testée ni mesurée. Le directeur a accepté le défaut antérieur, pas son aggravation éventuelle.
- **Correction suggérée** : pour B27, noter ce cas ; dans `hud.spec.ts`, borner l'annotation (surface relevée sur
  575b9d2) ou la limiter aux états où le défaut existait avant S01.

### 3. Remarque : le test 6 n'affirme pas ce que son titre annonce en zone
- **Fichier** : `web/tests/zone-lente.spec.ts:491-500`.
- Le commentaire annonce que « la colonne du centre descend de la hauteur de la pastille, sans chevauchement ». En
  zone, seul `#slow` contre `#vig` est vérifié ; les `top` de `#chrono` et `#track` (attendus à + 34 px en paysage,
  + 40 px en portrait) ne sont pas affirmés, ni les chevauchements entre ces blocs. La couverture vient en partie
  d'ailleurs : test 3, `#slow` contre tous les blocs ; `hud.spec.ts` 667 × 375, tous les couples, mais sans chrono.
- **Correction suggérée** : `expect(inz.tops).toEqual(BEFORE[key].map(t => t + (h > 500 ? 40 : 34)))` et un contrôle
  de chevauchement de tous les blocs visibles.

### 4. Remarque : explication inexacte dans la fiche
- **Fichier** : `studio/specs/S01-mira-zone-lente.md`, « Choix techniques » (délai de grâce) et « Limites connues ».
- La fiche dit que la sortie d'un intérieur recharge le délai « par un saut de position de plus de 40 m » (« la
  sortie d'un intérieur passe par là »). Dans le code, elle passe par le drapeau `fresh` que pose `slowHud`
  (`patrol.ts:254`) : la porte de sortie est à quelques mètres de la position d'entrée. Le comportement est correct,
  seule l'explication est fausse. Le commentaire de `patrol.ts:198-199` peut induire la même erreur.
- **Correction suggérée** : écrire « saut de position, ou sortie d'un intérieur (drapeau posé par `slowHud`) ».

## Synthèse
Tous les constats de la revue n° 1 sont corrigés, et le bloquant l'est proprement : complément exact de la requête du
paysage, `top` d'avant S01 rétablis et figés par un test à quatre tailles. Le délai de grâce suit la fiche (5 s hors
zone comptées à la position, rechargement à la sortie d'un intérieur ou après une téléportation). Les annotations de
`hud.spec.ts` ne visent que les deux défauts antérieurs. Il reste quatre remarques, aucune bloquante.
