OK

# QA S04-ligne-intention

Verdict : **OK**, critères : 12/12. Une réserve de jeu à transmettre (Java, coupe très serrée, voir « Observations »).

Build : `npx vite build --outDir <scratchpad>/qa-dist`, servi sur le port 4302 (arrêté à la fin). Tests lancés au premier plan, `VDS_WORKERS=1`. Code non commité. Sonde `tests/_qa_S04.spec.ts` écrite, lancée, supprimée (aucun `_qa*` ne reste).

## Critères d'acceptation
Test du développeur : `tests/ligne-intention.spec.ts` : `3 passed (1.3m)`. Il joue les situations depuis le départ du jeu (steerTo, suiveur de piste, pas de simulation) et mesure ; il prouve les critères.

| N° | Critère | Vérification | Résultat | Preuve |
|---|---|---|---|---|
| 1 | Q5 : Grande Pente S[30] à 20 et 45 km/h, aucun chrono | ligne-intention + ma sonde | passé | Java franchie à 43,7° et 43,9°, w 0,76 / 0,72, `chronoArmed()`=Java au franchissement, null à la sortie par le côté, `starts: []` |
| 2 | Aucun chrono d'une autre piste (612 trajets) | ligne-intention | passé | « trajets 612 en 28 s », chronos d'une autre piste `[]`; non voulus : Java 29 (min 23,1°, marge 3,1° sur 20°), Stade 2 (min 42,3°). Java min ≥ 22° : ok |
| 3 | Mont Saint-Sauveur puis École | ligne-intention + sonde | passé | 6 franchissements de l'École (≈ 41° à 61 km/h), `starts: []` ; sonde : 18 trajets, 0 chrono |
| 4 | Java depuis le départ, S[7] | ligne-intention | passé | franchissement à 10,2°, s = 0,002, w = −1,88, idx 9, t0 = 0 |
| 5 | Java en coupant S[10] à S[13], 20 et 45 | ligne-intention + sonde | passé | lancement à 19,3° à 19,9°, s de 0,03 à 11,54 m, |w| ≤ 4,3 ; franchissement jusqu'à 32,9° |
| 6 | Équité du départ lancé en biais | ligne-intention | passé | `chrono.t` = pas/120, `it[9]`=0, toast « Départ · Java » au pas (7 cas) |
| 7 | Départs arrêtés S03 | ligne-armee (inchangé) | passé | `3 passed (56.3s)` |
| 8 | Fantôme d'un départ en biais | ligne-intention | passé | `ghostStart` 9, 502 images pour t = 50,28 s, image 13 à 0,97 m du lancement, `ghostFor(Java)` renvoyé |
| 9 | 10 pistes depuis S[1] | ligne-intention | passé | 20 départs au pas du franchissement, t0 = 0 ; angle max 21,3° (≤ 30°), Java 13,5° (≤ 20°) |
| 10 | Pas de départ en travers | camera-depart + ligne-armee | passé | voir non-régression |
| 11 | Départ du jeu, arrivées de remontée | camera-depart | passé | `5 passed (7.8m)` |
| 12 | Seuils dans le code | ligne-intention | passé | Java 20°, 9 autres 30° ; armé à 1 m/s puis 25° à 15 km/h : Java aucun chrono en 241 pas dans la bande, Stade chrono au premier pas |

### Sonde indépendante (commandes du joueur : gauche, droite, avancer, freiner ; mon propre pilote, pas `steerTo`)
Tous les trajets partent du départ du jeu (Télésiège Bécoin).

| Cas demandé | Trajets | Résultat |
|---|---|---|
| Grande Pente S[30] à S[75] (pas de 5), 12/20/30/45 km/h, 50 s + 6 s | 40 | **0 chrono** (de n'importe quelle piste) |
| Java sur la ligne, S[1], S[4] à S[9], 20 à 65 km/h | 35 | chrono de Java à chaque fois, au pas du franchissement : t0 = 0, s 0 à 0,04 m, angle 4,5° à 16°, 12 à 23 km/h (voir remarque 12 km/h) |
| Java en coupant S[10] à S[13] | 20 | chrono de Java à chaque fois. t0 de 0 à 3,05 s ; angle au lancement 18,7° à 19,9° ; distance de lancement s = 0,85 à 11,4 m (S[13] à 45 km/h : 11,40 m, à 20 km/h : 10,35 m) |
| Liaison Aime 2000, un échantillon sur dix, 4 vitesses | 48 | **0 chrono**, dont aucun chrono du Stade |
| Mont Saint-Sauveur S[50] à S[75], 30/45/65 km/h, suivi 25 s | 18 | **0 chrono**, dont aucun de l'École Aime 2000 |
| 5 pistes (Gavotte, Puy du Fou, Émile Allais, Crête-Côte, Snowpark), départ arrêté à 3 m puis avancer, et départ lancé depuis S[1] | 10 | chrono à chaque fois, t0 = 0, s ≤ 0,35 m. Arrêté : 9,1 à 15 km/h. Lancé : angle 0,4° à 21,8° |

Valeur affichée au « Départ » : pour un départ en biais (S[13], 20 km/h) `chrono.t` = 3,06 s ; le HUD `#chrono` affiche `0:00.0` à l'image du lancement, puis `0:03.1` quelques images plus tard (3e relevé après 7 images). Le HUD n'a donc pas affiché la valeur t0 immédiatement dans ma lecture ; à confirmer à l'œil si la fiche exige l'affichage direct (le test développeur ne le vérifie pas).

## Non-régression
| Test | Résultat |
|---|---|
| ligne-armee | `3 passed (56.3s)` |
| camera-depart | `5 passed (7.8m)` |
| boot | `2 passed (56.8s)` |
| hud | `4 passed (3.7m)` |
| save | `6 passed (1.4m)` |
| slalom | `1 passed (8.8s)` |
| robot | `1 passed (13.8s)` |
| economy | `2 passed (38.1s)` |
| mobile | `1 passed (17.1s)` |
| telephone | `1 passed (30.5s)` |
| sorties | `1 passed (2.9m)` (un premier essai coupé par mon délai de 110 s, relancé sans limite) |
| zone-lente | `6 passed (3.9m)` (idem) |
| patrol | `1 passed (16.1s)` |

Aucun test instable. `views` et `perf` non lancés (consigne).

## Observations (pas d'échec)
1. **Perte de chrono Java si on coupe plus serré que S[13].** Visée de S[14] à S[16] depuis le départ, 12 à 65 km/h : aucun chrono de Java en 25 s (15 trajets sur 15). Diagnostic : franchissement à 21° à 24,5° (w −9,8 à −11,3), puis angle minimal dans la bande 23,5° (S[14], 20 km/h), 23,7° (S[14], 45), 20,7° (S[16], 45) : jamais ≤ 20° dans les 12 m, ligne désarmée. Un skieur qui vise S[14] ou plus loin est dans la limite que la réalisation signale (marge de 0,46 m pour S[13] à 45 km/h ; ici 1 à 3 pas d'échantillon plus loin). C'est un départ probablement voulu perdu, que le directeur a accepté en principe (décision 1) ; à surveiller au playtest.
2. **t0 jusqu'à 3,06 s** à l'affichage du départ pour S[13] à 20 km/h (confirme l'écart annoncé de la réalisation).
3. **Plafond 12 km/h, S[1] et S[4] à S[7]** : dans le premier relevé (suivi 8 s), pas de chrono, car le skieur reste à 7 à 9 km/h dans la bande. En rejouant 25 s, le chrono de Java part (arrêté, comportement S03, sans lien avec S04). Pas une perte.
4. Aucun départ voulu perdu sur les autres pistes testées.
