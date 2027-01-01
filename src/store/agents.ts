/**
 * L'accès des agents externes — DESIGN.md §27, expérimental.
 *
 * Fermé à chaque lancement : c'est un geste de l'utilisateur qui l'ouvre, et
 * il reste visible tant qu'il dure.
 */
import { createStore } from 'zustand/vanilla';
import guide from '../agent/kronofrise/SKILL.md?raw';
import type { AgentActivity } from '../agent/mcp';
import { platform, type AgentAccess } from '../platform';
import { editorStore } from './editor';

export interface AgentsState {
  status: 'off' | 'busy' | 'on' | 'failed';
  access: AgentAccess | null;
  /** la dernière visite ; `at` distingue deux visites identiques */
  activity: (AgentActivity & { at: number }) | null;
}
export const agentsStore = createStore<AgentsState>(() => ({ status: 'off', access: null, activity: null }));

let leave: (() => void) | null = null;

async function enter(how: 'open' | 'renew'): Promise<void> {
  const door = platform().agents;
  // La constante de construction retire ce module du paquet web, où nul agent ne peut entrer.
  if (door === null || __DESKTOP__ === false) return;
  agentsStore.setState({ status: 'busy' });
  try {
    const { handleMessage } = await import('../agent/mcp');
    leave ??= door.serve((message) => handleMessage(message, {
      store: editorStore, guide, version: '1',
      onActivity: (activity) => agentsStore.setState({ activity: { ...activity, at: Date.now() } }),
    }));
    agentsStore.setState({ access: await door[how](), status: 'on' });
  } catch (cause) {
    console.error(cause);
    leave?.(); leave = null;
    agentsStore.setState({ status: 'failed', access: null });
  }
}

export const openAgents = (): Promise<void> => enter('open');
export const renewAgents = (): Promise<void> => enter('renew');

export async function closeAgents(): Promise<void> {
  agentsStore.setState({ status: 'busy' });
  try { await platform().agents?.close(); } catch (cause) { console.error(cause); agentsStore.setState({ status: 'failed' }); return; }
  leave?.(); leave = null;
  agentsStore.setState({ status: 'off', access: null, activity: null });
}
