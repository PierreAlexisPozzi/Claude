# Mesures — tranche T13 (ragdoll et relèvement animé)

Rendu logiciel (SwiftShader) : temps **indicatifs**. Chute scriptée de `ragdoll.spec` : piste bleue, 14 m/s.

## Ragdoll (Rapier 0.19.3, Apache-2.0)
- **Visuel seulement** : la simulation de la chute (glissade, durée de 2,3 s, relèvement) ne change pas. Avec et sans
  ragdoll, la glissade est la même à la position près (écart nul) et dure le même nombre d'images.
- **11 segments** :
  - bassin, buste, tête, deux cuisses, deux jambes (chacune porte son ski), deux bras, deux avant-bras ;
  - rotules aux hanches, aux épaules, à la taille et au cou ; charnières limitées aux genoux (0 à 2,5 rad, dans le
    sens de la flexion) et aux coudes ;
  - pas de collision entre segments.
- **Sol** : relief triangulé à 1 m sur 32 m autour de la chute (pas de ragdoll dans les tunnels : la chute animée d'avant
  y sert).
- **Lien à la glissade** : un ressort horizontal, à accélération bornée à 12 m/s², tient le corps près du skieur
  simulé (au-delà de 0,3 m) ; caméra et relèvement restent donc cohérents.
- **Mise au point** :
  - le CCD classique (détection continue des collisions) freinait la jambe dont le ski touchait la neige sans tenir
    compte du genou : l'articulation s'ouvrait de 0,2 m par image. Le CCD « doux » de Rapier ne pose pas ce problème ;
  - les limites des charnières ne sont prises en compte que posées après la création (`setLimits`) ;
  - les articulations « multibody » (sans séparation possible) n'ont pas de limites dans l'API JavaScript : non retenues.

| Chute scriptée | Mesure |
|---|---|
| Pas de simulation | 138 (2,3 s à 60 Hz) |
| Écart maximal d'une articulation | 6 mm |
| Genoux | de −0,004 à 2,503 rad (limites 0 à 2,5) |
| Vitesse maximale d'un segment | 18,3 m/s (14 m/s au départ, plus la rotation de la chute) |
| Centre le plus bas au-dessus de la neige | 4 cm |
| Bassin en fin de chute | 11 cm au-dessus de la neige (couché) |
| Écart maximal au skieur simulé | 0,78 m |

## Relèvement animé
- Le corps se redresse avec la transition de T11, plus posée depuis le sol. Les membres passent de la pose du ragdoll à
  celle du jeu en 0,6 s.
- Mesuré :
  - au plus **7,3 cm de déplacement du corps par image**, hors mouvement du skieur (6,1 cm avec la chute animée d'avant) ;
  - membres revenus en 0,57 s ;
  - jambes jamais au-delà de 81 % de leur longueur pendant le relèvement.

## Chargement
- Rapier (WASM intégré) : **2,24 Mo, 842 Ko compressé**, dans un morceau à part. Il est chargé **à la première chute**
  et jamais au démarrage (aucune requête avant, vérifié par le test). Le service worker ne le met en cache qu'à ce
  moment.
- À la première chute, la chute animée d'avant sert pendant le chargement. Le ragdoll prend le relais dès la suivante.
- Chargement et compilation mesurés de 13 à 22 s en rendu logiciel, sur une machine chargée par d'autres tests (très
  indicatif).

## Coût et tests
- Plagne Centre, préréglage Moyen : **581 appels de dessin sur ordinateur, 349 sur tactile**, triangles 8,21 M / 4,15 M,
  comme en T12 : le ragdoll n'ajoute aucun objet affiché (il déplace le squelette du joueur). Les mesures internes du
  ragdoll ne sont calculées qu'en test (`RAG.probe`).
- `npm test` : **46 tests au vert** (dont `ragdoll`), les 2 tests de prototypes T3 ignorés. **Robot : 113/115 pistes,
  17 chutes, 17/17 remontées, identique à la référence** ; slalom identique ; HUD : 18 états, aucun chevauchement.
  Suite lancée en même temps que la capture des vues de T12 : temps de démarrage et d'image très indicatifs.
- Planche : `planche_T13_chute.jpg` (la même chute scriptée, caméra fixe de côté : chute animée d'avant / ragdoll ; jeu
  figé pour chaque prise). Pas de nouvelle vue de référence : le ragdoll n'apparaît qu'en chute.
- Version testée et publiée : le commit T13 avec le correctif qui réserve les mesures aux tests (même code que `4cb2c12`).

## Limites
- Le ragdoll ne heurte que le relief : ni arbres, ni bâtiments, ni barres de rail. Contre un obstacle, le corps simulé
  s'arrête ; le pantin, lui, peut le traverser.
- Joueur seulement : les PNJ n'ont pas de ragdoll.
- Pas de ragdoll dans les tunnels (la chute animée d'avant y sert).
- Rapier pèse 842 Ko compressé, téléchargé à la première chute.
