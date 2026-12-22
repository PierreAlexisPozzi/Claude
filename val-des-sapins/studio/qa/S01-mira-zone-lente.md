OK · critères : 15/15

# QA S01-mira-zone-lente (après corrections n° 1)

Date : 2026-12-06. Diff non commité, build du code actuel (`npx vite build --outDir <scratchpad>/qa-dist`), servi par
`vite preview` sur le port 4302 (arrêté à la fin). `VDS_WORKERS=1`, rendu logiciel. Le rapport précédent (ancienne
version du code) est remplacé ; ses résultats ne comptent plus.

## Critères d'acceptation

`tests/zone-lente.spec.ts` (6 tests) : `6 passed (3.4m)`. Lecture du test : il joue les situations (pilote de
`helpers.ts`, `stepSim`, DOM de `#slow` relu à chaque pas), il ne se contente pas de lire des états.
Sonde indépendante `tests/_qa_S01.spec.ts` (supprimée) pour les critères 1, 2, 3, 9, 12 : elle ne réutilise que
`AUTOPILOT` de `helpers.ts` et compte les infractions par la hausse de `VIG.heat`.

| n° | Critère | Vérification | Résultat | Preuve |
|---|---|---|---|---|
| 1 | Mira, pilote standard : rien pour x > 640, heat < 2, pas de pisteur ni d'amende | test 2 + sonde | passé | sonde : 3 infractions en (588,−213), (549,−200), (525,−192) ; maxLevel 1, chased false, fines 0, caught 0 |
| 2 | Mira, pilote respectueux (28 km/h en approche/zone) : 0 infraction | test 2 + sonde | passé | sonde : `hits []` jusqu'en bas (x = 83) |
| 3 | Plagne Centre à 41 km/h pendant 10 s ≥ 2 infractions ; Mont Saint-Sauveur pilote : ≥ 2 flocons, poursuite | test 1 + sonde | passé | sonde : 3 infractions (t = 4,0 / 6,6 / 9,1 s) depuis l'échantillon 261 (−409,−149) ; MSS : 6 infractions, niveau 2, poursuite oui |
| 4 | Points du rapport (916,209) (794,37) (748,−40) faux ; (633,−216) (−284,−121) vrais | test 1 | passé | `[false,false,false,true,true]` ; test 1 passé |
| 5 | 0 infraction sur 8 pistes bleues/vertes + 6 pistes déjà à 0 | test 1 | passé | test 1 passé (14 pistes, 0 chacune) |
| 6 | Départ du sommet à 35 km/h, échantillons 0-20 : 0 | test 1 | passé | `top.hits` = 0 |
| 7 | Bordure : 30 m en zone, 40 m hors zone, trois villages | test 1 | passé | d30 = 30 / in30 vrai, d40 = 40 / in40 faux, ≥ 3 bâtiments |
| 8 | Délai de grâce a, b, c | test 2 | passé | a : 0 infraction ; b : ≥ 3,0 s ; c : pas de nouveau délai, ≤ 2,5 s |
| 9 | Annonce : 50-90 m à 60 km/h, ≥ 30 m à 30 km/h | test 2 + sonde | passé | sonde : « Zone lente dans 60 m » à 58 m de la zone à 60 km/h ; à 30 km/h, 39 m avant. Test : 57 / ≥ 30 |
| 10 | Entrée et « trop vite » en moins de 0,2 s | test 2 | passé | assertions `domIn` < 0,2 ; montée et descente < 0,2 s |
| 11 | Sortie sans clignotement ; 1 toast « Zone lente » ; ≤ 2 « Fin de zone lente » | test 2 | passé | 1 toast, 1 à 2 sorties, délais 1 s / 2 s vérifiés |
| 12 | Lisibilité aux 3 tailles (et 667×375 du test), hors rectangle central, texte ≥ 12 px, texte + pictogramme, mouvement réduit | test 3, test 6, hud + sonde | passé | sonde (approche / dans la zone / trop vite) : 1000×560 pastille (14,164)-(246,198), police 13 ; 844×390 en haut de la colonne centrale (325..519, y 10-35), police 12 ; 390×844 (12,172), police 12. Aucun chevauchement de `#hud > *`, aucune intersection avec le rectangle central, ⚠ + « Ralentis ! » + bordure 3 px en alerte, `animation: none` avec mouvement réduit. Test 6 : tops hors zone 10/46/120 (paysage) et 184/224/290 (portrait) conformes à avant S01 |
| 13 | Cartes hachurées, légende, mini-carte | test 3 | passé | plan : hachures Plagne Centre et Plagne Villages, légende visible ; mini-carte > 200 px de hachures. Coût de dessin noté dans la fiche (11-17 ms), pas de seuil |
| 14 | Masquée sur remontée, intérieur, photo, motoneige | test 4 | passé | test 4 passé (délai non rechargé par la motoneige) |
| 15 | Téléphone 844×390 : critères 1, 4, 9, et zone téléphone ⊂ zone ordinateur | test 5 | passé | 428 échantillons en zone sur téléphone, 447 sur ordinateur, 0 en zone sur téléphone seulement |

Le bord de zone à 39 m (au lieu de 35 m) et la pastille en haut de la colonne centrale en paysage tactile sont des
écarts acceptés par le directeur ; ils ne sont pas comptés comme échecs.

## Non-régression

| Test | Résultat |
|---|---|
| zone-lente | `6 passed (3.4m)` |
| hud | `4 passed (3.0m)` |
| carte-pisteurs | `2 passed (26.1s)` |
| patrol | `1 passed (10.6s)` |
| mobile | `1 passed (12.6s)` |
| boot | `2 passed (26.0s)` |
| save | `6 passed (1.1m)` |
| robot | `1 passed (9.7s)` |
| slalom | `1 passed (6.7s)` |
| telephone | `1 passed (22.5s)` |
| economy | `2 passed (28.3s)` |
| nuit | `1 passed (19.4s)` |
| interieurs | `1 passed (2.3m)` |
| photo | `1 passed (47.4s)` |
| sorties | `1 passed (2.5m)` |
| lampadaires | `2 passed (4.2m)` |
| perf | `1 passed (5.4m)` puis `1 passed (4.8m)` (second passage pour lire les chiffres) |
| views (ordinateur) | passé (`1 passed` sur 2, 47,8 min au total) |
| views (téléphone) | **échoué, antérieur à S01** (voir ci-dessous) |

Aucun test existant n'a régressé du fait de S01. Aucun test instable observé (aucun échec relancé n'a changé de
résultat ; le seul échec, `views` téléphone, est reproduit à l'identique sur HEAD).

### views téléphone : échec antérieur à S01
- Erreur : `TypeError: Cannot read properties of undefined (reading 'ax')` dans `tests/views.spec.ts`, scène
  `porte:` ou `interieur:` : `s.DOORS.find(q => q.type === …)` ne trouve aucune porte de ce type sur le tactile
  (90 bâtiments posés au plus).
- Reproduction sur le code de HEAD, sans les modifications de S01 (worktree jetable, build à part, port 4303, filtre
  `VDS_VIEWS='porte-immeuble|porte-poste|interieur'`, `-g téléphone`) : même erreur, même ligne. Le diff de S01 ne
  touche ni `buildings.ts` ni `interiors.ts`.
- Conséquence : les vues téléphone postérieures à cette scène n'ont pas été produites dans ce passage ; la parité
  téléphone des vues reste à vérifier dans une autre fiche (défaut à mettre au backlog).
- Les images de `review/vues/` ont été restaurées (`git checkout -- val-des-sapins/review/vues` puis `git clean`) ;
  le worktree jetable a été supprimé.

### Performances (perf, Moyenne)
Comparaison avec `review/mesures_T16.md` (Plagne Centre, Moyenne : 612 appels sur ordinateur, 365 sur tactile) :
- ordinateur Moyenne : 612 appels, 8 725 412 triangles, prêt en 6,3 s (passage 2) ; 
- tactile Moyenne : 365 appels, 4 465 042 triangles, prêt en 5,1 s ;
- Basse 453 / 365, Haute 612 / 522, Ultra 655 / 528 : stables d'un passage à l'autre ;
- appels de dessin identiques à T16 (aucun objet 3D ajouté). Le temps jusqu'à l'état jouable (5 à 7 s) reste dans
  la plage habituelle ; frameMs ordinateur Ultra 23 ms, tactile Ultra 30 ms.

## Échecs
Aucun lié à S01.

## Remarques hors verdict
- Le test 6 et `hud.spec.ts` (667×375) annotent deux défauts antérieurs (mini-carte contre le score, bandeau de
  figure sur le joystick), acceptés par le directeur (B27).
- Ma sonde a d'abord échoué par erreur de ma part (état « dans la zone » forcé à 57 km/h, donc « trop vite ») ; corrigée
  et relancée : 3 passés. Sonde supprimée.
