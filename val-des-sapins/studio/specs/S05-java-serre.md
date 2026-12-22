# S05-java-serre : Java pris au plus court est chronométré, et le joueur comprend son chrono

- **Backlog** : B35, B38, B36 · **Pilier** : P3, P4 · **Taille** : M
- **Statut** : livré (relecture du directeur OK, tests ciblés verts ; pas de QA indépendante)

## Problème joueur
- **B35** : depuis le départ, en visant `S[14]` à `S[16]` de Java, aucun chrono ni message (QA 15 trajets sur 15,
  playtest 9 sur 9). Deux causes mesurées : le playtest passe 0,3 à 1,1 m à l'extérieur du poteau gauche (w = −10,3 à
  −11,1 m pour hw = 10 m), donc la ligne n'est pas armée ; la QA l'arme, mais garde un cap de 20,7° ou plus dans les
  12 m de la bande, au-dessus du seuil de 20°.
- **B38** : en coupant vers `S[12]`–`S[13]`, le chrono apparaît 6,5 à 10,9 m après la banderole en affichant déjà
  0:02.1 à 0:02.8. On croit à un bug.
- **B36** : passer la ligne sous 9 km/h fige `t0 = 0`, même si l'on accélère ensuite en biais dans la bande.

## État actuel
`src/game/chronos.ts:23-90` (`startLine`, `ARMED`, `chronoStep`), `progression.ts:26-37` (`CHRONO_K0`, `CHRONO_U`,
`CHRONO_CAP`). Les trajets vers la Grande Pente gardent au moins 23,1° dans la bande de 12 m : c'est ce qui les
distingue de Java.

## Comportement attendu
1. **Java au plus court.** Mesurer d'abord w au franchissement, puis le cap et l'écart à l'axe sur les 60 m suivants,
   pour `S[10]` à `S[16]` et pour la Grande Pente, de 12 à 65 km/h. En déduire des réglages **propres à Java** (tables
   par piste, comme les autres) : demi-largeur côté intérieur du virage, profondeur de la bande, et si besoin cap
   comparé à la direction locale de la piste plutôt qu'à l'axe de la ligne. Les 9 autres pistes gardent leurs valeurs.
2. **Priorité en cas de conflit** : aucun chrono parasite vers la Grande Pente (S04) passe avant le trajet le plus serré.
   Si `S[16]` est inséparable, s'arrêter à `S[15]` et consigner la mesure.
3. **Départ différé (B38)** : quand `t0 ≥ 0,5 s`, le message de départ le dit, au tutoiement, par exemple « Départ ·
   Java » / « Compté depuis la banderole ». Le record et l'or restent lisibles.
4. **Équité (B36)** : `t0` compte depuis le dernier pas passé sous 9 km/h, au lieu de rester à 0. Un départ arrêté dans
   l'axe donne toujours 0 (pas de `1/120` parasite), comme S03. Le fantôme suit la même origine.

## Hors périmètre
Temps de référence, médailles, format de sauvegarde, numérotation des images du fantôme (B37).

## Critères d'acceptation
1. Visée `S[14]` et `S[15]` (si possible `S[16]`) depuis le départ, de 12 à 65 km/h : chrono de Java à chaque fois.
2. 612 trajets de S04 : toujours 0 chrono d'une piste non visée.
3. `S[1]` à `S[13]` : résultats de S04 inchangés.
4. `t0 ≥ 0,5` : le message mentionne la banderole ; `t0 = 0` : message actuel.
5. Passage de la ligne sous 9 km/h, accélération à 30° de l'axe sur quelques mètres, redressement : `chrono.t` au
   lancement est égal au temps écoulé depuis le dernier pas sous 9 km/h (± 1 pas).
6. Le fantôme d'un départ différé est rejoué à la descente suivante.

## Non-régression
`ligne-intention`, `ligne-armee`, `camera-depart`, `slalom`, `save`, `boot`, sans assouplir leurs vérifications.

## Réalisation

### Fichiers modifiés
- `web/src/game/progression.ts` : table `CHRONO_SERRE` (Java seulement) et `chronoSerre(p)`.
- `web/src/game/chronos.ts` : `startLine(p)` rend en plus `serre` (null pour les 9 autres pistes ; `hw` = 10 m et les
  autres champs sont inchangés) ; armement et lancement d'un départ serré ; origine du temps ; message de départ.
- `web/tests/java-serre.spec.ts` : nouveau (4 tests). Aucun test existant modifié.

### Mesures (règle 1)
Sonde supprimée après usage, sur le code de S04 puis sur le code final. Départ du jeu, cinq plafonds (12, 20, 30, 45,
65 km/h). Java : `S[4]` à `S[25]`, 110 trajets. Autres pistes : 4 275 trajets sur le code final, dont 3 690 vers la Grande
Pente (tous les échantillons à moins de 450 m, décalés de −10, −5, 0, 5, 10 et 20 m). `w` < 0 : intérieur du virage.

**Java** : `s` = distance après la ligne où l'angle avec l'axe passe sous 8°.

| Cible | `w` au franchissement | Angle au franchissement | Sous 8° à `s` = |
|---|---|---|---|
| `S[10]` | −4,4 à −3,6 m | 10° à 26° | 11 à 13 m |
| `S[13]` | −8,9 à −8,4 m | 26° à 27° | 10 à 13 m |
| `S[14]` | −10,4 à −9,8 m | 24° à 25° | 14 à 17 m |
| `S[15]` | −11,0 à −10,7 m | 22° à 23° | 18 à 20 m |
| `S[16]` | −11,9 à −11,3 m | 20° à 22° | 22 à 24 m |
| `S[17]` | −12,2 à −11,4 m | 20° à 21° | 26 à 27 m |
| `S[18]` | −12,9 à −12,1 m | 18° à 19° | 30 à 31 m |

**Vers la Grande Pente** : angle minimal à 9 km/h ou plus, tant que `s` ≤ 28 m.

| `w` au franchissement | Trajets | Angle minimal |
|---|---|---|
| −12,5 à −12 m | 75 | **12,4°** (`S[76]`, 12 km/h) |
| −12 à −11 m | 129 | 15,2° |
| −11 à −10 m | 115 | 18,4° |
| −10 à −9,5 m | 47 | 19,9° |
| −9,5 à −9 m | 50 | 22,1° |
| −9 à 10 m | 982 | 23,4° |

Ce qu'on en tire :
- **Au franchissement, les deux trajets sont identiques** : une cible de la Grande Pente peut être exactement derrière
  `S[15]`. Élargir la ligne en gardant 20° aurait lancé Java vers la Grande Pente.
- **Ils se séparent au redressement** : le skieur de Java passe sous 8°, l'autre garde son biais. Il faut donc une bande
  plus profonde **et** un cap plus strict.
- La direction locale de la piste n'apporte rien : elle s'écarte de l'axe de moins de 6° sur ces 28 m. L'axe est gardé.
- `S[16]` est séparable. On n'a pas eu à s'arrêter à `S[15]` (règle 2).

### Réglages retenus (Java) et marges

| Réglage | Valeur | Marge |
|---|---|---|
| Bord intérieur de la ligne | −12,5 m (au lieu de −10) | 0,5 m sur le `S[16]` le plus à l'extérieur (−11,99 m) |
| Profondeur de la bande | 28 m (au lieu de 12) | 3,9 m sur `S[16]` (lancé à 24,1 m au plus) |
| Cap strict | 8° | 4,4° sur la Grande Pente (12,4° au plus près ; 12,5° dans le test) |
| Limite du franchissement en biais | −9,5 m | 0,3 m sur `S[13]` (−9,19 m) ; au-delà, `S[13]` partirait vers 13 m au lieu de 11 |

Ces réglages ne valent que pour un **départ serré** : la ligne est passée à l'intérieur (`w` < 0), en revenant vers
l'axe, et soit au-delà du poteau, soit avec un biais de plus de 20°. Trois cas :
1. **Biais, `w` ≥ −9,5 m** : règle de S04 (20°) dans les 12 premiers mètres, puis 8° jusqu'à 28 m.
2. **Biais avec `w` < −9,5 m, ou au-delà du poteau** : 8° partout.
3. **Tout autre franchissement** : S04 sans changement (12 m, ± 10 m, 20°). C'est ce qui garde `ligne-armee` valable.

### Temps et message (règles 3 et 4)
- **Origine du temps** : le premier pas à 9 km/h ou plus après le dernier pas plus lent, ou le franchissement si le
  skieur n'a jamais ralenti. Un départ arrêté dans l'axe est lancé à ce pas : il donne exactement 0.
- **Fantôme** : ses images d'armement sont effacées à chaque relance. Il suit donc la même origine.
- **Message** : à `t0` < 0,5 s, il est inchangé. Sinon, « Compté depuis la banderole · Or 1:01.0 · record 0:50.3 ».
- Si le skieur est passé sous 9 km/h dans la bande, « depuis la banderole » serait faux. Le texte devient « Compté depuis
  ta relance après la banderole · Or… ».
- Mesuré à 1000 × 560, 390 × 844 et 844 × 390 : deux lignes de texte, 69 px de haut.

### Critères et preuves

| N° | Résultat |
|---|---|
| 1 | 15 trajets sur 15 (`S[14]`, `S[15]`, `S[16]` × 5 plafonds) : Java lancé entre 14,2 et 23,5 m, à 8° au plus |
| 2 | `ligne-intention` inchangé : 612 trajets, 0 chrono d'une piste non visée. En plus, 375 trajets vers `S[58]` à `S[82]` de la Grande Pente : 0 chrono, 215 passages de la ligne dont 172 à `w` < −9,5 m. Sonde : 0 sur 4 275 |
| 3 | 65 trajets (`S[1]` à `S[13]`) : lancement au même pas que la règle de S04, rejouée par le test. Le tableau de S04 (20 et 45 km/h) est retrouvé à l'identique. `t0` change seulement à 12 km/h, par la règle 4 (voir Écarts) |
| 4 | Message vérifié sur les 80 trajets et avec un record |
| 5 | Biais de 30° des deux côtés après un passage lent : `t0` = 0,967 s (0 avant). Freinage puis relance : 0,725 s. Écart d'un pas au plus. Arrêté dans l'axe : 0 |
| 6 | Descente en visant `S[15]` : `t0` = 2,91 s, 50,3 s à l'arrivée, 502 images, première image à la banderole, fantôme rejoué ensuite |

### Tests

| Fichier | Résultat |
|---|---|
| `java-serre.spec.ts`, base (S04) | `4 failed` (attendu) |
| `java-serre.spec.ts`, code final | `4 passed (1.8m)` |
| `ligne-intention.spec.ts` + `ligne-armee.spec.ts` | `6 passed (2.5m)` |
| `camera-depart.spec.ts` | `5 passed (9.4m)` |
| `slalom.spec.ts` + `hud.spec.ts` | `5 passed (5.2m)` |
| `save.spec.ts` + `boot.spec.ts` + `robot.spec.ts` | `9 passed (3.1m)` |

`npm run typecheck` (dans `npm run build`) : sans erreur. Les tests de non-régression ont tourné juste avant une dernière
retouche du texte (espace insécable entre « Or » et le temps, message différé seulement) ; `java-serre` a été relancé
après.

### Écarts et limites
- **Chrono parasite de S04 trouvé et corrigé** : viser `S[63]` de la Grande Pente décalé de 10 m, à 12 km/h, lançait Java
  (angle descendu à 19,9°). Les 612 trajets de S04 ne jouent pas ce cas.
- **`t0` à 12 km/h** : `S[11]`, `S[12]` et `S[13]` affichent 0,15, 1,14 et 2,07 s au lieu de 0. C'est l'effet voulu de la
  règle 4. Aucune vérification existante ne fixait 0 pour ces cas.
- **`t0` jusqu'à 5,6 s** (`S[16]` à 12 km/h). C'est exact, mais le chrono apparaît loin après la banderole : à regarder au
  prochain playtest.
- **Au-delà de `S[16]`** : `S[17]` est lancé aussi dans la sonde, avec 1 m de marge seulement et sans test. À partir de
  `S[18]`, aucun chrono ni message, comme avant.
- Tests sur ordinateur (1000 × 560), avec le pilote automatique. Un joueur qui longe Java sans se remettre à moins de 8°
  de l'axe dans les 28 m n'est pas chronométré.
- Non lancés : `mobile`, `telephone`, `zone-lente`, `perf`, `views` (aucun objet de scène ni élément de HUD ajouté).
