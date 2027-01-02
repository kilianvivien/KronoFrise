import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPlatform, type Platform, type UpdateDoor } from '../platform';
import { createMemoryPlatform } from '../platform/memory';
import { UPDATES } from '../ui/strings';
import { checkForUpdates, downloadUpdate, INITIAL_UPDATES, installUpdate, setAutomaticUpdates, startUpdateChecks, updateStore } from './updates';

let previous: Platform;
const door = { check: vi.fn<UpdateDoor['check']>(), download: vi.fn<UpdateDoor['download']>(), install: vi.fn<UpdateDoor['install']>() };
const use = (updates: UpdateDoor | null): void => { setPlatform({ ...createMemoryPlatform(), updates }); };
const state = () => updateStore.getState();

beforeEach(() => {
  previous = setPlatform(createMemoryPlatform()); use(door);
  updateStore.setState(INITIAL_UPDATES, true);
  door.check.mockReset().mockResolvedValue('0.2.0'); door.download.mockReset().mockResolvedValue(); door.install.mockReset().mockResolvedValue();
});
afterEach(() => { setPlatform(previous); vi.useRealTimers(); });

describe('mises à jour', () => {
  it('cherche, télécharge, puis n’installe qu’après l’enregistrement', async () => {
    await checkForUpdates();
    expect(state()).toMatchObject({ status: 'available', version: '0.2.0' });
    await downloadUpdate();
    expect(state().status).toBe('ready');
    expect(door.install).not.toHaveBeenCalled();
    const order: string[] = [];
    door.install.mockImplementation(() => { order.push('install'); return Promise.resolve(); });
    await installUpdate(() => { order.push('save'); return Promise.resolve(true); });
    expect(order).toEqual(['save', 'install']);
  });

  it('n’installe rien si la frise n’est pas enregistrée', async () => {
    await checkForUpdates(); await downloadUpdate();
    await installUpdate(() => Promise.resolve(false));
    expect(door.install).not.toHaveBeenCalled();
    expect(state()).toMatchObject({ status: 'ready', error: UPDATES.saveFailed });
  });

  it('se tait quand une recherche automatique échoue, répond quand on l’a demandée', async () => {
    door.check.mockRejectedValue(new Error('hors ligne'));
    await checkForUpdates({ quiet: true });
    expect(state()).toMatchObject({ status: 'idle', error: null });
    await checkForUpdates();
    expect(state()).toMatchObject({ status: 'idle', error: UPDATES.checkFailed });
  });

  it('dit quand tout est à jour, et peut chercher encore', async () => {
    door.check.mockResolvedValue(null);
    await checkForUpdates();
    expect(state().status).toBe('current');
    await checkForUpdates();
    expect(door.check).toHaveBeenCalledTimes(2);
  });

  it('laisse réessayer un téléchargement ou une installation manqués', async () => {
    door.download.mockRejectedValueOnce(new Error('coupure'));
    await checkForUpdates(); await downloadUpdate();
    expect(state()).toMatchObject({ status: 'available', error: UPDATES.downloadFailed });
    await downloadUpdate();
    door.install.mockRejectedValueOnce(new Error('droits'));
    await installUpdate(() => Promise.resolve(true));
    expect(state()).toMatchObject({ status: 'ready', error: UPDATES.installFailed });
  });

  it('cherche après le lancement, sauf refus, et jamais sans clé configurée', () => {
    vi.useFakeTimers();
    const store = new Map<string, string>();
    vi.stubGlobal('window', { localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } } });
    const launch = (): number => { door.check.mockClear(); updateStore.setState(INITIAL_UPDATES, true); const stop = startUpdateChecks(); vi.advanceTimersByTime(60_000); stop(); return door.check.mock.calls.length; };
    expect(launch()).toBe(1);
    setAutomaticUpdates(false);
    expect(launch()).toBe(0);
    setAutomaticUpdates(true);
    use(null);
    expect(launch()).toBe(0);
    vi.unstubAllGlobals();
  });
});
