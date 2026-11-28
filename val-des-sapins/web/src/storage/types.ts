/* Couche de stockage unique du jeu : progression (carnet de rider), fantômes, réglages.
   Interface asynchrone, pour pouvoir brancher plus tard une implémentation distante (module « online »)
   sans toucher au jeu. Les valeurs sont des chaînes JSON, exactement celles qu'écrivait game.html. */

export interface StorageBackend {
  /** Nom lisible, pour les tests et le diagnostic. */
  readonly name: string;
  get(key: string): Promise<StoredRecord | null>;
  set(key: string, record: StoredRecord): Promise<void>;
  remove(key: string): Promise<void>;
  /** Toutes les clés présentes (préfixe `valdessapins.` attendu). */
  keys(): Promise<string[]>;
}

export interface StoredRecord {
  value: string;
  /** Horodatage de l'écriture (ms). */
  at: number;
  /** La même valeur a bien été recopiée dans localStorage (miroir de secours). */
  mirrored?: boolean;
}

/** Clés connues du jeu. */
export const KEYS = {
  rider: 'valdessapins.rider',
  ghosts: 'valdessapins.ghosts',
  quality: 'valdessapins.quality',
  legacyChallenges: 'valdessapins.challenges',
  /** T9 : porte-monnaie, inventaire, registre des gains déjà versés (clé à part : l'ancienne version ne l'écrase pas). */
  economy: 'valdessapins.economy',
  /** T9 : copie unique de la sauvegarde faite juste avant un import (restaurable depuis le carnet). */
  backup: 'valdessapins.backup',
  schema: 'valdessapins.__schema',
} as const;

export const PREFIX = 'valdessapins.';

/** Version du schéma de sauvegarde.
 *  v1 : migration depuis localStorage (game.html) vers IndexedDB.
 *  v2 (T9) : économie dans `valdessapins.economy`, créée par le jeu au premier démarrage (gains passés versés une seule
 *  fois grâce au registre `paid`) ; aucune donnée existante n'est modifiée. La base IndexedDB reste en version 1. */
export const SCHEMA_VERSION = 2;
