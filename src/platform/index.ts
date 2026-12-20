/**
 * Point d'entrée de la couche plateforme : l'implémentation est choisie une
 * fois, au démarrage, et le reste de l'application l'obtient par `platform()`.
 *
 * Phase 2 (PLAN-v2.md) : quand `import.meta.env.TAURI_ENV_PLATFORM` est
 * défini, `initPlatform` chargera `./tauri` par un `import()` dynamique, ce
 * qui laisse le code de bureau hors du paquet web.
 */
import type { Platform } from './types';
import { webPlatform } from './web';

let current: Platform = webPlatform;

export function platform(): Platform {
  return current;
}

/** À appeler avant le premier rendu. */
export function initPlatform(): Promise<Platform> {
  return Promise.resolve(current);
}

/** Pour les tests : remplace la plateforme et rend la précédente. */
export function setPlatform(next: Platform): Platform {
  const previous = current;
  current = next;
  return previous;
}

export type { DocumentFile, ExportRequest, Platform, RawFile, SaveResult, WindowState } from './types';
