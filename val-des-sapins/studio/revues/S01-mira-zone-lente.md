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
