# Mesures — tranche T14 (missions en chaîne et téléphone)

Rendu logiciel (SwiftShader) : temps **indicatifs**. Textes et missions : ceux du jeu (fictifs, sans marque).

## Missions en chaîne
Trois suites, ouvertes par la réussite de la mission précédente :

| Suite | Après | Commerçant | Contenu |
|---|---|---|---|
| Livraison du soir | Ravitaillement du Belvédère | Marco | prendre la tomme chez Henri, puis livrer le restaurant ; temps limité (15 min à La Plagne) |
| Une part pour le sommet | Beaufort d'alpage | Jeanne | chercher une part chez Joseph, la monter à Élodie au sommet |
| La Grande Pente, en or | La Grande Pente | René | descendre la piste sous le temps d'or |

- La suite est proposée **au comptoir** (marqueur « ! » au-dessus du commerçant) et **par téléphone** : le commerçant
  appelle dès que la première mission est réussie, et on peut accepter depuis le téléphone.
- Le carnet annonce les suites encore fermées (« Suite », après « … »).
- La liste d'origine des missions (comparée à `game.html` par `boot.spec`) ne change pas : les suites sont à part. Elles
  rapportent comme les autres (XP, 60 €, registre `paid` de T9).

## Échec et relance
- Après un échec (temps écoulé, abandon, motoneige ou retour à une remontée pendant une livraison), le téléphone
  propose de **réessayer à l'étape ratée**, avec le temps remis au plein. On peut aussi retourner voir le commerçant,
  comme avant.
- La relance est gardée dans la sauvegarde (`RIDER.retry`). Elle disparaît dès qu'une mission démarre.

## Téléphone (plaque du HUD)
- La plaque est dans la colonne de gauche, sous le suivi de mission, et c'est `stackHud` qui la place : elle ne chevauche
  rien. Elle montre l'appelant, le message, les actions (Accepter, Réessayer, Fermer) et le nombre d'autres messages
  (3 gardés).
- Touche T pour l'ouvrir et la refermer (P reste le mode photo), bouton Fermer sur la plaque.
- Elle reste cachée tant qu'aucun message n'est arrivé : les états du HUD comparés à `game.html` ne changent pas (pas
  de bouton ni de ligne d'aide en plus).

## Contrôles
- `telephone.spec` :
  - Marco : réussite de sa mission, appel de la suite, acceptation au téléphone (15 min) ;
  - étape chez Henri, puis échec à la seconde étape : « On recommence … à l'étape 2 sur 2 ? » ;
  - relance à l'étape 2, temps remis à 15 min ;
  - suites fermées annoncées au carnet ;
  - fermeture, puis réouverture (2 messages gardés) ;
  - nouvel échec, sauvegarde vidée sur disque, rechargement : la relance est reproposée (« à l'étape 2 sur 2 »).
- `hud.spec` : nouvel état « téléphone » (relance proposée, avec la vigilance des pisteurs affichée). **19 états,
  aucun chevauchement** sur ordinateur (1000×560), téléphone portrait (390×844) et téléphone paysage (844×390) ; les
  boîtes des états d'origine restent identiques à `game.html`.

## Coût et tests
- Plagne Centre, préréglage Moyen : **581 appels de dessin sur ordinateur, 349 sur tactile**, triangles 8,21 M / 4,15 M,
  comme en T13 : la plaque du téléphone est du HTML, cachée tant qu'aucun message n'arrive.
- Suite complète sur le commit `51ee20d` : **46 tests au vert, 1 en échec** (`photo` : la touche P, celle du mode photo
  depuis T7, avait été donnée au téléphone et rendait le mode photo inaccessible). Robot 113/115 pistes, 17 chutes,
  identique à la référence ; slalom identique.
- Correctif (`d6dd78f`, téléphone sur la touche T), puis les 8 tests concernés relancés sur la version corrigée,
  **tous au vert** : `photo`, `telephone`, `hud` (3 formats, 19 états), `mobile`, `boot` (2).
- Planches : `planche_T14_telephone.jpg` (vue nouvelle, ordinateur et téléphone), `planche_T14_carnet.jpg` (carnet T11 /
  T14, mêmes conditions de capture).

## Limites
- Sur tactile, la plaque s'ouvre à chaque message mais ne peut pas être rouverte une fois fermée : il n'y a pas de bouton
  dans la barre du bas, dont les boîtes sont comparées à `game.html`. On le corrigera en revoyant cette barre.
- Trois suites seulement, une par chaîne. Les étapes reprennent les types existants (aller à, parler à, chrono).
- Sur le téléphone tenu en paysage, la plaque masque une partie du bandeau d'entrée sur une piste (nom de la piste, affiché
  quelques secondes), qui n'est pas dans le contrôle de chevauchement.
