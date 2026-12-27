# Backlog du studio

Priorité : **P0** bloquant · **P1** gêne nettement l'expérience · **P2** amélioration · **P3** plus tard.
Statut : `à faire` · `en cours (Sxx)` · `livré (Sxx)` · `abandonné`. Le directeur tient ce fichier à jour.

Source des entrées initiales : rapport de playtest du 29/11/2026 (`../review/playtest/rapport_2026-11-29.md`, numéros
§) et plan en tranches (`../review/plan_tranches.md`). Les points 1, 2, 3, 4 (en partie) et l'idée 9 du rapport ont
été traités en T16c : un premier playtest du studio doit le **confirmer** avant de les fermer.

| # | Priorité | Élément | Pilier | Source | Statut |
|---|---|---|---|---|---|
| B01 | P1 | Confirmer par un playtest les corrections T16c (vitesse en station seulement, fuite, dernière position vue, pastilles sur téléphone) | P1, P4 | T16c | **confirmé** (playtest 30/11) ; réserve sur Mira → B15 |
| B02 | P1 | Portes difficiles à trouver : invite à distance (~5 m), lampe au-dessus des portes ouvrables la nuit, portes sur le plan | P4 | playtest §5 ; revu 30/11 (invite à 1,7 m seulement) | à faire |
| B03 | P1 | Comptoirs muets (100 commerces sur 107) : action par défaut (boutique générique ou phrase d'ambiance) | P3 | playtest §6 ; revu 30/11 (7 sur 107 avec commerçant) | à faire |
| B04 | P1 | Dès l'entrée, l'action proposée est « Sortir » : pas de sortie dans la première demi-seconde | P4 | playtest §7 ; revu 30/11 (double E ressort, bouton « Sortir » sur téléphone) | livré (S06) |
| B05 | P2 | Commandes et HUD de ski affichés à l'intérieur (aussi sur ordinateur, titre sur deux lignes au milieu de la pièce, playtest 07/12) : classe `body.inside`, joystick « Marcher » | P5 | playtest §8 | livré (S06) |
| B06 | P2 | Aide (H) et conseils au premier moment utile : bâtiments, pupitre du poste, forêt refuge, courir (Maj) | P4 | playtest « Incompréhensions » | à faire |
| B07 | P2 | Remontée arrêtée : pictogramme sur le plan et dans la boussole ; le bouton tactile affiche encore « Monter » | P4 | playtest §9 ; revu 30/11 | à faire |
| B08 | P2 | Cercle de 160 m dans la légende du plan | P4 | playtest §2 et idée 6 | **confirmé** (playtest 30/11, capture 21) |
| B09 | P2 | Commerçant derrière son comptoir à l'intérieur | P2 | playtest idée 8 | à faire |
| B10 | P2 | Missions dans les intérieurs et de nuit (ex. aider un conducteur dans son poste de contrôle) | P3 | concepteur-de-missions | à faire |
| B11 | P2 | Horloge continue et météo | P2 | plan, T15 (reste) | à faire |
| B12 | P3 | Autres typologies (Plagne 1800, Villages, Soleil) et niveau de détail sans « pop » | P2 | plan, T6 (reste) | à faire |
| B13 | P3 | Streaming par tuiles | P5, P6 | plan, T17 | à faire |
| B14 | P3 | Extension du domaine (Bellecôte, Belle Plagne, Montchavin – Les Coches, Champagny) | P2 | plan, T18 | à faire |
| B15 | P1 | Mira (bleue) : 11 infractions le long des résidences de Plagne Villages, pisteur parti d'une gare à 91 m, amende en 8 s ; rien ne signale le début de la zone lente | P1, P4 | playtest 30/11 §1 | livré (S01) |
| B16 | P1 | Téléphone : au départ, caméra sous le toit de la gare du sommet, ni skieur ni pente visibles | P4, P5 | playtest 30/11 §3 | livré (S02) |
| B17 | P2 | Écran d'accueil coupé : bas de « Chausser les skis » hors écran sur téléphone (405 px pour 390), haut du titre coupé sur ordinateur | P4, P5 | playtest 30/11 §12 | à faire |
| B18 | P1 | Téléphone : les toasts (poursuite, et « Zone lente » de première entrée au moment de freiner) couvrent le skieur au centre de l'écran (paysage 300 × 69 px en 290, 178) | P5 | playtest 30/11 §7, 07/12 §2 | à faire |
| B19 | P2 | Entrer dans un bâtiment pendant une poursuite : aucun message (pause, pas refuge) | P4 | playtest 30/11 §9 (et 29/11 §10) | à faire |
| B20 | P2 | S'arrêter juste hors du cercle ne suffit pas (rattrapé en 19 s à 175 m), alors que le toast laisse croire le contraire | P4 | playtest 30/11 §10 | à faire |
| B21 | P2 | Équilibrage : 2,5 s en forêt suffisent à arrêter une poursuite à 2 flocons (trop facile) | P1 | playtest 30/11 §11 | à faire |
| B22 | P1 | Sortie de bâtiment : caméra dans le bâtiment pour 233 portes sur 268 (téléphone), skieur invisible | P4, P5 | fiche S02 | livré (S08), sauf 2 portes → B45 |
| B23 | P2 | Pisteur qui part d'une gare devant le joueur (`dispatch`, gare à 91 m) : rattrapage quasi immédiat | P1 | fiche S01 | à faire |
| B24 | P3 | Banderoles 3D « Zone lente » à l'entrée des fronts de neige | P2, P4 | fiche S01 | à faire |
| B25 | P2 | Vouvoiements dans le HUD, contraires au ton (« Vous traversez le village », `hud.ts:141` ; « Choisissez votre piste » au départ ; carnet « vous quittez », `journal.ts:73`) | Ton | fiches S01, S02 | à faire |
| B26 | P3 | Recalibrer les temps de référence et le fantôme de Bastien (environ 1 s plus cléments depuis le chrono à la ligne, S02), seulement si un playtest trouve les médailles trop faciles | P3 | fiche S02 | à faire |
| B27 | P2 | Téléphone 667 × 375 paysage : mini-carte qui touche le score (4 px) et bandeau de figure sur le joystick (antérieurs à S01, annotés dans `hud.spec.ts`) ; la pastille de zone lente peut aggraver le second (revue S01 n° 2, constat 2) | P5 | revue S01 | à faire |
| B28 | P3 | Suites de S01 : media query `min-height:500.02px` à clarifier ; test 6 de `zone-lente.spec.ts` à étendre à `#chrono`, `#track` et au chevauchement ; commentaire `patrol.ts:198-199` et fiche qui attribuent le rechargement à la sortie d'intérieur au saut de plus de 40 m (c'est le drapeau `fresh` de `slowHud`) | Qualité | revue S01 n° 2, constats 1, 3, 4 | à faire |
| B29 | P2 | Test `views` téléphone en échec, antérieur à S01 : `TypeError … reading 'ax'`, aucune porte du type demandé sur tactile pour les scènes `porte:` / `interieur:` ; les vues téléphone suivantes ne sont pas produites | Qualité | QA S01 n° 2 | à faire |
| B30 | P1 | Ligne DÉPART : le franchissement est consommé même sans lancer le chrono (moins de 9 km/h, saut, délai entre deux chronos) ; le joueur qui s'arrête devant la banderole puis repart n'est jamais chronométré sans remonter. Piste : armer au franchissement, lancer dans une bande en aval dès que les conditions sont réunies (`chronos.ts:44-50`) | P3, P4 | revue S02, constat 1 | livré (S03) |
| B31 | P3 | Suites de S02 : ~~filtre des téléportations sur l'axe seulement~~ (fait en S03) ; orientation des banderoles et dégagement des poteaux vérifiés pour Java seulement (étendre le critère 18 aux 10 pistes, `bld: 0` à confirmer) ; 3 m sur chaque bord de Java hors tolérance ; sortie de bâtiment en aval testée sur 2 portes seulement ; marges étroites des tests boot et slalom | Qualité | revue et QA S02 | à faire |
| B32 | P1 | Depuis le départ, en se dirigeant vers la Grande Pente, le skieur franchit la ligne de Java à 42–44° de l'axe et le chrono de Java part : c'est la gêne signalée par le propriétaire (chrono d'une piste qu'on ne vise pas). Piste : resserrer le cap pour Java ou exiger une trajectoire dans la piste sur quelques mètres | P3, P4 | QA S03, Q5 | livré (S04) |
| B33 | P2 | Après un faux départ, remonter au-dessus de la ligne ne relance pas le chrono (l'ancien tourne toujours) : il faut R ou 6 s hors piste. Piste : annuler le chrono en cours si le skieur repasse la ligne d'aval en amont | P3, P4 | revue S03, remarque 5 | à faire |
| B34 | P3 | Suites de S03 : ~1 400 allocations par seconde dans la détection de ligne (`chronos.ts:40`, `:54`) ; test 5f qui laisse `P.liftSkip` ≈ 0,99 ; test 4 qui écrit un record et un fantôme de 0,5 s ; aucun embarquement réel depuis une ligne armée possible (gare à 18,8 m) | Qualité | revue et QA S03 | à faire |
| B35 | P1 | Java pris en coupant serré (visée S[14] à S[16] depuis le départ) : aucun chrono ni message (QA 15/15, playtest 9/9). Le skieur passe 0,3 à 1,1 m à l'extérieur du poteau gauche (w = −10,3 à −11,1 m pour hw = 10 m) : la ligne n'est jamais armée. Piste : élargir la ligne de Java côté gauche ou la reculer (table par piste dans `startLine`) | P3, P4 | QA S04, signalement 1 | livré (S05) |
| B36 | P2 | Équité : un départ arrêté (sous 9 km/h dans la bande) fige `t0 = 0`, même si le skieur accélère ensuite en biais sur 12 m avant de se redresser (gain estimé 1 à 2 s sur Java). Piste : compter `t0` depuis le dernier pas sous 9 km/h, sans ajouter `dt` au pas de reprise ; test qui joue ce cas (`chronos.ts:72`, `:85`) | P3 | revue S04, constat 1 | livré (S05) |
| B37 | P3 | Suites de S04 : `#chrono` affiche `0:00.0` une image avant `0:03.1` au lancement différé ; images du fantôme datées `(j + 1) × 0,1` s (antérieur) ; angle du critère 4 mesuré sur ordinateur seulement ; tests manquants (départ arrêté puis redressement, chute ou freinage dans la bande) ; commentaire `ARMED` et `fly &&` redondant | Qualité | revue et QA S04 | à faire |
| B38 | P2 | Chrono différé (Java en coupant vers S[12]–S[13]) : il apparaît 6,5 à 10,9 m après la banderole en affichant déjà 0:02.1 à 0:02.8, banderole derrière le skieur ; le joueur peut croire à un bug. Piste : toast « Départ · Java (+2,4 s depuis la ligne) » ou affichage dès l'armement | P4 | playtest 07/12 §3 | livré (S05) |
| B39 | P3 | Pastille de zone lente qui clignote (3 disparitions en 1,3 s en freinant ou tournant) ; à Plagne Centre (−202 ; −107), deux zones presque jointives enchaînent « Fin de zone lente » et « Zone lente dans 20 m » en 1 s | P4 | playtest 07/12 §5 | à faire |
| B40 | P1 | Intérieurs trop nus et plats : les rapprocher de l'image fournie par le propriétaire (salle commune au coin du feu : cheminée, sapin, longue table dressée, pierre, poutres, bougies) pour chalets, appartements, studios et bar | P2, P5 | demande du propriétaire, 22/12 | livré (S06) |
| B41 | P2 | Étendre la qualité de S06 aux commerces, hall, local à skis, bureaux et postes de contrôle | P2 | fiche S06 | livré (S09) |
| B42 | P3 | Suites de S05, à juger au playtest : temps affiché au départ jusqu'à 5,6 s (`S[16]` à 12 km/h) ; message long sur téléphone (« Compté depuis ta relance après la banderole ») ; Java coupé au-delà de `S[17]` toujours sans chrono ni message | P4 | réalisation S05 | à faire |
| B43 | P2 | Téléphone : aucun chalet visitable (`buildings.ts` n'y garde que les 90 plus grands bâtiments) ; en garder quelques-uns près des villages sans dépasser 400 appels de dessin | P2, P5 | réalisation S06 | livré (S07) |
| B44 | P3 | Finitions de S06 : studio et deux-pièces plus simples que le chalet, plan du chalet unique (miroir une fois sur deux), couronne sombre la nuit, trait fin dans l'enduit au-dessus de certaines fenêtres, fenêtre du chalet peu lumineuse de jour | P2 | captures S06 | à faire |
| B45 | P2 | Portes 39 (seuil dans le socle vitré du paquebot) et 73 (seuil dans un garde-corps) : le skieur y reste caché à la sortie ; déplacer ou retirer ces portes | P4, P5 | réalisation S08 | livré (S08) |
| B46 | P3 | Suites de S08 : sur téléphone, 6 portes sur 72 sondées dépassent 400 appels de dessin à la sortie (463 au plus) ; en longeant le mur dès la sortie, retour à la vue normale de plus de 1,5 s à quelques portes ; la caméra de ski traverse encore parfois un bâtiment (porte 333) | P4 | réalisation S08 | à faire |
| B47 | P3 | Aucune porte du monde ne mène à la boucherie (pièce refaite en S09, testée derrière des portes fictives) : placer ce commerce au village ou à la station ; sur téléphone, aucune porte ne mène à la pharmacie | P5 | réalisation S09 | à faire |
| B48 | P2 | Blocage à « Chargement des données… 100 % » vu en test : reproduit et expliqué. Le test précédent laissait 87 vues du dehors en file dans le rendu logiciel, la page suivante attendait (498 s). Le jeu n'est pas en cause ; test corrigé | P5 | réalisation S09 | clos (S09) |
| B49 | P3 | Finitions de S09 : pièces claires plates de jour et plafond un peu brûlé la nuit (local à skis, pharmacie, laverie), façade de gare peu parlante devant le poste de commande, temps d'ouverture des souvenirs proche du plafond | P2 | captures S09 | à faire |
| B50 | P1 | Station fidèle au terrain : 46 % de l'emprise bâtie réelle construite (39 % sur téléphone), 193 bâtiments absents sur 356, formes réduites à des rectangles, aucune route | P2, P5 | comparaison du propriétaire, mesure IGN | en cours (S10) |
