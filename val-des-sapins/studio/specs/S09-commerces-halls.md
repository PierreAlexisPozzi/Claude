# S09-commerces-halls : des commerces et des halls à la hauteur des chalets

- **Backlog** : B41 (demande du propriétaire, 22/12/2026) · **Pilier** : P2, P5 · **Taille** : L
- **Statut** : lots 1 et 2 acceptés par le directeur ; lot 3 en cours

## Problème joueur
S06 a refait chalets, appartements, studios et bars. Les autres pièces datent de T16
(`review/vues/T16/ordinateur/interieur-*.jpg`) : boîtes à arêtes vives, murs et plafonds gris unis, lumière à plat,
comptoirs vides. Passer d'un bar chaleureux à ces pièces casse l'illusion.

Défauts relevés sur les captures : hall gris et presque vide ; béton des murs et de l'escalier étiré en rayures ; skis et
vestes réduits à des planches de couleur ; comptoirs en « papier froissé » ; pains et souvenirs tous identiques ; office
de tourisme blanc, plan des pistes illisible.

## État actuel
`rooms.ts` : `hall`, `skiroom`, `control`, `controlG`, `skishop`, `food` (épicerie, boucherie, fromagerie, boulangerie),
`boutique` (souvenirs, pharmacie), `office` (agence, banque, office de tourisme, laverie). À réutiliser : `room-kit.ts`,
`room-decor.ts`, l'éclairage `R.cosy` (`interiors.ts` `cosyLight`, `COSY_LOOK`).

## Comportement attendu
**Une ambiance par famille**, avec les matières, les arêtes arrondies et les ombres de S06. Tout ne doit pas devenir une
salle au coin du feu.

| Famille | Pièces | Ambiance |
|---|---|---|
| A. Montagne chaleureuse | location de skis, boulangerie, fromagerie, boucherie, épicerie, souvenirs | bois, enduit, poutres ou lambris, suspensions chaudes, guirlande discrète en vitrine |
| B. Accueil soigné | hall, office de tourisme, agence, banque | dalles, bois clair, assises, lumière chaude mais plus claire, grand plan des pistes lisible |
| C. Clair et pratique | pharmacie, laverie, local à skis | propre et plus lumineux, blanc légèrement chaud, matières crédibles |
| D. Technique | postes de contrôle et de commande | lampe de bureau, écrans comme points forts, dehors bien visible ; pas de décor de fête |

**Une pièce maîtresse par lieu, visible dès l'apparition :**
- **Location de skis** : mur de skis avec spatules, fixations et décors variés ; vestes en forme de vestes ; établi.
- **Boulangerie** : vitrine éclairée de viennoiseries, tartes et pains différents, four ou panetière au fond.
- **Fromagerie, boucherie** : meules entamées ; jambons et saucissons suspendus.
- **Épicerie** : rayons variés, cagettes, vin et produits de Savoie. **Souvenirs** : luges, cloches, peluches, boules à neige.
- **Hall** : coin d'attente (fauteuils, tapis, petit sapin), boîtes aux lettres, ascenseur, escalier sans rayures.
- **Office de tourisme** : plan des pistes tiré des vraies données du jeu, présentoir de dépliants, comptoir bois.
- **Local à skis** : râteliers avec les mêmes skis, chaussures qui sèchent, banc, fartage.
- **Banque, agence, pharmacie, laverie** : finition commune et un ou deux détails propres ; pas davantage.

**Conservé** : dimensions, portes, actions (« Appeler… au comptoir », arrêt de la remontée), écrans, noms des lieux.
Aucune marque réelle.

## Ordre de réalisation (coupe possible après chaque lot)
1. Location de skis, boulangerie, hall, office de tourisme. 2. Fromagerie, boucherie, épicerie, souvenirs, local à skis.
3. Postes, banque, agence, pharmacie, laverie. Un lot non fini n'est pas livré à moitié : il retourne au backlog.

## Hors périmètre
Personnages dans les pièces, achats ou nouvelles actions, chalets, appartements, studios et bars (→ B44).

## Critères d'acceptation
1. Captures à l'apparition, sans bouger, de jour (11 h) et de nuit (21 h), 1600 × 1067, des 4 pièces du lot 1 et d'au
   moins une par famille ; 2 en 844 × 390. Pièce maîtresse visible, aucun objet réduit à un simple pavé coloré au
   premier plan, aucune texture étirée.
2. À côté de `review/vues/S06/bar-nuit.jpg`, le directeur juge la qualité comparable, chaque famille gardant son caractère.
3. Même type, deux graines différentes : pièces distinguables (au moins couleurs, côté et garnissage).
4. `checkRoom` sur toutes les portes : aucun échec, sol accessible ≥ 0,45, mêmes actions qu'avant.
5. Appels à l'intérieur ≤ 120 sur ordinateur (Moyenne, ombres comprises) et ≤ 90 sur tactile ; triangles ≤ 600 000 et
   ≤ 250 000 ; construction ≤ 400 ms ; aucun programme compilé à l'entrée.
6. Mémoire : aucune croissance après la 2ᵉ entrée, sur 6 entrées et sorties, pour 4 types.
7. Postes : écrans lisibles, arrêt et relance de la remontée inchangés, extérieur visible de jour comme de nuit.
8. Chalet, appartement, studio et bar : signatures de `checkRoom` inchangées.

## Non-régression
`interieurs`, `interieurs-chaleur`, `shops`, `boot`, `save`, `telephone`. Nouveau test `tests/commerces.spec.ts`, découpé en
tests de quelques minutes. Aucune sauvegarde, dépendance ni téléchargement, aucun tirage du générateur partagé.

## Réalisation

### Lot 1 : location de skis, boulangerie, hall, office de tourisme (22/12/2026)
55 portes changent : 30 locations de skis, 2 boulangeries, 16 halls, 7 offices. Lots 2 et 3 non commencés.

| # | Critère | Résultat (lot 1) |
|---|---|---|
| 1 | Captures à l'apparition | 4 pièces à 11 h et 21 h, 5 variantes, 2 en 844 × 390 : `review/vues/S09/`. Pièce maîtresse visible sans bouger partout |
| 2 | Qualité S06 | À juger par le directeur ; écarts relevés plus bas |
| 3 | Deux graines distinguables | Tenu sur les 6 premières portes de chaque type (2 pour la boulangerie) : couleurs et garnissage diffèrent pour chaque paire, les deux côtés existent dans chaque type |
| 4 | `checkRoom` | 348 portes, 0 échec, sol accessible ≥ 0,95 ; types, dimensions, actions et écrans identiques à fbf5df6 |
| 5 | Coûts | Voir le tableau suivant |
| 6 | Mémoire | 6 entrées et sorties des 4 types : aucune croissance |
| 7 | Postes | Lot 3. Code non touché, test `interieurs` vert |
| 8 | Pièces de S06 | Signatures des chalets, appartements, studios et bars identiques |

Critère 5, pire des portes mesurées (4 par type, 2 boulangeries), à 21 h :

| | Appels à l'entrée, ombres comprises (ordinateur, Moyenne ; plafond 120) | Triangles (600 000) | Appels (tactile ; 90) | Triangles (250 000) | Construction : meilleure de deux entrées / première, ordinateur (400 ms) |
|---|---|---|---|---|---|
| Location de skis | 109 | 383 774 | 25 | 209 372 | 57 / 232 ms |
| Boulangerie | 98 | 273 162 | 26 | 161 050 | 35 / 89 ms |
| Hall | 81 | 164 224 | 21 | 98 068 | 16 / 21 ms |
| Office de tourisme | 73 | 116 894 | 19 | 101 768 | 10 / 19 ms |

Aucun programme compilé à l'entrée après préchauffage.

### Fichiers
- `web/src/game/shop-kit.ts` (nouveau) : formes (skis, fixations, chaussures, vestes, casques, pains, tartes, paniers, lampes),
  matières et planches imprimées (enseignes, affiches, étiquettes, dépliants).
- `web/src/game/shop-decor.ts` (nouveau) : aides communes pour les lots 2 et 3 (lambris, dalles, plafond, comptoir, étagères,
  vitrine, caisse, enseignes, suspensions, portants, paniers).
- `web/src/game/pistes-plan.ts` (nouveau) : plan mural et maquette en relief, tirés du terrain, des pistes, des remontées, des
  arbres et des villages du jeu.
- `rooms.ts` : `hall` et `skishop` refaits, `bakery` et `tourist` ajoutés, `shopShell` accepte des cadres et des appuis de bois.
- `room-kit.ts` : fonctions exportées, teintes par sommet. `interiors.ts` : ambiances `MOODS` (« boutique », « accueil »).
- `web/tests/commerces.spec.ts`, `web/tests/baselines/commerces.json` (relevé sur fbf5df6 en Moyenne).

### Choix à connaître
- **Plan des pistes** : 55 pistes et 18 remontées annoncées d'après les données ; 44 noms écrits, les autres faute de place ou
  parce que ce sont des raccords. Il est peint une seule fois, au préchauffage devant la première porte (0,1 à 0,3 s de plus).
- **Deux défauts trouvés par le nouveau test et corrigés** : les locations de skis dont la graine dépasse 2^31 plantaient ; le
  plan restait vide si l'on entrait dans l'office avant le préchauffage.
- **Temps de construction** : le test retient la meilleure de deux entrées par porte. Avec trois processus en parallèle, la
  toute première location de skis est montée à 434 ms dans le test et à 555 ms pendant les captures. Remesuré par le
  directeur, seul sur la machine, deux passages : première entrée à 195 et 226 ms au plus. Critère tenu.

### Tests
Build de production sur le port 4311, code de jeu final, jusqu'à trois processus en parallèle :

```
commerces             6 passed (15.0m)
interieurs            1 passed (4.9m)
interieurs-chaleur    4 passed (23.3m)
shops                 1 passed (14.9s)
boot                  2 passed (1.6m)
npm run typecheck     sans erreur
```

`commerces` avait d'abord échoué sur ce même code (434 ms ci-dessus) : c'est la mesure du test qui a changé ensuite, pas le
jeu. Sur fbf5df6, 2 tests sur 6 échouent (variantes, plan) ; les autres vérifient des plafonds et des invariants déjà tenus.
Contrôle hors test : dix pièces non traitées ou de S06 (poste, local à skis, boutique, deux commerces de bouche, banque ou
agence, bar, chalet, deux-pièces, studio) donnent une image identique au pixel près entre fbf5df6 et le lot 1.
`save`, `telephone`, `perf` et la suite complète n'ont pas été lancés.

### Limites connues
- Hall : c'est la pièce la plus en retrait de S06. Le sol est large et peu garni, et le cœur sombre du sapin (repris de S06)
  se voit de jour.
- De jour, les pièces sont plus plates que de nuit, et l'ardoise de la boulangerie tire vers le gris.
- Office : le présentoir masque le bord droit du plan ; les petits noms se lisent en s'approchant, pas depuis l'entrée.
- Boulangerie : une suspension cache le bord de l'enseigne ; l'étiquette « Tarte myrtille » couvre un plateau de tartes variées.
- Location de skis : reflets vifs sur quelques fixations la nuit.
- Rien n'a été essayé sur un vrai téléphone ; les coûts tactiles viennent d'une page tactile simulée en qualité Basse.

### Lot 2 : fromagerie, boucherie, épicerie, souvenirs, local à skis (22/12/2026)
48 portes changent : 2 fromageries, 4 épiceries, 2 boutiques de souvenirs, 40 locaux à skis. **La boucherie est faite, mais
aucune porte du monde n'y mène** (c'était déjà le cas avant ce lot) : elle est capturée et testée derrière des portes
fictives, avec les graines des studios. Aucun joueur ne la verra tant qu'un commerce de ce type n'est pas placé.

| # | Critère | Résultat (lot 2) |
|---|---|---|
| 1 | Captures à l'apparition | 5 pièces à 11 h et 21 h, une variante chacune, une en 844 × 390 chacune ; boulangerie et hall refaits |
| 2 | Qualité S06 | À juger par le directeur ; écarts relevés plus bas |
| 3 | Deux graines distinguables | Tenu : couleurs (écart ≥ 0,069) et garnissage diffèrent pour chaque paire, les deux côtés existent dans chaque type |
| 4 | `checkRoom` | 348 portes et 12 portes fictives de boucherie : 0 échec, sol accessible ≥ 0,95 ; dimensions, actions, écrans inchangés |
| 5 | Coûts | Voir le tableau suivant ; aucun programme compilé à l'entrée |
| 6 | Mémoire | 6 entrées et sorties des 9 lieux : aucune croissance |
| 7 | Postes | Lot 3, code non touché |
| 8 | Pièces de S06 | Signatures identiques (chalet, appartement, studio, bar) |

Critère 5, pire des portes mesurées (4 au plus par type), `commerces` lancé seul sur la machine :

| | Appels à l'entrée, ombres comprises (120) | Triangles (600 000) | Appels tactile (90) | Triangles tactile (250 000) | Première entrée, ordinateur / tactile (400 ms) |
|---|---|---|---|---|---|
| Fromagerie | 90 | 229 906 | 24 | 137 046 | 38 / 32 ms |
| Boucherie | 110 | 242 674 | 26 | 160 900 | 53 / 47 ms |
| Épicerie | 102 | 475 268 | 24 | 228 514 | 48 / 25 ms |
| Souvenirs | 80 | 329 308 | 20 | 158 624 | 114 / 77 ms |
| Local à skis | 86 | 151 102 | 20 | 87 202 | 13 / 16 ms |
| Hall (retouché) | 88 | 203 664 | 22 | 120 438 | 15 / 10 ms |

Ces premières entrées suivent celles du lot 1 dans la même page. Première pièce ouverte après le chargement, avec trois
captures en parallèle : jusqu'à 372 ms (épicerie).

**Plans** : fromagerie, étal d'ardoise et cave voûtée garnie de meules, meule entamée sur un tonneau ; boucherie, faïence et
damier, barre de jambons et de saucissons, vitrine le long du mur, billot ; épicerie, mur de rayons, étal de huit cagettes,
casier à vins ; souvenirs, présentoir rond de boules à neige, luges, cloches, peluches ; local à skis, râteliers, séchoir,
banc, établi de fartage.

**Retouches du lot 1** : hall, tapis de passage et valises au premier plan, cœur du sapin plus mince et garni (paramètre
facultatif de `xtree`, S06 inchangé) ; boulangerie, suspensions remontées au-dessus de l'enseigne, étiquette « Tartes aux fruits ».

**Fichiers** : `web/src/game/shop-goods.ts` (nouveau : marchandises, étiquettes), `shop-stands.ts` (nouveau : meubles et étals) ;
`rooms.ts` (cinq pièces, retouches, anciennes aides devenues inutiles retirées), `shop-kit.ts` (planche d'imprimés portée à
1024 × 2048), `room-decor.ts` (deux paramètres facultatifs), `interiors.ts` (ambiance « pratique ») ;
`web/tests/commerces.spec.ts` (neuf lieux, portes fictives pour un lieu absent). Référence `commerces.json` inchangée : elle
couvrait déjà toutes les portes.

**Tests** (build de production, port 4311, code final) :

```
commerces             6 passed (20.9m)
interieurs            1 passed (4.5m)
interieurs-chaleur    4 passed (19.3m)
shops                 1 passed (9.5s)
boot                  2 passed (1.2m)
npm run typecheck     sans erreur
```

Un premier passage de `commerces` avait échoué : l'épicerie montait à 286 658 triangles sur tactile. Bouteilles allégées sur
tactile, plafond inchangé. `save`, `telephone`, `perf` et la suite complète n'ont pas été lancés, ni les nouveaux cas du test
sur le code du lot 1.

**Limites du lot 2**
- Boucherie : sans porte dans le monde, voir plus haut.
- De jour, les pièces restent plus plates que de nuit, et les ardoises tirent vers le gris, comme au lot 1.
- Local à skis : le plafond est encore un peu brûlé au-dessus des lampes la nuit, et gris clair de jour.
- Épicerie : reflets vifs sur une tresse d'ail et un saucisson ; étiquettes de prix illisibles depuis l'entrée ; deux cagettes
  peuvent porter le même produit.
- Fromagerie : boilles à lait assez nues au premier plan.
- Téléphone : à l'apparition, le joystick couvre une partie des vestes (local) et des cartes postales (souvenirs).
- Rien n'a été essayé sur un vrai téléphone.

**Contrôle du directeur (lot 2)** : critère 2 tenu, les cinq pièces sont au niveau du bar de S06 (le local à skis reste le plus
clair, c'est voulu). Première pièce ouverte après le chargement, seul sur la machine :

| | Ordinateur | Tactile |
|---|---|---|
| Épicerie | 232 ms | 156 ms |
| Fromagerie | 183 ms | 178 ms |
| Souvenirs | 263, 265, 294 et 304 ms, **425 ms une fois** | 278 ms |

Le plafond de 400 ms est donc tenu en régime normal, avec une marge mince aux souvenirs (peluches à poils et planche
d'imprimés). `commerces` ne voit pas ce cas : il ouvre cette pièce après d'autres.
