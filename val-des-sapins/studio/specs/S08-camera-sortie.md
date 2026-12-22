# S08-camera-sortie : ressortir d'un bâtiment en voyant son skieur

- **Backlog** : B22 (demande du propriétaire, 22/12/2026) · **Pilier** : P4, P5 · **Taille** : M
- **Statut** : validée (à réaliser après la livraison de S07)

## Problème joueur
En sortant, le skieur est sur le seuil, à 1,2 m de la façade, dos au bâtiment. La caméra se place 6,6 m derrière lui
(8,9 m sur téléphone), donc **dans le bâtiment** pour 233 portes sur 268 (mesure S02) : on voit des parois, pas son
skieur, et on ne sait plus où aller.

## État actuel
`interiors.ts` `exitInterior` pose le skieur sur `d.ax, d.az`, cap `d.yaw`, puis `camSnap`. `camera.ts` `updateCamera`
place la caméra derrière `camDir` ; `clampCamera` ne connaît que le sol et les tunnels, pas les bâtiments.

## Comportement attendu
- **À la première image** après la sortie, le skieur est visible en entier et la caméra est hors de tout bâtiment.
- La vue reste **derrière ou de trois quarts derrière** le skieur, jamais de face : « avancer » éloigne toujours de la
  caméra. L'écart avec l'axe de la porte ne dépasse pas 75°.
- La caméra choisit, parmi des positions candidates (angle, distance, hauteur), la plus proche de la vue normale qui
  soit libre et voie le skieur. À défaut, elle se rapproche en vue d'épaule, dans l'espace entre la façade et lui.
- Quand le skieur s'éloigne, elle rejoint la vue normale **sans saut ni traversée de mur**, en moins de 1,5 s dès que la
  position normale est libre.
- La règle ne vaut qu'après une sortie de bâtiment. Elle cesse au retour à la vue normale, ou aussitôt en cas de
  remontée, motoneige, chute, téléportation ou passage en première personne (`camMode` 2). La caméra de ski n'est
  modifiée nulle part ailleurs.
- Vaut pour toutes les portes : logements, chalets (ceux du téléphone compris), commerces, postes de contrôle.
- Le skieur reste sur le seuil, au même point et au même cap.

## Hors périmètre
Collision générale de la caméra avec les bâtiments pendant le ski. Déplacer les portes ou le point de sortie.

## Critères d'acceptation
1. Mesure « avant » rejouée sur le code livré de S07, ordinateur et tactile (nombre de portes en défaut).
2. **Toutes les portes**, ordinateur et tactile : à la première image, caméra hors de l'emprise de tout bâtiment et de
   toute gare, au-dessus du sol d'au moins 0,5 m, et segment caméra → tête et caméra → bassin libre (lancer de rayon sur
   la géométrie affichée pour au moins 24 portes de tous types ; test d'emprise pour toutes).
3. Tête et pieds du skieur dans l'image, hauteur apparente entre 12 % et 75 % de l'écran (1600 × 1067 et 844 × 390).
4. Écart entre l'axe de vue horizontal et le cap de sortie ≤ 75° pour toutes les portes.
5. Avancer tout droit 4 s sur 24 portes : aucune image dans une emprise, déplacement de caméra ≤ 0,6 m par image à
   60 images/s, vue normale retrouvée (écart < 0,3 m).
6. Sans sortie de bâtiment, trajectoire de caméra identique au bit près sur une descente de 20 s (avant et après).
7. Coût : ≤ 1 ms à la sortie, aucune allocation par image une fois la vue normale retrouvée.
8. Captures avant et après de 4 portes (chalet, studio, commerce, poste de contrôle), ordinateur et téléphone.

## Non-régression
`interieurs` (point et cap de sortie inchangés), `sorties`, `camera-depart`, `boot`, `telephone`, `mobile`. Nouveau test
`tests/camera-sortie.spec.ts`, 5 minutes au plus. Aucune sauvegarde, aucune dépendance, aucun tirage du générateur partagé.

## Réalisation
_À compléter par le développeur._
