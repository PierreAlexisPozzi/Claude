# S08-camera-sortie : ressortir d'un bâtiment en voyant son skieur

- **Backlog** : B22 (demande du propriétaire, 22/12/2026) · **Pilier** : P4, P5 · **Taille** : M
- **Statut** : livré ; portes 39 et 73 corrigées (B45, 27/12/2026) ; critère 2 adapté pour 17 seuils de gare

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

En sortant, la caméra se place à la vue libre la plus proche de la vue normale (derrière ou de trois quarts), puis tourne
autour du skieur pour repasser derrière lui à mesure que la place se libère. Médiane à la première image : 2,8 m de distance.

### Résultat par critère
| Critère | Résultat |
|---|---|
| 1. Mesure « avant » sur S07 | Caméra dans l'emprise d'un bâtiment ou d'une gare à **346 portes sur 348** (ordinateur) et **284 sur 285** (téléphone). La fiche citait 233 sur 268, relevé de S02 |
| 2. Première image, toutes les portes | **Tenu, sauf 2 portes, et avec un écart pour 17 seuils** (voir « Écarts »). Aucune caméra dans un bâtiment, sol à 0,90 m au moins. Tête, bassin et épaules visibles, par lancer de rayon à **toutes** les portes (la fiche en demandait 24) |
| 3. Cadrage | **Tenu.** Tête et pieds dans l'image ; taille de 21 à 75 % (ordinateur) et de 16 à 75 % (téléphone) |
| 4. Axe de vue ≤ 75° | **Tenu.** 64,5° et 66,8° au plus |
| 5. Avancer 4 s | **Tenu**, rejoué à toutes les portes. Aucune image dans une emprise en vue de seuil ; 0,45 m et 0,48 m par image au plus. Vue normale retrouvée aux 110 portes (ordinateur) et 89 (téléphone) d'où l'on s'éloigne de plus de 10 m, au plus 52 et 28 images après que sa place est libre (médiane 4) |
| 6. Caméra de ski inchangée | **Tenu.** 20 s de Java et 20 s de Pavane identiques au bit près à S07, sur les deux formats |
| 7. Coût | **Tenu** par porte : médiane 0,2 ms, au plus 0,4 ms (0,7 ms au pire des relevés). Des pointes isolées de 1 à 5 ms existent (compilation, ramasse-miettes). Vue normale retrouvée : un seul test de booléen, aucune allocation |
| 8. Captures | `review/vues/S08/`, 16 images : première image, avant et après |

### Écarts à la fiche
- **17 seuils sont eux-mêmes dans le rectangle d'une gare** (postes de contrôle et un commerce, `inStation` d'`exits.ts` :
  24 m de long, bien plus grand que la cabine). En sortir la caméra aurait demandé une vue de face, interdite par la fiche.
  Pour ces portes, seuls les volumes bâtis comptent (cabine, capot, halle, piliers), et rien ne cache le skieur.
  Même règle au critère 5 : les images dans ce rectangle n'y comptent pas.
- **Portes 39 et 73 : le skieur reste caché.** Le seuil de la 39 est à l'intérieur du socle vitré du paquebot, celui de la 73
  dans un garde-corps, la neige arrivant au balcon. C'est la pose des portes (T16), hors périmètre : à inscrire au backlog.
- **`loop.ts`** : en sortant par E, l'image suivante montrait encore la vue d'avant l'entrée. Elle est maintenant rendue du
  dehors tout de suite, sans quoi le critère 2 n'était pas tenu « à la première image ».

### Fichiers
- `web/src/game/sill-camera.ts` (nouveau) : choix de la vue et retour à la vue normale.
- `camera.ts` : une ligne en fin d'`updateCamera`, une en première personne. `interiors.ts` : appel à la sortie, et liste du
  décor préparée à l'entrée. `loop.ts` : voir plus haut.
- `doors.ts`, `exits.ts` : `cabinOf` et `inAnyStation` exportés. `assembly.ts` : hauteur du mobilier. `boot.ts` : accès de test.
- `web/tests/camera-sortie.spec.ts`, `web/tests/baselines/camera-sortie.json` (empreintes de S07), `review/vues/S08/`.

### Choix à connaître
- **Une surcouche.** La caméra normale est toujours calculée, sans que son état soit touché ; la vue de seuil ne remplace que
  l'image affichée. C'est ce qui garantit le critère 6 et un retour exact.
- **Le décor est réduit à des rectangles** (emprise, et débord au-dessus duquel il y a balcon ou toit). Sapins, lampadaires,
  mobilier et commerçants sont évités au choix de la vue, pas pendant le retour.
- La règle vaut aussi en caméra éloignée (touche C), que la fiche ne citait pas : testée sur ordinateur, mêmes deux exceptions.

### Tests
Sur le code final, build de production servi sur le port 4311 :

```
camera-sortie                          3 passed (2.3m)
camera-depart + interieurs             6 passed (17.3m)
boot + sorties + mobile                4 passed (6.5m)
chalets-telephone + telephone          5 passed (6.5m)
npm run typecheck                      sans erreur
```

`camera-sortie` lancé sur S07 (avec le seul accès de test `camTick` ajouté, et avant l'ajout au test des épaules et de la
caméra éloignée) : 3 échecs sur 3, le troisième faute de vue de seuil à mesurer. Les trois autres groupes ont tourné en parallèle. La suite complète et `perf`
n'ont pas été lancés. Le test couvre aussi la fin de la règle (remontée, motoneige, chute, téléportation, première personne)
et la sortie par E.

### Limites connues
- Si l'on reste devant la porte, ou face à une montée, la vue de seuil dure : la place derrière le skieur n'est pas libre.
- En longeant le mur juste après la sortie (sonde : virage de 1,2 s), aucune caméra dans un mur en vue de seuil et aucun saut
  de plus de 0,6 m, mais le retour dépasse 1,5 s à 7 portes sur 252 (ordinateur) et 9 sur 172 (téléphone).
- La caméra de ski elle-même traverse encore les bâtiments (porte 333 : une image, après le retour). Hors périmètre.
- Les empreintes du critère 6 dépendent du navigateur : à relever de nouveau s'il change de version.
- Rien n'a été essayé sur un vrai téléphone.
- **Appels de dessin (téléphone, Moyenne)**, sondés à 72 portes sur 285 : à la sortie, médiane 283 (S07 : 289), mais 6 portes
  dépassent 400 (463 au plus) contre 3 sur S07, puisqu'on voit maintenant le village. La caméra de ski ordinaire, 12 m plus
  loin, dépasse déjà 400 à 23 de ces 72 portes (468 au plus).

## B45 : portes 39 et 73

**Cause.** `sillWhy` ne connaissait que l'emprise des bâtiments, les terrasses et les obstacles. Le socle vitré du France (et
non du Paquebot, comme écrit plus haut) dépasse de 5 m de l'aile : le seuil de la 39 était dedans. À la 73, la neige monte de
8 m contre la façade : le seuil était dans le garde-corps du troisième balcon.

**Correction**, sans numéro de porte dans le code :
- `buildings.ts` : les socles sont enregistrés (`SOCLES`), les balcons en saillie sont décrits (`balconiesOf`).
- `doors.ts` : `sillWhy` refuse en dernier un seuil dans un socle, ou au niveau d'une dalle ou d'un garde-corps. Un commerce
  refusé pour cette raison prend la place libre la plus proche sur la face avant du socle, sinon le long de sa façade, à plus
  de 3 m d'un canon à neige. Il garde sa graine, donc sa pièce.
- `sill-camera.ts` : la caméra de seuil évite aussi les socles.

**Résultat.** La 39 s'ouvre dans la face avant du socle, à 5,9 m de l'ancienne place ; la 73 au bout de la même façade, après
les balcons, à 22,3 m : entre les deux bouts, les balcons sont à hauteur du skieur, et l'autre bout est
trop en pente. Aucune porte retirée. Relevé
complet avant et après (position, type, graine, couleur, pièce) : 346 portes sur 348 identiques sur ordinateur, 283 sur 285 sur
téléphone. Référence mise à jour : `chalets-telephone.json`, lignes 39 et 73. Le critère 2 est tenu à toutes les portes,
hors l'écart des seuils de gare.

**Tests** (build de production, port 4311, trois groupes en parallèle) :

```
camera-sortie (HIDDEN vide)            3 passed (2.1m)
interieurs                             1 passed (3.6m)
boot                                   2 passed (1.1m)
chalets-telephone                      4 passed (4.1m)
telephone + chalets-telephone          5 passed (4.0m)
commerces -g "toutes les portes"       1 passed (22.7s)
npm run typecheck                      sans erreur
```

**Limites.** La porte 73 est loin de la vitrine du commerce, elle-même sous la neige. Le canon à neige près de la 39 reste
visible à la sortie. Suite complète et `perf` non lancés. Captures : `review/vues/S08/porte-39-apres.jpg`, `porte-73-apres.jpg`.
