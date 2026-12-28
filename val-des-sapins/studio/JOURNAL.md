# Journal du studio

Un bloc par cycle livré, le plus récent en haut. Le directeur l'écrit à l'étape 7 du cycle (`STUDIO.md`).

## Notes joueur

| Date | Commit | Plaisir | Clarté | Difficulté | Fluidité | Rapport |
|---|---|---|---|---|---|---|
| 2026-11-30 | `1047a0d` | 4 | 3 | 3 | 3 | `../review/playtest/rapport_2026-11-30.md` |
| 2026-12-07 | `ea717ca` | 4 | 3 | 3 | 3 | `../review/playtest/rapport_2026-12-07.md` |

## Cycles

<!-- Modèle :
### S01-mot-cle · AAAA-MM-JJ · commit abc1234
- **Backlog** : B02
- **Fait** : …
- **Contrôle** : revue OK (0 bloquant, 2 remarques) · QA OK (critères 4/4, tests : hud, boot, interieurs)
- **Allers-retours** : 1
- **Reste / limites** : …
-->

### S11-marche-skis-epaule · 2026-12-28
- **Backlog** : B53 (demande du propriétaire)
- **Fait** : à l'arrêt, K (« Marcher » ou « Plus → À pied » au doigt) déchausse ; on marche à 1,8 m/s, on court à 4 m/s avec Maj (« Courir »), skis sur
  l'épaule droite, bâtons dans la main gauche. Portes, dialogues, missions et remontées marchent à pied. K ou « Skis » rechausse, en travers de la pente.
  Empreintes, bruit de pas, caméra plus proche qui reste hors des façades.
- **Contrôle** : cycle allégé (réalisation et relecture par le directeur). 9 critères sur 9 : 5 tests, ordinateur et téléphone ; 90 courses contre arbres,
  façades et voitures sans chute ni traversée ; pied d'appui stable à 4 mm ; même nombre d'appels de dessin qu'à skis ; caméra jamais dans un bâtiment
  sur 6 480 images. Non-régression rejouée verte : boot, hud, mobile, robot, anim,
  camera-sortie, interieurs, patrol, zone-lente, voitures, ligne-armee, perf, save (le seuil de chargement de voitures, dépassé avec trois suites en
  parallèle, est tenu test seul : 166 ms pour 300). Suite complète et vrai téléphone : non faits.
- **Corrigé au contrôle** : pastille « À pied » qui débordait sur les petits téléphones (rangée dans « Plus ») ; marcheur coincé entre deux obstacles qui se
  chevauchent.
- **Corrigé après retour du propriétaire** : butée et talonnière restaient aux chaussures (et boucles et col disparaissaient) : les pièces étaient triées par
  position dans une liste que la fusion réordonne ; elles portent maintenant une marque. Même défaut corrigé en motoneige. Semelle ajoutée à la chaussure.
- **Limites** : les skis portés traversent murs et passants, pas de saut à pied (B54) ; sur téléphone, les messages du centre cachent le marcheur comme
  le skieur (B18).
- **Artefact** : non mis à jour, en attente de l'accord du propriétaire.

### S10-station-reelle, lot 3 · 2026-12-28
- **Backlog** : B52 (demande du propriétaire)
- **Fait** : 431 voitures garées sur ordinateur, 367 sur téléphone, sur 152 rangées levées sur la photo de l'IGN. Cinq silhouettes sans marque, huit couleurs, trois états
  de neige, solides à ski et en motoneige. Remplissage, modèles et neige sont un choix du jeu (photo d'été).
- **Contrôle** : relecture par le directeur, plan sur photo, planche des modèles, 9 paires de captures. Tests rejoués verts : 8 pour les voitures et 40 autres ; page
  d'artefact jouée. Suite complète et vrai téléphone : non faits.
- **Corrigé au contrôle** : la construction des voitures détaillées bloquait l'image à l'approche d'un parking ; elle est découpée et faite en tâche de fond.
- **Limites** : parking n° 20 vide, files de rue presque vides (pente) ; +5 à +9 % de temps d'image face au parking n° 1 (rendu logiciel).
- **Artefact** : mis à jour (version 77).

### S10-station-reelle, lot 2 · 2026-12-28
- **Backlog** : B50 (routes et parkings, accord du propriétaire)
- **Fait** : 119 routes et 52 parkings (IGN, OpenStreetMap, photo) peints dans la matière de la neige, bourrelets de 0,2 à 0,34 m, routes en gris sur les
  cartes. Chaussée sur 95,7 % des points d'axe, 92,3 % de la surface des grands parkings. Rien à moins de 3 m d'une piste. Glisse, relief et sauvegarde inchangés.
- **Contrôle** : relecture par le directeur, plan sur photo, 10 paires de captures, 40 tests rejoués verts, page d'artefact jouée. Suite complète et vrai
  téléphone : non faits.
- **Limites** : ni pont ni tunnel ; route penchée à flanc de pente ; n° 35 invisible et 5 parkings visibles à moins de la moitié, couverts par une piste.
- **Artefact** : mis à jour (version 76).

### S10-station-reelle, lot 1 bis · 2026-12-28
- **Backlog** : B50 (signalement du propriétaire : le Funiplagne touchait un immeuble qui n'existe pas)
- **Fait** : bâtiments d'origine recalés sur le relevé laser de l'IGN (32 déplacés de plus de 5 m, 3 retirés), ajouts régénérés
  sans les terrasses, gare du Funiplagne refaite. Construit là où rien ne dépasse 2 m : 21 → 4,3 % (origine), 12 → 1,9 % (ajouts).
- **Contrôle** : relecture par le directeur, mesure refaite à part, `station-reelle` 9 sur 9 et une vingtaine de fichiers de tests rejoués.
- **Test modifié** : `aime` (Paquebot sur sa vraie pente, voir la fiche). Références refaites : liste dans la fiche.
- **Limites** : 24 portes de moins sur ordinateur et 21 sur téléphone, 2 terrasses et 1 terrasse de moins ; aile ouest de la gare en gradins.
- **Artefact** : mis à jour (version 75), page jouée avant envoi.

### S10-station-reelle, lot 1 · 2026-12-27
- **Backlog** : B50 (demande du propriétaire)
- **Fait** : bâtiments et ailes manquants ajoutés d'après les contours IGN. Emprise réelle couverte : 45,5 → 82,3 % sur
  ordinateur, 39 → 83 % sur téléphone ; 37 et 35 bâtiments encore absents, sur une piste, une gare ou devant une porte.
- **Contrôle** : relecture par le directeur ; `station-reelle` rejoué (8 critères passés sur 8, ordinateur et téléphone),
  `boot` et `save` rejoués (8 passed) ; page d'artefact jouée. Suite complète non lancée.
- **Référence modifiée** : `chalets-telephone.json`, points 145 et 156, remplacés par les mesures d'avant S10 (+25 et +31
  appels hérités des lots précédents). S10 seul y ajoute 3 appels au point 145.
- **Limites** : B51.
- **Artefact** : mis à jour (version 74), page jouée avant envoi.

### B45 et mise en ligne S08 + S09 (27/12/2026)
- Portes 39 et 73 déplacées, skieur visible à toutes les portes (`camera-sortie` 3 passed), autres portes et pièces inchangées.
- Artefact mis à jour (version 73) : S08, S09, B45. Page jouée avant envoi, quatre fichiers relus en ligne et identiques.
- S10 lancé, lot 1 (bâtiments réels). Accord du propriétaire : artefact mis à jour après chaque lot contrôlé.

### S09-commerces-halls · 2026-12-23 · commits b623c79 (lot 1), d55be44 (lot 2), b87d3e6 (lot 3)
- **Backlog** : B41
- **Fait** : quinze sortes de pièces refaites au niveau de S06, chacune avec sa pièce maîtresse : location de skis,
  boulangerie, hall, office de tourisme (plan tiré des vraies pistes) ; fromagerie, boucherie, épicerie, souvenirs, local
  à skis ; postes de contrôle et de commande, banque, agence, pharmacie, laverie. Actions, écrans et dimensions inchangés.
- **Contrôle** : cycle allégé (quota). Captures et code relus par le directeur, qui a rejoué typecheck et, sur le code
  final, `commerces` d'un seul tenant (7/7, 20,6 min) ; temps de construction des lots 1 et 2 remesurés seul sur la machine. Non-régression ciblée du
  développeur : interieurs, interieurs-chaleur, shops, boot, save, telephone. Pas de QA indépendante, ni `perf`, ni suite
  complète, ni vrai téléphone.
- **Allers-retours** : 0
- **Reste / limites** : aucune porte ne mène à la boucherie, ni à la pharmacie sur téléphone → B47 ; le blocage au
  chargement vu en test venait du test lui-même, corrigé (B48, clos) ; finitions → B49.

### S08-camera-sortie · 2026-12-22 · commit fbf5df6
- **Backlog** : B22
- **Fait** : en sortant d'un bâtiment, la caméra se place hors des murs, derrière ou de trois quarts, et le skieur est
  visible dès la première image ; elle rejoint ensuite la vue normale sans saut. Avant : caméra dans une emprise à 346
  portes sur 348 (ordinateur) et 284 sur 285 (téléphone). Caméra de ski identique au bit près.
- **Contrôle** : cycle allégé (quota). Relecture du code et de 16 captures par le directeur, qui a rejoué camera-sortie
  (3/3) et typecheck ; non-régression ciblée lancée par le développeur (voir la fiche). Pas de QA indépendante, ni
  `perf`, ni suite complète.
- **Allers-retours** : 0
- **Reste / limites** : critère 2 non tenu à 2 portes (39 et 73) → B45 ; 17 seuils situés dans le rectangle d'une gare
  sont jugés sur les seuls volumes bâtis ; appels de dessin sur téléphone et cas du mur longé → B46.

### S07-chalets-telephone · 2026-12-22 · commit 32608e3
- **Backlog** : B43
- **Fait** : 17 des 18 chalets de l'ordinateur existent sur téléphone, au même endroit et avec la même porte (16 autour
  de Plagne 1800, 1 près de Plagne Villages) ; ordinateur inchangé. Deux y sont sans commerce ni terrasse.
- **Contrôle** : cycle allégé (quota). Une reprise par le directeur : le chalet 151, qui faisait passer une vue à 414
  appels, est retiré du téléphone ; près d'un chalet, deux bâtiments éloignés de plus restent en version simple.
  Code final : chalets-telephone 4/4 et non-régression ciblée (voir la fiche). Pas de QA indépendante.
- **Allers-retours** : 1
- **Reste / limites** : trois vues face à une porte dépassaient déjà 400 appels et montent encore (jusqu'à 503) ; pas
  d'essai sur un vrai téléphone ; accès en pente à certaines portes.

### S06-interieurs-chaleureux · 2026-12-22 · commit 6821f73
- **Backlog** : B40, B04, B05
- **Fait** : chalets, appartements, studios et bars refaits d'après l'image du propriétaire : cheminée, sapin et
  paquets, longue table dressée, vaisselier, pierre, poutres, guirlandes, bougies ; feu à ombres portées et reflets
  chauds, lueur bleue à la fenêtre la nuit. À l'intérieur, le HUD de ski disparaît et « Sortir » n'est proposé
  qu'après 0,6 s.
- **Contrôle** : cycle allégé (quota). Relecture du directeur OK, captures comparées à la référence
  (`../review/vues/S06/`). Tests du développeur : interieurs-chaleur 4/4, interieurs, sorties, hud, boot, save,
  telephone et mobile verts ; S05 et S06 rejoués ensemble : boot, java-serre, ligne-intention, interieurs, hud, 14/14. 26 appels au plus par pièce, mémoire constante sur
  10 entrées. Suite complète, `views` et `perf` non lancés.
- **Allers-retours** : 0
- **Reste / limites** : B41, B43 (pas de chalet sur téléphone), B44.

### S05-java-serre · 2026-12-22 · commit 44478a7
- **Backlog** : B35, B38, B36
- **Fait** : Java pris au plus court (`S[14]` à `S[16]`) est chronométré : ligne élargie de 2,5 m côté intérieur, bande de
  28 m et cap strict de 8°, réglages propres à Java ; le message dit « Compté depuis la banderole » quand le chrono part
  en différé ; le temps court depuis la dernière reprise à 9 km/h (plus de gain par un départ lent en biais).
- **Contrôle** : cycle allégé à la demande du propriétaire (quota). Relecture du diff par le directeur OK ; tests du
  développeur : java-serre 4/4, ligne-intention et ligne-armee 6/6, camera-depart 5/5, slalom et hud 5/5, save, boot
  et robot 9/9. 0 chrono parasite sur 612 + 375 + 4 275 trajets. Pas de QA indépendante.
- **Allers-retours** : 0
- **Reste / limites** : B42.

### Playtest · 2026-12-07 · commit ea717ca
- **Objet** : vérification de S01 à S04 (zone lente, départ, chronos), premières minutes ; ordinateur, téléphone
  paysage et portrait.
- **Résultat** : S01, S02, S03 confirmés ; S04 confirmé avec deux réserves (Java coupé serré sans chrono → B35
  précisé : la ligne n'est jamais armée ; chrono différé qui surprend → B38). B18 aggravé par le toast « Zone lente »
  et passé en P1 ; B05 étendu à l'ordinateur ; nouvelle entrée B39. B04, B06, B17, B23, B25 toujours présents.
- **Limites** : simulation sans rendu continu, chrono au pouce sur téléphone non joué, B02 non remesuré.

### S04-ligne-intention · 2026-12-07 · commit c2ba540
- **Backlog** : B32
- **Fait** : armement inchangé à 45°, mais le chrono ne part que lorsque le skieur est revenu à 30° de l'axe (20° pour
  Java) dans la bande de 12 m ; temps compté depuis la banderole si le passage s'est fait en mouvement ; fantôme
  comblé depuis la ligne. Sur 612 trajets depuis le départ du jeu : 0 chrono d'une piste non visée (30 avant).
- **Contrôle** : revue OK avec remarques (faille d'équité au départ arrêté → B36) · QA OK 12/12 (sonde joueur : Grande
  Pente 40/40 sans chrono, Java sur la ligne 35/35 et en coupant 20/20 chronométrés, Liaison Aime 2000 et Mont
  Saint-Sauveur sans chrono parasite ; 13 suites de non-régression vertes)
- **Allers-retours** : 0
- **Reste / limites** : Java coupé très serré (S[14]–S[16]) sans chrono → B35 (P1) ; affichage et tests → B37 ;
  marges de Java étroites, à vérifier au playtest.

### S03-ligne-armee · 2026-12-07 · commit 7df7a1a
- **Backlog** : B30
- **Fait** : franchir la ligne DÉPART l'arme à toute vitesse ; le chrono part dans une bande de 12 m en aval dès
  9 km/h (à ski ou en l'air), temps compté depuis le lancement ; désarmement en amont, hors bande, sur le côté, par
  téléportation (> 3 m dans le plan), remontée, motoneige ou entrée dans un bâtiment ; délai de 6 s supprimé.
- **Contrôle** : revue OK avec remarques · QA OK (ligne-armee 3/3, sonde indépendante joueur Q1–Q5, camera-depart,
  boot, hud, save, slalom, robot, economy, mobile, telephone, sorties, interieurs, zone-lente, patrol)
- **Allers-retours** : 0
- **Reste / limites** : traversée vers la Grande Pente qui lance le chrono de Java → B32 (P1) ; faux départ → B33 ;
  allocations et tests → B34 ; 6 lignes sur replat (départ arrêté : il faut « avancer ») ; pas de message « prêt ».

### S02-camera-depart · 2026-12-06 · commit (ce commit)
- **Backlog** : B16
- **Fait** : départ au point d'arrivée du Télésiège Bécoin, tourné vers la pente (caméra hors de la gare sur téléphone) ;
  chrono lancé seulement au franchissement de la ligne DÉPART (amont → aval, entre les poteaux ± 3 m, cap ≤ 45°,
  ≥ 9 km/h), ce qui laisse le temps de rejoindre la piste choisie ; ligne de Java déplacée à S[9] (référence 61 s,
  médailles 92/73/61), ancien fantôme conservé mais non rejoué ; axe de la ligne de Puy du Fou réorienté.
- **Contrôle** : arbitrages du directeur après réalisation (Java 61 s gardé, critère 16 révisé ; Puy du Fou corrigé) ·
  revue OK avec remarques · QA OK (critères 19/19 ; camera-depart, sonde indépendante, boot, hud, save, slalom, robot,
  economy, mobile, telephone, sorties, zone-lente, patrol, perf 612/365 inchangés)
- **Allers-retours** : 0 (une reprise avant contrôle)
- **Reste / limites** : franchissement consommé sans chrono → B30 (P1) ; autres remarques → B31 ; marge de 58 appels de
  dessin sur téléphone au départ (342/400) ; temps et fantôme de Bastien → B26 ; sortie de bâtiment → B22.

### S01-mira-zone-lente · 2026-12-06 · commit 9a75e57
- **Backlog** : B15
- **Fait** : zone lente limitée aux fronts de neige (rayon 39 m, index de cellules de 40 m), annonce avant l'entrée
  (pastille « Zone lente » avec distance, alerte « Ralentis ! » au-delà de la limite, hachures sur le plan), délai de
  grâce de 3 s rechargé après 5 s hors zone, un saut de plus de 40 m ou une sortie d'intérieur ; motif d'amende « Trop
  vite en zone lente ». Mira au pilote standard : 3 infractions au lieu de 11, niveau 1, aucune amende.
- **Contrôle** : revue n° 1 KO (HUD des téléphones de 760 px ou moins en paysage) → revue n° 2 OK avec remarques ·
  QA n° 2 OK (critères 15/15 ; zone-lente, hud, carte-pisteurs, patrol, mobile, boot, save, robot, slalom, telephone,
  economy, nuit, interieurs, photo, sorties, lampadaires, perf 612/365 appels inchangés)
- **Allers-retours** : 1
- **Reste / limites** : remarques de revue → B27 (aggravation possible à 667 × 375) et B28 ; échec `views` téléphone
  antérieur → B29 ; banderoles 3D → B24 ; pisteur parti d'une gare devant le joueur → B23.

### Playtest · 2026-11-30 · commit 1047a0d
- **Objet** : vérification de B01 (corrections T16c) et B08, revue de B02 à B07, premières minutes.
- **Résultat** : B01 confirmé (aucune infraction sur 6 des 8 descentes du 29/11, contre 9 à 13 ; fuite à ski possible,
  message de fuite présent, pastilles de 12 px sur téléphone), avec une réserve sur Mira (B15). B08 confirmé.
  B02, B03, B04, B05 et B07 toujours présents. 7 nouvelles entrées : B15 à B21.
- **Limites** : missions, nuit et remontées non rejouées ; rendu logiciel.
