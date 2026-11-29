# Mesures — tranche T12 (marche, files d'attente, terrasses et remontées animées)

Rendu logiciel (SwiftShader) : temps **indicatifs**. Comportements mesurés par `trajets.spec`, sur 300 s de vie de la
station (remontées et PNJ seuls, pas de 0,1 s).

## Files d'attente
- **Une file par remontée**, derrière le point d'embarquement, avec 1,25 m entre deux personnes. Un skieur qui
  arrive rejoint la dernière place, avance à la sienne quand la file avance, et monte quand il est premier et qu'un
  siège, une perche ou une cabine libre passe.
- Le tirage de la cible de marche (générateur partagé) est gardé tel quel. La cible n'est simplement plus suivie, donc
  la suite des tirages ne change pas.
- Mesuré : 97 arrivées et 96 embarquements, **tous dans l'ordre d'arrivée**. Jamais deux personnes de la file à moins
  de 0,83 m. Files de 3 personnes au plus : la foule de PNJ est petite et les télésièges débrayables ont un fort débit.

## Piétons du village
- 10 piétons, dont la moitié portent leurs skis sur l'épaule (spatules devant, vers le bas, la main dessus). Ils vont
  d'une porte d'immeuble du front de neige à une autre (35 à 170 m), s'arrêtent 3 à 9 s, puis repartent.
- **Trajets** : un A* sur une grille d'occupation à 1 m, calculé une fois au démarrage, avec un générateur propre.
  - Sont exclus : les bâtiments (+ 0,6 m), les terrasses (+ 0,4 m), les obstacles (+ 0,35 m) et les pentes de plus de
    35°. La grille garde 0,7 m de marge en plus (31° pour la pente).
  - Le trajet est ensuite lissé par visibilité.
  - 10 trajets sur 10, calculés en 100 à 135 ms (navigateur sans contrainte de temps).
- **En marche** : chacun s'écarte des autres (0,9 m au plus de son trajet, jamais dans une zone interdite) et cède le
  passage à qui arrive devant lui. Entre deux piétons, c'est le moins prioritaire qui cède, ce qui évite les blocages.
  À l'arrêt, il fait un pas de côté si quelqu'un arrive tout près. Les portes sont choisies à l'écart des habitants et
  des portes des autres piétons.
- Mesuré, toutes les 0,5 s :
  - **jamais dans une zone interdite** ;
  - **jamais à moins de 0,71 m** d'un autre piéton, d'une personne en file ou d'un habitant ;
  - chacun arrive au moins une fois à une porte.
- Les gens à pied ont la cheville au sol (pas d'épaisseur de ski), les jambes presque tendues et une foulée de 0,7 m.

## Serveurs en terrasse
- Un serveur par terrasse (8), habillé de blanc et de noir, plateau à la main. Il va du bar à chaque table puis
  revient, et pose la commande (bras tendu, 2,5 s).
- **Trajets** : un A* sur la grille de la terrasse (25 cm) qui exclut tables, chaises, transats, bar, parasols
  chauffants, bacs à sapins, garde-corps et clients (0,62 m autour de chacun).
- Mesuré : toujours sur sa terrasse, **jamais à moins de 0,63 m d'un client**, et 139 services en 300 s.

## Remontées animées
- **Sièges et cabines balancés** autour de la pince : un pendule de ~2,3 m (2,07 rad/s), 0,018 rad en ligne et jusqu'à
  0,073 rad à l'embarquement et au débarquement (à-coup de la pince). Les perches ne se balancent pas.
- Les passagers suivent leur siège (écart nul au calcul près), et le joueur aussi : son siège et son corps prennent le
  même balancement.

## Inchangé
- Aucun tirage du générateur partagé : `vegetation.spec` vérifie que la suite des PNJ est identique (piétons, serveurs
  et places non pourvues sont ajoutés à la fin de la liste, comme les pisteurs).
- Piétons et serveurs ne font pas tomber le joueur, comme les clients des terrasses.

## Coût et tests
- Plagne Centre, préréglage Moyen : **581 appels de dessin sur ordinateur, 349 sur tactile** (+ 1 : les plateaux des
  serveurs ; plafonds 1 700 / 400). Triangles : 8,21 M / 4,15 M (+ 0,15 M / + 0,13 M : piétons et serveurs, 18 places
  de plus dans le squelette instancié des PNJ). Trajets des piétons calculés en 100 à 135 ms au démarrage.
- `npm test` : **45 tests au vert** (dont `trajets`), les 2 tests de prototypes T3 ignorés. **Robot : 113/115 pistes,
  17 chutes, 17/17 remontées, identique à la référence** ; slalom identique. HUD : 18 états, aucun chevauchement dans
  les trois formats.
- Vues de référence T12 : terrasses, villages, abords, front de neige d'Aime 2000, départ, et les trois mises en scène
  nouvelles (piétons, serveur, file d'attente), sur ordinateur et téléphone. La file d'attente est **mise en scène** :
  cinq skieurs sont envoyés vers le télésiège Golf et la vue est prise 12 s plus tard (sans cela, une file de trois
  personnes ne se forme que rarement). Les autres vues n'ont pas été reprises
  (durée des captures en rendu logiciel) : des piétons peuvent y apparaître au loin.
- Planches : `planche_T12_terrasses.jpg`, `planche_T12_village.jpg`, `planche_T12_nouveau.jpg`,
  `planche_T12_telephone.jpg` (avant : vues T10, T11 ne changeant que le joueur).

## Limites
- Les files restent courtes (3 personnes au plus) : la foule de PNJ est petite.
- Les piétons vont de porte à porte, sans entrer dans les immeubles ni prendre les remontées.
- Ombres des piétons et serveurs : non vérifiées. Sur les vues prises loin du joueur, aucune ombre n'apparaît ; la
  carte d'ombres suit sans doute le joueur, comme pour les autres PNJ.
- Le corps des passagers ne s'incline pas avec le siège (seule sa position suit le balancement, moins de 5°).
