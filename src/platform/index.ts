/**
 * Point d'entrée de la couche plateforme : l'implémentation est choisie une
 * fois, au démarrage, et le reste de l'application l'obtient par `platform()`.
 *
 * `__DESKTOP__` est remplacé à la construction (vite.config.ts) : dans le
 * paquet web la branche disparaît, et `./tauri` avec elle.
 */
import type { Platform } from './types';
import { webPlatform } from './web';

let current: Platform = webPlatform;

export function platform(): Platform {
  return current;
}

/** À appeler avant le premier rendu. */
export async function initPlatform(): Promise<Platform> {
  if (__DESKTOP__ !== false) current = await (await import('./tauri')).startDesktop(__DESKTOP__);
  return current;
}

/** Pour les tests : remplace la plateforme et rend la précédente. */
export function setPlatform(next: Platform): Platform {
  const previous = current;
  current = next;
  return previous;
}

export type { AgentAccess, AgentDoor, Answer, DocumentFile, ExportRequest, MenuItemState, Platform, Question, RawFile, SaveResult, UpdateDoor, WindowState } from './types';
