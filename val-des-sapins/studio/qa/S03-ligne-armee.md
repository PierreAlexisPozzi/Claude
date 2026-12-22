# QA S03-ligne-armee

**Verdict : OK** · critères : 5/5 sondes QA et 3/3 tests du développeur passés (13 critères de la fiche couverts par `ligne-armee.spec.ts` et `camera-depart.spec.ts`)

Build : `npx vite build --outDir <scratchpad>/qa-dist`, servi par `vite preview` sur 4302, `VDS_WORKERS=1`. Code non commité.

## Critères

| N° | Critère | Vérification | Résultat | Preuve |
|---|---|---|---|---|
| 1-7, 10-13 | Départ arrêté, arrêt dans la bande, saut, délai supprimé, désarmements, travers, fantôme, sauvegarde, mesures | `tests/ligne-armee.spec.ts` (3 tests du développeur) | passé | `3 passed (48.1s)` ; critère 13 : écart arrêté − lancé = +0,21 s (50,6 contre 50,39) |
| 8, 9 | Départs lancés inchangés, aucun départ parasite au départ du jeu et aux arrivées de remontée | `camera-depart.spec.ts` | passé | `5 passed (8.3m)` |
| Q1 | Du départ du jeu à la banderole, arrêt devant, franchissement lent, accélération | sonde QA, vrai pilotage (touches haut/bas, `steerTo`), Java et Stade de slalom | passé | Java : arrêt à s = −0,91, franchi à 3,1 km/h, chrono à s = 4,05 m (9 km/h, `t` = 0). Stade : arrêt à s = −0,48, chrono à s = 3,54 m. Les deux sont dans les 12 m. |
| Q2 | Arrêt 3 s juste après la ligne | sonde QA, frein 3 s | passé | Java : arrêt à s = 0,67, `chronoArmed()` non nul à chaque pas, aucun chrono ; reprise, chrono à s = 1,96 m. Stade : arrêt à s = 1,0, chrono à s = 1,78 m. |
| Q3 | Vraie sortie de piste puis franchissement immédiat | sonde QA : chrono Java lancé, route hors piste jusqu'à l'abandon réel (toast « Chrono annulé · Java · Sortie de piste »), puis ligne du Stade | passé | Abandon à T = 17,92 s, franchissement du Stade à T = 18,58 s, soit 0,66 s après, à 21,8 km/h : chrono lancé à s = 0,03 m. Dans les 4 variantes dont le franchissement est plus tardif (2,2 à 22 s après), le chrono part aussi à s ≤ 0,03 m. Pour 3 variantes où la ligne est franchie avant l'abandon, aucun chrono ne part, conforme à la règle « chrono en cours : rien n'est armé ». |
| Q4 | Embarquement réel après armement | sonde QA : ligne de Java armée à s = 2,1, marche vers « Téléski Crêtes », embarquement réel (touche action) | passé | Armée avant la marche, `chronoArmed()` repasse à `null` en quittant la bande, `null` à l'embarquement (état `lift`), `null` après la montée, aucun chrono pendant la montée. |
| Q5 | Traversée vers une autre piste depuis le départ du jeu | sonde QA : 7 cibles (Java, Stade, Mont Saint-Sauveur, Grande Pente, Gavotte, Pavane, Pavane II) × 2 vitesses | passé, avec une remarque | Aucun chrono sur 12 cas sur 14. Voir la remarque ci-dessous. |

### Remarques

- **Q5, Grande Pente** : sur ce trajet, le skieur franchit la ligne de Java à 42° et 44° de l'axe (sous le seuil de 45°), à 12 et 23,4 km/h, `chronoArmed()` faux avant. Le chrono de Java part à s ≈ 0. C'est un franchissement valide selon la règle de S02, inchangée : ce n'est pas un effet de la bande de S03. À noter pour le testeur de jeu : une traversée à environ 45° d'une banderole peut lancer un chrono.
- **Q4** : après la remontée, le chrono de Gavotte part à s = 0, à 18,9 km/h. La gare d'arrivée est à 4 m de la ligne de Gavotte, le skieur la franchit dans l'axe : départ valide, pas un effet de la bande.
- **Q4, géométrie** : aucune gare n'est à moins de 12 m de la bande d'une ligne. La plus proche est le Téléski Crêtes, à 18,8 m de la bande de Java, et l'embarquement exige moins de 12 m. Armer puis embarquer sans quitter la bande est donc impossible. Le désarmement vient d'abord de la sortie de la bande, puis de la téléportation de l'embarquement ; l'état `lift` seul est couvert par le test du développeur (critère 5 f, état forcé).
- **Q1, Stade de slalom** (pente de 17 %) : le skieur a glissé sur la ligne pendant la seconde d'attente, sans commande. Le franchissement n'est donc pas consigné par la sonde ; `chronoArmed()` était bien vrai et le chrono est parti à 3,54 m.
- **Q3** : franchissements après l'abandon trop lents pour tester le délai de 2 s de l'ancien code, sauf la variante à 0,66 s. La sonde n'a pas établi ce que S02 faisait dans ce cas.
- La sonde a été écrite sans modifier `src/` ni les tests existants, puis supprimée (`tests/_qa_S03.spec.ts` absente ; copie dans le dossier temporaire de session).

## Non-régression

| Test | Résultat |
|---|---|
| camera-depart | `5 passed (8.3m)` |
| boot | `2 passed (58.4s)` |
| hud | `4 passed (3.7m)` |
| save | `6 passed (1.4m)` |
| slalom | `1 passed (9.3s)` |
| robot | `1 passed (13.1s)` |
| economy | `2 passed (38.0s)` |
| mobile | `1 passed (17.0s)` |
| telephone | `1 passed (34.2s)` |
| sorties | `1 passed (3.0m)` |
| interieurs | `1 passed (2.5m)` |
| zone-lente | `6 passed (3.8m)` |
| patrol | `1 passed (15.5s)` |
| ligne-armee | `3 passed (48.1s)` |

Aucun test instable. `views` non lancé (consigne). `perf` non lancé : aucun coût par pas anormal constaté (`robot` 13,1 s contre 11,9 s dans la réalisation, `slalom` 9,3 s).

## Échecs

Aucun.
