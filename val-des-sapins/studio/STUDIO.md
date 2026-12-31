# Le studio Val des Sapins

Organisation des agents IA qui font avancer le jeu : **option B, studio resserré**. Le but : améliorer l'expérience
de jeu par cycles courts, et **savoir à tout moment ce qui a été fait, vérifié et livré**.

## Organigramme

```
Niveau 1 · Direction            Directeur du studio  (session principale, skill /studio)
                                         │
Niveau 2 · Conception           game-designer  ──── renfort : prise-en-main (accueil, UX)
                                         │
Niveau 3 · Production           developpeur          concepteur-de-missions (missions, textes, ton)
                                         │
Niveau 4 · Contrôle             relecteur-de-code    testeur-qa    testeur-de-jeu (playtest)
```

| Rôle | Agent (`.claude/agents/`) | Écrit dans `src/` ? | Livrable |
|---|---|---|---|
| Directeur du studio | session principale + skill `/studio` | non | choix du cycle, arbitrages, `JOURNAL.md` |
| Game designer | `game-designer` | non | fiche de conception `studio/specs/<id>.md` |
| Développeur | `developpeur` | **oui** | code + tests + compte rendu dans la fiche |
| Narratif et missions | `concepteur-de-missions` | oui (missions, textes) | missions + test qui les joue |
| Relecteur de code | `relecteur-de-code` | non | `studio/revues/<id>.md` |
| Testeur QA | `testeur-qa` | non | `studio/qa/<id>.md` (critères d'acceptation, non-régression) |
| Testeur de jeu | `testeur-de-jeu` | non | `review/playtest/rapport_<date>.md` + notes joueur |
| Renfort UX | `prise-en-main` | oui (HUD, conseils) | appelé par le game designer pour l'accueil |

**Règle d'or : personne ne valide son propre travail.** Les agents du niveau 4 n'ont pas les outils `Edit` : ils ne
peuvent que lire, lancer et rapporter.

## Pourquoi un « directeur » qui n'est pas un agent

Dans Claude Code, un sous-agent **ne peut pas lancer un autre sous-agent**. Seule la session principale délègue. Le
directeur est donc la session principale elle-même, guidée par la skill `/studio` (`.claude/skills/studio/SKILL.md`).
Les agents ne se parlent pas directement : ils communiquent **par fichiers** (fiche, revue, rapport QA), que le
directeur transmet à l'étape suivante. C'est aussi ce qui rend tout traçable.

## Le cycle

| # | Étape | Qui | Entrée | Sortie |
|---|---|---|---|---|
| 1 | Choisir 1 à 3 éléments du backlog | Directeur | `BACKLOG.md`, dernier playtest | ligne « en cours » dans `BACKLOG.md` |
| 2 | Concevoir | game-designer (+ prise-en-main si accueil) | élément du backlog, `VISION.md` | `specs/<id>.md` avec critères d'acceptation |
| 3 | Valider la conception | Directeur | fiche | « go » ou retour au game designer |
| 4 | Réaliser | developpeur ou concepteur-de-missions | fiche | code, tests, section « Réalisation » de la fiche |
| 5 | Contrôler, **en parallèle** | relecteur-de-code + testeur-qa | diff + fiche | `revues/<id>.md`, `qa/<id>.md` |
| 6 | Décider | Directeur | revue + QA | **OK** → étape 7 ; **KO** → étape 4 avec la liste des corrections |
| 7 | Livrer | Directeur | — | commit en français, `JOURNAL.md`, `BACKLOG.md` à jour |
| 8 | Jouer (tous les 2 ou 3 cycles) | testeur-de-jeu | build | rapport de playtest, notes joueur, nouvelles entrées du backlog |

**Escalade** : au bout de **2 allers-retours KO** sur la même fiche, le directeur s'arrête et demande l'arbitrage du
propriétaire du projet (réduire le périmètre, changer d'approche ou abandonner).

**Ce que le directeur ne fait jamais seul** : pousser, publier l'artefact ou GitHub Pages, ajouter une dépendance,
un outil payant, un compte ou un serveur, toucher au format de sauvegarde sans migration. Il le propose et attend
l'accord.

## Identifiants et fichiers

- Identifiant d'une fiche : `S<numéro>-<mot-clé>`, par exemple `S03-portes-visibles`. Il est repris partout (fiche,
  revue, QA, commit, journal).
- `VISION.md` : les piliers du jeu ; toute fiche doit dire quel pilier elle sert.
- `BACKLOG.md` : la liste priorisée ; chaque entrée a une source (playtest, plan, demande).
- `JOURNAL.md` : un bloc par cycle livré, avec les **notes joueur** (voir ci-dessous).
- `specs/`, `revues/`, `qa/` : les livrables de chaque fiche.
- Les études et mesures techniques restent dans `../review/` (inchangé).

## Notes joueur (indicateur suivi dans le temps)

À chaque playtest, le testeur de jeu note de **1 à 5**, avec une phrase de justification par note :

| Axe | Question |
|---|---|
| Plaisir | Ai-je envie de refaire une descente, une mission ? |
| Clarté | Ai-je compris quoi faire et pourquoi, sans lire le code ? |
| Difficulté | 3 = juste ; 1 = trop facile ; 5 = trop dur |
| Fluidité | Pas d'attente, de blocage ni d'à-coup (rendu logiciel : impression, pas mesure) |

Le directeur reporte ces notes dans le tableau de `JOURNAL.md` : une baisse sur un axe crée une entrée prioritaire
dans le backlog.
