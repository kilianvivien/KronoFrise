/**
 * Conseils : lesquels ont été vus, et si l'on en veut encore. Par appareil,
 * comme l'apparence — ce n'est pas une donnée du document.
 */
import { createStore } from 'zustand/vanilla';

const KEY = 'kronofrise:advice';
interface Saved { off: boolean; seen: readonly string[] }

function read(): Saved {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    return { off: value?.off === true, seen: Array.isArray(value?.seen) ? value.seen.filter((id) => typeof id === 'string') : [] };
  } catch { return { off: false, seen: [] }; }
}
export const adviceStore = createStore<Saved>(() => typeof window === 'undefined' ? { off: false, seen: [] } : read());

function write(value: Partial<Saved>): void {
  adviceStore.setState(value);
  try { window.localStorage.setItem(KEY, JSON.stringify(adviceStore.getState())); }
  catch { /* Un stockage restreint : le conseil reviendra peut-être, sans gêner. */ }
}
export function markAdviceSeen(id: string): void { write({ seen: [...new Set([...adviceStore.getState().seen, id])] }); }
export function setAdviceOff(off: boolean): void { write(off ? { off } : { off, seen: [] }); }
