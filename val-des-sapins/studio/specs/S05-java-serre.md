# S05-java-serre : Java pris au plus court est chronométré, et le joueur comprend son chrono

- **Backlog** : B35, B38, B36 · **Pilier** : P3, P4 · **Taille** : M
- **Statut** : validé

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
_(à remplir par le développeur)_
