# Mesures — tranche T11 (IK des pieds, bassin compensé, couches additives, transitions)

Rendu logiciel (SwiftShader) : temps **indicatifs**. Joueur seulement (les PNJ gardent leur squelette instancié).

## Méthode
- **Avant / après sur les mêmes images** (`anim.spec`). À chaque image, la pose est mesurée juste avant la correction,
  puis après. La mesure « avant » est bien l'animation d'avant T11 : avec l'IK coupé, sur le même parcours, elle donne
  les mêmes pieds à 0,02 mm près et les mêmes jambes à 0,5 % près (pas de patineur).
- Écart pied / neige : à la **profondeur voulue** près. En poudreuse, les skis s'enfoncent exprès de `sink`,
  perpendiculairement à la pente (soit `sink / cos(pente)` à la verticale). Un pied levé exprès (pas de patineur) est
  mesuré par rapport à sa levée. En poudreuse, seule la semelle compte, car la spatule y flotte.
- Parcours :
  - snowpark en schuss (tremplins, transitions ; le secteur n'a pas de champ de bosses), 880 images ;
  - virages alternés depuis une piste bleue, qui finit en poudreuse en bordure, avec 7 plantés de bâton ;
  - une chute et le relèvement qui suit.
- Réceptions et fins de chute comme en jeu (caméra déjà posée, pas de « téléport »).

## IK des pieds
Chaque ski est posé sur le relief mesuré sous sa spatule, sa semelle et son talon :
- il prend la pente entre spatule et talon ;
- sur neige dure, il repose sur ses points hauts ;
- en poudreuse, la chaussure est à la profondeur voulue.

L'appui spatule / talon (press) garde son inclinaison, et un pied levé exprès garde sa levée. La part commune aux deux
pieds déplace tout le corps ; seule la différence entre les deux pieds passe dans les jambes, ce qui laisse
l'allègement intact.

| Écart ski / neige | Avant T11 | Après |
|---|---|---|
| Snowpark, semelle : pire / moyen | 0,4 cm / 0,22 mm | 0,9 cm / 0,26 mm |
| Snowpark, spatule et talon : pire / moyen | 3,1 cm / 1,5 mm | 1,7 cm / 0,5 mm |
| Snowpark, ski entier (pire des trois points) | 3,1 cm | 1,7 cm |
| Virages (piste puis poudreuse) : pire / moyen | 9,1 cm / 3,1 mm | 2,0 cm / 0,47 mm |

- **Snowpark** : avant T11, la semelle suivait déjà la neige, mais pas le ski. Désormais, le ski rigide repose sur ses
  points hauts : dans un creux, la semelle peut décoller de quelques millimètres (0,9 cm au pire, contre 0,4 cm avant).
  C'est le seul chiffre qui recule.
- **Virages** : c'est là que l'IK sert le plus. Le ski change de carre et la pente varie sous la spatule et le talon.
- **Pas de patineur** (71 images de pied levé) : le pied levé est au-dessus de la neige de sa levée, à 1,8 mm près,
  jamais dedans. Le corps n'est pas déplacé pour autant (4 mm au plus).

## Bassin compensé et planté de bâton à 90 %
| | Avant T11 | Après |
|---|---|---|
| Jambe la plus tendue (hanche-cheville / longueur) | **102,9 %** (pied décroché) | 99,4 % |
| Relèvement au sommet de l'allègement, moyenne | 92,2 % | 91,9 % |
| Relèvement, maximum | 102,9 % | 99,4 % |
| Épaule du bras qui plante, moyenne / minimum | −1,122 / −1,586 rad | identiques |
| Hauteur des épaules au-dessus de la neige | 1,486 m | 1,485 m |

- Avant T11, la jambe dépassait sa longueur au sommet de l'allègement : le pied se décrochait de la jambe. Si une jambe
  ne peut plus atteindre son pied (plus de 99 % de sa longueur), le bassin descend d'autant.
- Le relèvement à 90 % de T8 est gardé (± 0,3 %). Le geste d'épaule ne change pas (README : de −0,70 à −1,59 rad).

## Couches additives
- **Regard dans le virage** (nouvelle) : la tête tourne vers l'intérieur du virage, au-delà de 4 m/s, au plus 0,35 rad.
  - Mesuré : 91,9 % des 284 images où la tête tourne, au plus 0,31 rad.
  - Elle s'ajoute aux couches déjà là : planté de bâton (T8) et respiration (T8a).

## Transitions
- Au changement d'état, l'écart du corps s'efface en ~0,3 s : fin de chute, sortie de remontée, réception. L'écart
  mesuré est celui du corps affiché, déplacé du mouvement du skieur. Seul le saut de point d'ancrage entre deux états
  s'efface, jamais le mouvement lui-même.
- **Fin de chute** : le corps sautait de **55 cm** en une image ; désormais 8,5 cm par image au plus, et tout est calme
  en 0,22 s.
- La sortie de remontée passe par le même mécanisme, mais n'est pas mesurée par le test.

## Simulation inchangée
- L'animation ne touche pas la simulation : les trajectoires sont identiques avec ou sans IK (positions relevées
  toutes les 50 images sur 4 descentes du snowpark).

## Coût et tests
- Plagne Centre, préréglage Moyen : **580 appels de dessin sur ordinateur, 348 sur tactile**, comme en T10 ; triangles
  inchangés (8,06 M / 4,02 M). L'IK fait quelques lectures du relief et mises à jour de matrices par image, pour le
  joueur seul.
- `npm test` : **44 tests au vert** (dont `anim`), les 2 tests de prototypes T3 ignorés. **Robot : 113/115 pistes,
  17 chutes, 17/17 remontées, identique à la référence** ; slalom identique.
- Vues de référence T11 : seulement des vues où le joueur figure. Sur ordinateur : `jeu-depart`,
  `joueur-trois-quarts`, `mode-photo`, `ui-carnet-missions` (la capture des autres vues d'interface a été arrêtée pour
  libérer la machine) ; sur téléphone : les vues de jeu et du joueur. T11 ne change que l'animation du joueur ; les
  autres vues sont celles de T10.
- Planche : `planche_T11_joueur.jpg` (T10 / T11, même cadrage, skieur à l'arrêt : écarts minimes, l'IK agit surtout en
  mouvement). Les vues de jeu et de mode photo sur ordinateur ne sont pas comparables : celles de T10 ont été prises
  après les mises en scène des pisteurs, avec le joueur déplacé.

## Limites
- Joueur seulement : les PNJ (squelette instancié) n'ont pas d'IK.
- Le ski est rigide. Dans un creux plus court que le ski, il repose sur spatule et talon, et la semelle décolle de
  quelques millimètres. Un ski qui fléchit demanderait un ski articulé.
- Le relief de référence est celui de la physique (`H`, ou le sol du tunnel dans un tunnel). Les pieds ne suivent
  pas un éventuel détail plus fin que la maille du relief.
- La sortie de remontée n'a pas de mesure dédiée.
