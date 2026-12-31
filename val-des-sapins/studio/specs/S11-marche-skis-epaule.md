# S11-marche-skis-epaule : déchausser et marcher, les skis sur l'épaule

- **Backlog** : B53 · **Pilier** : P2, P4, P5 · **Taille** : M
- **Statut** : livré · validé par le directeur (cycle allégé : un seul réalisateur, contrôle par tests et captures)

## Problème joueur
Demande du propriétaire : « Il faut avoir la possibilité de pouvoir marcher avec les skis sur les épaules ». Dehors, le
jeu ne connaît que les skis et la motoneige : flâner dans la station se fait en pas de patineur, jusqu'aux comptoirs.

## État actuel
`P.state` vaut `ski`, `air`, `rail`, `crash`, `lift` ou `sled` (`src/game/player.ts`). La marche n'existe qu'à
l'intérieur des bâtiments, à la première personne (1,5 m/s, 2,4 m/s avec Maj).

## Comportement attendu
- **Passer à pied** : touche **K** (au doigt : « Plus » puis « À pied », ou le gros bouton « Marcher » en station), à l'arrêt ou presque (≤ 2 m/s), au sol. Plus vite :
  message « Arrête-toi d'abord ». Sans effet en l'air, en chute, sur un rail ou une remontée ; en motoneige, message.
- **Tenue** : skis semelle contre semelle sur l'épaule droite, main droite dessus, les deux bâtons dans la main gauche,
  chaussures aux pieds. Le geste prend 0,6 s (flexion), sans déplacement possible.
- **Marcher** : mêmes commandes qu'à l'intérieur. ↑ avance (1,8 m/s), ↓ recule (1,1 m/s), ← → tournent, **Maj** (bouton
  « Courir » au doigt) court à 4 m/s. Plus lent en montée, en poudreuse hors station (× 0,6), en trafolle (× 0,75), dans les
  bosses (× 0,8). Une marche de plus de 40° arrête le pas. On ne glisse jamais et on ne tombe pas.
- **Solide** : arbres, bâtiments, voitures, skieurs arrêtent ou écartent le marcheur, sans chute.
- **Agir à pied** : portes, dialogues, missions et remontées marchent comme à skis. En ressortant d'un bâtiment, on est
  toujours à pied. Prendre une remontée rechausse : on arrive en haut skis aux pieds.
- **Rechausser** : K, ou le gros bouton « Skis » au doigt. Sur une pente, les skis se placent en travers : pas de départ
  involontaire. R (retour à une remontée) et V (motoneige) marchent aussi à pied.
- **Chrono** : marcher annule le chrono et désarme la ligne de départ. Pas de pastille de zone lente à pied.
- **Découverte** : à l'arrêt depuis 1,5 s dans une zone lente, une rue ou un parking, l'invite « K Marcher, skis sur l'épaule » s'affiche (gros
  bouton « Marcher » au doigt) s'il n'y a rien d'autre à faire. À pied et à l'arrêt : « K Chausser les skis ».
- Traces de pas dans la neige, petit bruit de pas. Caméra plus proche. HUD : « À pied », « Au pas de course ».
- Aucune donnée de sauvegarde ajoutée : une partie recommence skis aux pieds.

## Hors périmètre
Skis posés au râtelier, neige qui glisse à pied, autres façons de porter les skis, saut à pied.

## Critères d'acceptation (ordinateur et téléphone)
1. K à l'arrêt : état `walk`, skis des pieds cachés, skis sur l'épaule visibles ; K à nouveau : retour exact à l'état de départ.
2. Refus à plus de 2 m/s, en l'air et en remontée.
3. Sur le plat damé : 1,8 m/s ± 10 %, 4 m/s ± 10 % en courant ; à l'arrêt sur une pente, dérive de moins de 1 cm en 5 s.
4. 60 s de course contre arbres, bâtiments et voitures : jamais de chute, jamais à l'intérieur d'un obstacle.
5. Porte : entrer et ressortir à pied ; remontée : embarquer à pied, arriver à skis.
6. Rechausser sur une pente de 15° ou plus : moins de 0,5 m en 3 s sans toucher aux commandes.
7. Pied d'appui : glissement de moins de 6 cm par appui ; main droite à moins de 6 cm des skis.
8. Téléphone : boutons « Courir » et « Skis » présents et utilisables, rien ne se chevauche en 844 × 390.
9. Pas plus de 6 appels de dessin de plus qu'à skis au même endroit ; aucune erreur.

## Non-régression
boot, hud, mobile, robot, anim, camera-sortie, interieurs, patrol, zone-lente, voitures, save.

## Réalisation
- **Fichiers** : `src/game/walk.ts` (nouveau : bascule, simulation, foulée, pose, port des skis, bruit de pas) ; branchements dans
  `player.ts`, `animation.ts`, `camera.ts`, `hud.ts`, `touch.ts`, `input.ts`, `chronos.ts`, `trails.ts`, `doors.ts`, `people.ts`,
  `vehicles.ts`, `boot.ts`, `hud.html` ; `sill-camera.ts` (`walkFrame`).
- **Choix** : les skis portés sont des copies des maillages des pieds (mêmes géométries et matières), créées au premier déchaussage ;
  l'axe des skis passe par l'épaule et la main à chaque image. Le pied d'appui recule à la vitesse du marcheur. En station (fronts de
  neige, rues, parkings), la neige est comptée tassée même si la carte dit « poudreuse ».
- **Ajouté en cours de route** : la caméra de ski entrait dans les façades. À pied, elle choisit la vue libre la plus proche de la vue
  normale (calcul de S08), plus près ou de côté.
- **Tests** : `tests/marche.spec.ts`, 5 tests, critères 1 à 9 (voir JOURNAL pour les résultats).
