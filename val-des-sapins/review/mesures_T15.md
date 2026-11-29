# Mesures — tranche T15, première partie (T15a : crépuscule, nuit, remontées fermées)

Rendu logiciel (SwiftShader) : temps **indicatifs**. Horaires d'ouverture : ceux du jeu (fictifs).

## Ce que couvre T15a
- **L'aspect selon l'heure** du soleil (`SKY.hour`, réglée au départ, par le mode photo ou par les tests) : crépuscule et
  nuit, ciel, ambiance, brume.
- **Les remontées fermées la nuit.**
- **Hors de T15a (T15b)** : l'horloge continue (la journée qui avance en jouant), la météo (neige, brouillard) et des
  lampadaires. Le plan les prévoit ; ils demandent un éclairage cuit plus rapide (aujourd'hui ~0,3 s par changement
  d'heure, voir plus bas).

## Avant T15a
- Mesuré en sonde à 17 h 36 (soleil à −1,8°) et à 21 h : ciel entièrement noir, neige éclairée comme à midi par la
  lumière d'ambiance (hémisphère, fixée à 0,32 quelle que soit l'heure).
- Sans cette lumière, la luminosité moyenne de la neige passe de 52 à 0,7 (sur 255) ; sans la carte d'environnement, de
  52 à 40. L'ambiance est donc ce qui compte la nuit.

## Crépuscule et nuit
- **Poids de nuit** : 0 quand le soleil est à plus de 4° au-dessus de l'horizon, 1 en dessous de −12° (fin du
  crépuscule nautique). **Bande de crépuscule** entre −12° et +4°. Les mêmes seuils servent au ciel, à l'ambiance et à
  la brume.
- **Ciel** (nuanceur du ciel) :
  - dégradé bleu nuit, plus clair à l'horizon ;
  - lueur orangée du côté du soleil couché, pendant le crépuscule ;
  - étoiles quand le soleil est à plus de 7° sous l'horizon.
- **Ambiance** : 0,32 le jour, 0,30 la nuit, avec une teinte bleutée de clair de lune (environ deux fois moins de
  lumière que le jour). La neige reste lisible : luminosité moyenne de 25 sur 255 à 21 h (sonde), au lieu de 3,6 avec
  une première teinte plus sombre, écartée.
- **Brume et fond** : bleu nuit (et lueur du couchant au crépuscule), mélangés à la couleur de l'horizon du ciel
  physique selon le poids de nuit.
- **Fenêtres** : les intérieurs des fenêtres, déjà peints (T5), ressortent d'eux-mêmes la nuit. Aucune lumière ni
  matière n'a été ajoutée.
- **De jour, rien ne change** : le poids de nuit est exactement nul au-dessus de 4°. À 10 h, l'ambiance (0,32), la brume
  (`ccd9d9`) et le fond (`9cb2b3`) gardent leurs valeurs d'avant T15, ce que vérifie `nuit.spec`.

| Heure | Soleil | Poids de nuit | Crépuscule | Ambiance | Brume |
|---|---|---|---|---|---|
| 10 h | jour | 0 | 0 | 0,32 | `ccd9d9` (inchangée) |
| 7 h 24 | +8,3° | 0 | 0 | 0,32 | ciel physique (inchangé) |
| 17 h 36 | −1,8° | 0,30 | 0,99 | 0,31 | `413a42` |
| 21 h | −36,5° | 1 | 0 | 0,30 (bleutée) | `2b3447` |

## Remontées
- Ouvertes de 8 h 45 à 17 h (horaires du jeu). Fermées : sièges, perches et cabines s'arrêtent (sauf la remontée sur
  laquelle se trouve le joueur, qui termine sa montée), et l'embarquement est refusé (« Remontée fermée · Les remontées
  ouvrent à 8 h 45 et ferment à 17 h 00 »).
- `nuit.spec` : à 21 h, la remontée ne bouge pas en 2 s et le joueur reste au pied ; à 10 h, elle tourne.

## Vues et planches
- Vues nouvelles : Plagne Centre à l'aube (7 h 24), au crépuscule (17 h 36) et de nuit (21 h), avec la même caméra que la
  vue d'ensemble du village (ordinateur et téléphone).
- **Avant / après dans les mêmes conditions** : les mêmes vues, dans le même ordre de capture, sur la version T14
  (`review/vues/T15-avant/`) et sur la version T15a (`review/vues/T15/`). Écart moyen par pixel (sur 255) :

| Vue | Ordinateur | Téléphone | Ce qui change |
|---|---|---|---|
| Vue d'ensemble (10 h) | 0 (max 0) | 0 (max 0) | rien |
| Mi-distance (10 h) | 0 (max 0) | 0 (max 0) | rien |
| Aube (7 h 24) | 0,10 | 0,10 | seulement les sièges des remontées, arrêtées avant 8 h 45 (vérifié sur l'image des écarts) |
| Crépuscule (17 h 36) | 12,0 | 11,5 | ciel (lueur du couchant au lieu du noir), brume, ambiance |
| Nuit (21 h) | 27,8 | 26,7 | ciel bleu nuit étoilé au lieu du noir, neige au clair de lune au lieu de l'éclairage de jour |

- **Garde de jour** sur les vues de T14 (départ, carnet, téléphone), avant la clôture : écart moyen 0,001 au plus. C'est
  cette garde qui a détecté le défaut du premier commit (ciel et carte d'environnement noirs, même de jour : écart
  moyen 29,6), corrigé dans `6109964` (`review/vues/T15-jour/`, version corrigée).
- Planches : `planche_T15_heures.jpg` (ordinateur), `planche_T15_telephone.jpg`.

## Coût et tests
- Plagne Centre, préréglage Moyen (`perf.spec`, 10 h) : **581 appels de dessin sur ordinateur, 349 sur tactile**,
  triangles 8,21 M / 4,15 M, comme en T14.
- Même endroit à 21 h (sonde, rendu logiciel) : **570 appels sur ordinateur, 348 sur tactile** (8,09 M / 4,15 M
  triangles), sous les plafonds (1 700 / 400). La cause de la légère baisse n'a pas été isolée.
- Changer l'heure coûte 0,18 à 0,27 s (éclairage recuit, inchangé depuis T4), d'où l'horloge continue reportée en T15b.
- Suite complète sur le commit `6109964` : **48 tests au vert, 2 ignorés** (prototypes T3), dont `nuit`. Robot 113/115
  pistes, 17 chutes, 17/17 remontées, identique à la référence ; slalom identique ; HUD : 19 états, aucun chevauchement.
- `nuit.spec` relève aussi les erreurs de compilation des nuanceurs dans la console : aucune.

## Limites
- **L'heure ne change pas en jouant** : elle reste celle du départ (ou celle choisie en mode photo). Horloge continue,
  météo et lampadaires : T15b.
- **Téléphone** : la nuit, les immeubles restent sombres. Au-delà de 110 m sur tactile (230 m sur ordinateur), les
  immeubles sont au niveau de détail lointain, qui n'a pas d'intérieurs peints (`NEAR.buildR`). Des fenêtres allumées au
  loin sont à faire avec les lampadaires.
- **Remontées fermées** : les PNJ ne consultent pas les horaires (`npcs.ts`). Ils peuvent donc continuer à rejoindre les
  files, qui s'allongent la nuit (lu dans le code, non mesuré), et ceux qui sont sur un siège à la fermeture y restent,
  immobiles. Il faudra les faire rentrer à la fermeture.
- Pas de lune ni d'ombres de nuit : la lumière de clair de lune est une ambiance uniforme.
