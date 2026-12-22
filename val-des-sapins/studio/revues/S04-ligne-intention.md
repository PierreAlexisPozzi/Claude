OK avec remarques

# Revue S04-ligne-intention

- **Base** : 5f31f57. **Diff relu** : `web/src/game/chronos.ts`, `web/src/game/progression.ts`, `web/tests/ligne-intention.spec.ts` (nouveau), section « Réalisation » de la fiche.
- **Hors revue** : `web/tests/_qa_S04.spec.ts` est apparu pendant la revue. C'est une sonde de la QA, pas du développeur. Elle ne doit pas partir dans le commit.
- **`npm run typecheck`** : sans erreur.
- **Suite Playwright** : non lancée (rôle de la QA).

## Ce qui a été vérifié et qui est juste

### Cap de lancement
- `startLine(p).cl = cos(chronoCap(p))` (chronos.ts:29).
- `CHRONO_CAP = { 'Java': 20 }`, défaut 30 (progression.ts:36-37). La clé `'Java'` est la même que dans `CHRONO_K0`.
- L'armement garde `inAxis` à 45° (chronos.ts:79).
- Le lancement exige `cosU ≥ cl` (chronos.ts:84). Les deux seuils (20° et 30°) sont plus stricts que 45°. Tout lancement est donc un sous-cas d'une ligne armée, conforme à la règle 2.
- `cosU` rend −2 à vitesse horizontale nulle, ce qui interdit le lancement.
- Le champ `cl` ajouté ne gêne pas la comparaison de `camera-depart.spec.ts:240`, qui porte sur x, z, ux, uz et hw.

### `chrono.t` au lancement
Ce compte est exact. Je l'ai vérifié pas à pas :
- Au pas du franchissement, `ARMED` est créé avec `t = 0`. Le bloc de mise à jour (l. 65-73) s'exécute avant la boucle d'armement et ne l'incrémente donc pas.
- À chaque pas suivant, `t += dt` tant que `fly` est vrai. Au pas du lancement, `t` contient déjà le `dt` de ce pas.
- Un chrono lancé au franchissement aurait la même valeur : `t = 0`, puis `+= dt` à chaque pas suivant (l. 96).
- Le critère 6 de la fiche (« à 1/120 s près ») est donc tenu exactement.

Cas qui pourraient fausser le compte :
- **Désarmement puis réarmement** : se réarmer impose de repasser en amont (`s < 0`, ce qui désarme) puis de refranchir. `t` repart alors de 0 à juste titre, puisque la course commence au nouveau franchissement.
- **Téléportation** (`jump`), **remontée** ou **motoneige** : désarment.
- **Plusieurs lignes** : un nouveau franchissement remplace `ARMED` et remet `t`, `recT` et `ARM_REC` à zéro (l. 80). Aucun mélange n'est possible.
- **Saut** : l'état `air` à 9 km/h ou plus garde `fly`. Le lancement se fait à la réception, une fois le skieur redressé, avec `t0`.
- **Mode photo** (`dt = 0`) : aucun effet.
- **Rechargement de la page** : rien n'est sauvegardé.

### Fantôme
- **Pas de fuite d'une ligne à l'autre.** `ARM_REC` est vidé à chaque armement (l. 80) et à chaque lancement (l. 89). Il n'est recopié que si `fly && t0 > 0`, donc pour l'armement en cours. Il est recopié élément par élément dans le tableau neuf `chrono.rec` créé par `chronoBegin`, sans partage de référence.
- **Alignement exact.** La règle d'accumulation est identique à `chronoTrack` (l. 71 et l. 153-154) :
  - `recT += dt`, puis une image si l'accumulateur passe 0,1 s ;
  - au pas du lancement, l'image de ce pas est déjà prise par le bloc `ARMED` ;
  - `chronoTrack` n'est pas appelé à ce pas (`return`), et `chrono.recT` reprend l'accumulateur.

  Le tableau obtenu est celui d'un chrono parti au franchissement.
- **Format inchangé.** Le fantôme garde quatre nombres arrondis par image : `recFrame` duplique exactement l'expression de `chronoTrack`.
- **`ghostStart` cohérent.** `chronoBegin` est inchangé et pose `it[k0] = 0`, donc `ghostStart === k0` et le fantôme reste accepté par `ghostFor`. Les `it[k0+1..]` reçoivent `t0 + dt` au premier pas, c'est-à-dire le temps réel depuis la banderole. Les écarts au fantôme et les temps intermédiaires restent donc justes.

### Généralités
- **Déterminisme** : aucun tirage aléatoire, rien de nouveau dans la génération du monde, aucun `__init_` touché.
- **Coût par pas** :
  - un `hypot` et un `vel.length()` de plus au plus ;
  - pendant un armement lancé, une écriture toutes les 0,1 s dans un tableau réutilisé ;
  - une copie d'au plus environ 40 nombres au lancement ;
  - un objet `ARMED` par armement, comme avant.

  Aucune nouvelle allocation par pas.
- **Sauvegarde et HUD** : intacts.

## Constats

### 1. Important : un départ arrêté en biais rend la prime que la règle 3 voulait supprimer
- **Fichiers** : chronos.ts:72 (`if (!flying()) ARMED.fly = false;`) et chronos.ts:85 (`t0 = fly ? ARMED.t : 0`).
- **Ce qui ne va pas.** Dès qu'un pas armé passe sous 2,5 m/s, `fly` devient définitivement faux et le lancement se fera à `t = 0`, où qu'il ait lieu dans la bande.
  - Dans S03, un départ arrêté partait dès 9 km/h à moins de 45° de `u`. La partie non comptée se faisait donc sous 9 km/h, ce que la fiche donne comme justification (« Ce n'est pas le cas de S03… »).
  - Avec S04, le skieur arrêté peut accélérer librement entre 20° et 45° (Java) ou entre 30° et 45° (autres pistes) sans lancer le chrono, puis se redresser au bout de la bande.
- **Scénario** (Java, mécanisme certain à la lecture du code ; gain probable, non mesuré) :
  1. S'arrêter juste au-dessus de la ligne, côté `w ≈ −hw + 1`. Le temps passé avant la banderole n'est jamais compté : freiner là ne coûte rien.
  2. Passer la ligne à moins de 2,5 m/s, ce qui arme la ligne avec `fly = false`.
  3. Partir à environ 30° de `u` en prenant de la vitesse. À 30°, la dérive latérale sur 12 m de `s` est de 6,9 m, ce qui tient dans `2·hw`.
  4. Se redresser sous 20° vers s ≈ 11 m. Le chrono part à 0, à plusieurs m/s.

  Près du départ du jeu, la ligne de Java se franchit lancée à seulement 12 à 23 km/h (critère 1). Les quelque 12 m gagnés valent donc probablement de l'ordre d'une à deux secondes. C'est le même ordre que les 1,7 s que la règle 3 voulait retirer.
- **Part du préexistant.** S03 permettait déjà la même manœuvre au-delà de 45°. S04 élargit nettement la fenêtre, et vers la ligne de pente.
- **Conformité.** Le code suit la lettre de la fiche (« Départ arrêté : dans tous les autres cas… `chrono.t` vaut 0 ») et la décision 2 du directeur. Ce n'est donc pas un écart du développeur mais un trou de la règle. Je ne le classe pas bloquant. Au directeur de trancher.
- **Correction suggérée** (sans la faire) : au lieu de figer `fly = false`, remettre le compte à zéro à chaque pas où le skieur n'est pas lancé (`t = 0`, `recT = 0`, `ARM_REC.length = 0`) et continuer à compter ensuite. `t0` vaut alors « le temps depuis le dernier instant sous 9 km/h » :
  - la partie non comptée se fait de nouveau sous 9 km/h, comme dans S03 ;
  - un départ arrêté dans l'axe reste à `t = 0` (attention au pas où l'on repasse à 2,5 m/s : ne pas y ajouter `dt`, sinon le critère 12 « Stade » et `ligne-armee.spec.ts` verraient `t0 = 1/120`) ;
  - un départ lancé est inchangé.

  Ajouter ensuite un test qui joue le scénario ci-dessus : arrêt, franchissement à 1 m/s, 30° imposés à vitesse croissante, puis redressement. Il vérifie que `chrono.t` au lancement vaut le temps depuis le dernier passage sous 2,5 m/s.

### 2. Remarque : l'image `j` du fantôme reste datée `(j + 1) × 0,1` s, alors que la fiche dit `k × 0,1` s
- **Fichiers** : chronos.ts:71 et 154 ; lecture à la l. 158.
- **Constat.** La convention est préexistante et l'écart est déclaré. Le fantôme comblé est exactement celui d'un chrono parti au franchissement, ce qui est le vrai invariant. Le critère 8 passe (0,97 m pour moins de 1,5 m).
- **Conséquence.** Tout fantôme est rejoué avec un décalage d'environ 0,1 s, soit 1,5 m à 55 km/h. Ce décalage n'est pas dû à S04.
- **Suggestion.** Si le directeur veut corriger la convention, en faire une entrée de backlog à part (elle touche le fantôme du moniteur et les fantômes sauvegardés).

### 3. Remarque : marges de Java très étroites, et `t0` jusqu'à 3,0 s affiché au « Départ »
- **Constat.** Ces deux écarts sont déclarés dans la fiche :
  - la marge de redressement est de 0,46 m (`S[13]`, 45 km/h, lancé à s = 11,54 m) ;
  - `t0` va jusqu'à 3,0 s, au-delà des 1,8 s annoncés.
- **Conséquence probable.** Un joueur qui coupe un peu plus serré que `S[13]` sort de la bande sans chrono et sans aucun retour à l'écran (le repère « ligne armée » est hors périmètre).
- **Suggestion.** À viser explicitement au prochain playtest, comme prévu par la décision 1. Aucune correction n'est demandée ici.

### 4. Remarque : le critère 4 n'est mesuré que sur ordinateur
- **Fichier** : ligne-intention.spec.ts:181-191.
- **Constat.** L'angle ≤ 15° du critère 4 est vérifié dans le nouveau test, en 1000 × 560 seulement, et non dans `camera-depart.spec.ts`, qui tourne sur les deux formats. L'écart est déclaré.
- **Conséquence.** Le joystick du téléphone donne le même cap (fiche, § 4). Le risque est faible.

### 5. Remarque : tests
Ce qui est bien couvert :
- Les critères 1 à 5, 8 et 9 sont joués par de vrais trajets : pilote `steerTo`, puis suiveur, avec chutes relevées.
- L'observateur `watch` relève les franchissements et les lancements en dehors du code du jeu, par un calcul indépendant de `s`, `w` et de l'angle.
- Le critère 12 impose la vitesse et le cap, comme la fiche le demande.
- Le critère 6 compare `chrono.t` au nombre de pas, à 1/120 s près.

Ce qui manque :
- **Aucun test S04 ne joue un départ arrêté suivi d'un redressement.** Il faudrait un franchissement lent, puis un lancement plusieurs pas plus tard sous le seuil. Le cas `else expect(q.t0).toBe(0)` (l. 219) n'est jamais atteint dans les trajets du critère 5, où tous les départs sont lancés.
  - Les critères 1 et 2 de S03 (`ligne-armee.spec.ts`) couvrent le départ arrêté dans l'axe, pas ce cas.
  - Voir le constat 1 pour le test à ajouter.
- **Le passage de `fly` à faux après des images déjà prises n'est pas testé.** C'est le cas d'une chute ou d'un freinage dans la bande après un franchissement lancé. Le code est juste à la lecture (pas de recopie, `ARM_REC` vidé), mais aucun test ne le prouve.

### 6. Remarque : lisibilité, mineure
- **chronos.ts:35-36.** Le commentaire de S03 dit encore `ARMED = { p, line } ou null`. Le commentaire S04 juste en dessous le complète. Ajouter `t, fly, recT` à la ligne S03 éviterait une lecture trompeuse.
- **chronos.ts:88.** Dans `if (fly && t0 > 0)`, le `fly &&` est redondant, puisque `t0 > 0` implique `fly`. C'est sans effet.
