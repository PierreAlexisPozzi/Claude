# Mesures — tranche T9 (sauvegarde complète et économie)

Rendu logiciel (SwiftShader) : temps **indicatifs**. Prix et montants : ceux du jeu, **fictifs** (aucun tarif réel de
la station n'est repris), sans marque.

## Sauvegarde
- **Schéma v2**. L'étape v1 → v2 est tracée dans `valdessapins.__schema` (`steps`). Aucune donnée existante n'est
  modifiée et la base IndexedDB reste en version 1. Une sauvegarde v0 (`game.html`, localStorage) passe en v1 puis en
  v2 au premier démarrage.
- **Économie dans une clé à part** (`valdessapins.economy`). L'ancienne version, qui réécrit le carnet entier, ne peut
  pas l'effacer. Le carnet de rider, les fantômes et le réglage d'image ne changent pas.
- **Gains passés versés une seule fois**. Le registre `paid` retient ce qui a été versé : missions par identifiant,
  médaille par piste, palier par défi. Pas de double paiement au rechargement, après un import, après une remise à
  zéro des défis ni quand la valeur plus récente de l'ancienne version est reprise.
- Le porte-monnaie est créé par le jeu sur **tous les stockages** : IndexedDB, localStorage seul, ou mémoire si le
  stockage est bloqué.
- **Export / import** (carnet, onglet Achats) :
  - fichier JSON (`val-des-sapins/sauvegarde`, schéma 2) avec toutes les clés `valdessapins.*` ;
  - import vérifié (format, clés, JSON, carnet lisible ; une version plus récente est refusée) ;
  - une seule copie de secours, prise juste avant l'import, restaurable ;
  - rechargement du jeu.
- Exemple contrôlé par le test, sauvegarde de niveau 7 déjà en v1 :
  50 € de départ + 60 € (une mission) + 30 € (argent sur Mira) + 15 € (un palier de défi) = **155 €**.
  Carnet et fantômes identiques à l'octet, aucun second versement au rechargement.

## Économie
| Gain | Montant |
|---|---|
| Départ | 50 € |
| Mission terminée | 60 € |
| Médaille de chrono (bronze / argent / or, cumulé par piste) | 10 / 30 / 70 € |
| Palier de défi (1 / 2 / 3, cumulé par défi) | 15 / 45 / 105 € |

Boutiques, depuis le dialogue des commerçants (bouton **Boutique**) et des conducteurs de remontées (**Forfaits**) :

| Commerce | Articles |
|---|---|
| Location de skis (Lucie) | skis carving, all-mountain, freeride large : location pour la session (16 à 22 €) ou achat (210 à 320 €) |
| Magasin de sport (Yanis) | 5 vestes (90 à 120 €), bonnet à pompon (25 €) |
| Restaurant (Henri), boulangerie (Sophie), épicerie (Marco), boucherie (Paul), fromagerie (Jeanne) | repas : énergie, +5 à +15 % d'XP pendant 3 à 10 min de jeu |
| Souvenirs (Mireille) | 4 objets de collection |
| Conducteurs de remontées | forfait journée (45 €, session) et saison (390 €, gardé) : ouvrent Dromadaire et Colorado, sinon verrouillés par le niveau |

- **Skis** : réglages de l'objet `SKI` (pivot, flottaison, accroche) déjà utilisés par la simulation. Le matériel de
  série reprend **exactement** les réglages d'avant T9 (twin-tip double rocker : 1,3 / 0,72 / 0,93) : robot et slalom
  identiques. Une location est rendue à la fin de la session.
- **Veste et bonnet** : couleur de la veste et casque ou bonnet du personnage du joueur.
- **Énergie** : décomptée sur l'horloge du jeu. Sans repas, l'XP gagnée est exactement la même qu'avant.
- Aucun tirage aléatoire dans l'économie (ni `rnd`, ni `Math.random`).

## Interface
- Panneau **boutique** (`#shop`, même style que le carnet, sans flou sur tactile) ; onglet **Achats** du carnet ;
  récompense en euros affichée à côté de l'XP des missions.
- `hud.spec` : 17 états par format, aucun chevauchement. Les boîtes des 13 états communs restent **identiques aux
  références** de `game.html` malgré le bouton Boutique et le cinquième onglet : aucune référence n'a été modifiée.

## Module « online »
- Toujours désactivé, aucun serveur. `economy.spec` vérifie qu'aucune requête ne part hors de l'origine du jeu
  pendant le démarrage, les achats et les rechargements.

## Coût et tests
- Plagne Centre, préréglage Moyen : **580 appels de dessin sur ordinateur, 348 sur tactile**, comme en T8b (plafonds
  1 700 / 400) ; triangles inchangés (8,0 M / 4,0 M). Le panneau de boutique n'existe qu'ouvert.
- `npm test` : **44 tests au vert** (42, puis `views` lancé seul : 96 vues sur ordinateur, 27 sur téléphone) ; les 2 tests
  de prototypes T3 restent ignorés. Robot et slalom identiques à la référence.
- Planches : `planche_T9_interface.jpg`, `planche_T9_boutiques.jpg`, `planche_T9_telephone.jpg`.

## Limites
- Les locations, le forfait journée et l'énergie durent la session (ils ne sont pas sauvegardés), comme une journée
  de ski ; les achats et le forfait saison, si.
- Les effets des skis changent la glisse (accroche, flottaison, pivot) dans les bornes des réglages déjà prévus ; ils
  n'ont pas été passés au robot (qui skie avec le matériel de série).
- Pas de tenue complète (pantalon, gants) ni de snowboard pour le joueur.
