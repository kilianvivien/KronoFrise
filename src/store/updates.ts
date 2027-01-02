/**
 * Les mises à jour de l'application de bureau — docs/updates.md, DESIGN.md §31.
 *
 * Chercher est silencieux, télécharger se demande, redémarrer se demande
 * encore : on ne coupe jamais un cours. Une recherche automatique qui échoue
 * (pas de réseau) ne dit rien ; une recherche demandée répond toujours.
 */
import { createStore } from 'zustand/vanilla';
import { platform } from '../platform';
import { UPDATES } from '../ui/strings';

export type UpdateStatus = 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'ready' | 'installing';
export interface UpdateState {
  status: UpdateStatus;
  /** la version trouvée */
  version: string | null;
  /** « Plus tard » : l'invite se tait jusqu'au prochain lancement */
  dismissed: boolean;
  error: string | null;
  /** chercher sans qu'on le demande */
  automatic: boolean;
}

const AUTOMATIC_KEY = 'kronofrise:updates-automatic';
/** Le lancement d'abord ; une fenêtre restée ouverte regarde encore, deux fois par jour. */
const FIRST_CHECK_MS = 10_000, CHECK_EVERY_MS = 12 * 60 * 60 * 1000;

function readAutomatic(): boolean {
  try { return window.localStorage.getItem(AUTOMATIC_KEY) !== 'no'; } catch { return true; }
}
export const INITIAL_UPDATES: UpdateState = { status: 'idle', version: null, dismissed: false, error: null, automatic: true };
export const updateStore = createStore<UpdateState>(() => INITIAL_UPDATES);

export function setAutomaticUpdates(automatic: boolean): void {
  try { window.localStorage.setItem(AUTOMATIC_KEY, automatic ? 'yes' : 'no'); } catch { /* vaut pour cette session */ }
  updateStore.setState({ automatic });
}

export async function checkForUpdates({ quiet = false } = {}): Promise<void> {
  const door = platform().updates, { status } = updateStore.getState();
  // Une version trouvée, ou déjà téléchargée, n'est pas oubliée pour une nouvelle recherche.
  if (door === null || (status !== 'idle' && status !== 'current')) return;
  updateStore.setState({ status: 'checking', error: null });
  try {
    const version = await door.check();
    updateStore.setState(version === null ? { status: 'current', version } : { status: 'available', version, dismissed: false });
  } catch { updateStore.setState({ status: 'idle', error: quiet ? null : UPDATES.checkFailed }); }
}

export async function downloadUpdate(): Promise<void> {
  const door = platform().updates;
  if (door === null || updateStore.getState().status !== 'available') return;
  updateStore.setState({ status: 'downloading', error: null });
  try { await door.download(); updateStore.setState({ status: 'ready', dismissed: false }); }
  catch { updateStore.setState({ status: 'available', dismissed: false, error: UPDATES.downloadFailed }); }
}

/** N'installe rien tant que la frise n'est pas enregistrée sur l'appareil. */
export async function installUpdate(save: () => Promise<boolean>): Promise<void> {
  const door = platform().updates;
  if (door === null || updateStore.getState().status !== 'ready') return;
  updateStore.setState({ status: 'installing', error: null });
  let error: string = UPDATES.installFailed;
  try {
    if (await save()) { await door.install(); return; }
    error = UPDATES.saveFailed;
  } catch { /* le message par défaut convient */ }
  updateStore.setState({ status: 'ready', dismissed: false, error });
}

/** Cherche au lancement puis de temps en temps, si l'utilisateur ne l'a pas refusé. */
export function startUpdateChecks(): () => void {
  if (platform().updates === null) return () => {};
  updateStore.setState({ automatic: readAutomatic() });
  const check = (): void => { if (updateStore.getState().automatic) void checkForUpdates({ quiet: true }); };
  const first = setTimeout(check, FIRST_CHECK_MS), next = setInterval(check, CHECK_EVERY_MS);
  return () => { clearTimeout(first); clearInterval(next); };
}
