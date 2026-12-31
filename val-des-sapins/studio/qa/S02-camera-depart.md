OK — critères : 19/19

# QA S02 — un départ qui montre le skieur et la pente, sans chrono imposé

Build : `npx vite build --outDir <scratchpad>/qa-dist`, servi sur le port 4302 (arrêté ensuite). Tous les tests au premier
plan, `VDS_WEB_URL=http://localhost:4302/ VDS_WORKERS=1`. Code non commité, revu en l'état. `views` non lancé (consigne).

## Critères

Le test du développeur `tests/camera-depart.spec.ts` : `5 passed (6.2m)`. Je l'ai lu : il joue les situations (départ réel,
8 s de commandes, pilote, 10 pistes, 10 remontées avec vraie montée) et recalcule les lignes indépendamment du jeu.

| N° | Critère | Vérification | Résultat | Preuve |
|---|---|---|---|---|
| 1 | Position à moins de 0,5 m de `L.out`, cap `outYaw`, état `ski` | camera-depart (ordinateur, téléphone) ; sonde QA téléphone (`state` = ski) | passé | 2 tests de format passés |
| 2 | Caméra hors gares (1 m) et bâtiments (0,5 m) à 2 s | camera-depart ; sonde QA : distance caméra-poulies 17,8 m (téléphone) | passé | `camStation` null |
| 3 | Segment caméra-tête hors gares et bâtiments (20 points) | camera-depart | passé | `seg` = [] |
| 4 | Tête dans [−0,5 ; 0,5] | camera-depart ; sonde QA téléphone | passé | sonde : x = 0, y = −0,096, z = 0,93 (devant la caméra) |
| 5 | Pente à 30 m ≥ 2 m plus bas et dans le cadre | camera-depart ; sonde QA téléphone | passé | sonde : dénivelé 4,13 m, projection (0 ; −0,014) |
| 6 | Arrivées en remontée sur téléphone, caméra hors gares | camera-depart test 5 | passé | 10 sur 10, `camStation` null, recul 9,2 m |
| 7 | Captures à 2 s sur les deux formats | camera-depart (analyse du haut de l'image : clair et bleuté) ; ma capture : `S02-camera-depart_telephone.jpg` | passé | vue : skieur entier au centre, piste damée devant, ciel dégagé, aucune gare |
| 8 | Repli sans `outPass` / `out` | camera-depart test 3 (`spawnPose`) | passé | repli = `exit` / `exitYaw` |
| 9 | Aucun chrono en 8 s (tout droit, gauche, droite, immobile), 2 formats | camera-depart ; sonde QA (téléphone 844×390 tactile : droit, gauche, droite) | passé | tous `null` |
| 10 | Pas de chrono en biais (60°) sans franchissement voulu | camera-depart : 10 pistes × 2 signes | passé | 20 cas sur 20 sans chrono |
| 11 | Chrono au franchissement voulu, 10 pistes, `t` = 0, toast | camera-depart test 3 | passé | test passé |
| 12 | Arrivées en remontée : aucun chrono en 4 s | camera-depart test 5 | passé | `chrono` null sur 10 sur 10 |
| 13 | Détour : chrono de Java à `S[9]`, pas avant | camera-depart test 3 | passé | test passé |
| 14 | Java franchie naturellement depuis le départ (< 15 s) | camera-depart (2 formats) | passé | Java à 7,5 s, idx 9 (mesure du développeur, test passé) |
| 15 | Pas de chrono vers Pavane (8 s et pilote 20 s) | camera-depart ; sonde QA : pilote visant `S[1]` de Pavane, Morbleu, Java 8 s depuis le départ téléphone | passé | tous `null` |
| 16 | Java (révisé) : médailles [92, 73, 61], pilote < 61 s, rapport 1,0 à 1,4, carnet | camera-depart test 4 | passé | pilote 53,6 s, rapport 61 / 53,6 = 1,14 ; carnet « 1:32.0 1:13.0 1:01.0 » |
| 17 | Ancien fantôme écarté mais conservé, record intact, remplacé après descente (`it[9]` = 0), slalom intégré rejoué | camera-depart test 4 | passé | `first` 9, `storedFirst` 9, `replay` true |
| 18 | Banderole à `S[9]` (poteaux < 0,5 m de la ligne), plus de banderole à `S[3]`, dégagements ≥ 2 m | camera-depart test 3 | passé | poteaux à ±0,19 m ; obstacle 26 m, remontée 14 m, Joseph 25 m, bâtiment 0 (non proche) |
| 19 | Repère de mission « Départ · Java » à `S[9]` | camera-depart test 3 | passé | test passé |

Réserve sur 18 : dans la sortie du test, `bld: 0` pour les deux poteaux est une valeur de distance apparemment
« aucun bâtiment trouvé » ; je ne l'ai pas recontrôlé indépendamment (le test passe avec son seuil de 2 m).

### Sonde indépendante `tests/_qa_S02.spec.ts` (supprimée) : `3 passed (3.0m)`

| Situation demandée | Résultat |
|---|---|
| Départ téléphone 844×390 tactile (`pointer:coarse` vrai) | caméra (−1263,40 ; 595,56 ; 216,76), plus proche poulie de gare à 17,8 m ; skieur au centre (0 ; −0,096), pente à 30 m en (0 ; −0,014), dénivelé 4,13 m ; capture visuelle conforme (skieur entier visible, piste, ciel) |
| Aucun chrono en se dirigeant vers une autre piste depuis le départ | pilote visant `S[1]` de Pavane, Morbleu et Java (8 s) + tout droit, gauche, droite : aucun chrono (8 cas sur 8) |
| Chrono sur Puy du Fou en suivant la piste (pilote) | chrono « Puy du Fou » à idx 3 : à 2,9 s depuis `S[0]`, à 2,5 s depuis `S[1]` |
| Sortie de bâtiment en aval d'une ligne | 2 portes candidates seulement (dans 120 m en aval et 40 m de côté d'une ligne chronométrée) : poste de contrôle Colorado (amont), s = 0,5 m / w = 12,2 m de la ligne de Puy du Fou ; deux-pièces près de Mont Saint-Sauveur (s = 10,5 m). Joueur amorcé 1 m en amont, entrée, sortie, 4 s « avancer » : aucun chrono dans les 2 cas |

Limites de la sonde : seulement 2 portes remplissaient le critère de proximité, donc l'échantillon est mince ; « Stade de
slalom » n'était pas dans les noms visés (aucune sonde dédiée). Le chrono de Puy du Fou en suivant la piste est démontré
par le pilote, pas par un joueur humain.

## Non-régression

| Test | Résultat |
|---|---|
| boot (parité avec exception S02 + démarrage) | `2 passed (45.0s)` |
| hud | `4 passed (2.9m)` |
| save | `6 passed (1.0m)` |
| slalom | `1 passed (6.5s)` |
| robot | `1 passed (10.7s)` ; web 113/115 pistes, 17 chutes, 18/18 remontées (identique) |
| economy | `2 passed (28.9s)` |
| mobile | `1 passed (12.9s)` |
| telephone | `1 passed (23.7s)` |
| sorties | `1 passed (2.4m)` |
| zone-lente | `6 passed (3.1m)` |
| patrol | `1 passed (12.7s)` |
| missions | pas de fichier `missions.spec.ts` (les missions sont couvertes par `telephone` et `economy`) |
| perf | `1 passed (4.3m)` |
| views | non lancé (consigne) |

Aucun test instable observé, aucune relance nécessaire.

## Performances (perf, comparé à `review/mesures_T16.md`)

| Mesure (Plagne Centre, Moyenne) | T16 | S02 | Plafond |
|---|---|---|---|
| Appels de dessin, ordinateur | 612 | 612 | 1 700 |
| Appels de dessin, tactile | 365 | 365 | 400 |
| Triangles ordinateur / tactile | — | 8 725 412 / 4 465 042 | — |
| Prêt (readyMs) ordinateur / tactile | — | 5,9 s / 4,9 s | — |

Qualités Ultra : 655 (ordinateur) et 528 (tactile) appels, sans plafond dans ce test ; frame médiane 16–18 ms.
Inchangé par rapport à T16 comme annoncé. Point à noter (déjà signalé par le développeur) : au point de départ lui-même, le
téléphone dessine 342 appels (marge de 58 sous 400), mesure du test camera-depart ; non remesurée par moi hors de ce test.

## Échecs

Aucun.
