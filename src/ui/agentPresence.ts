/** Ce qu'on voit d'un agent au travail : un mot dans la barre d'état, et un éclat sur ce qu'il touche. */
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { agentsStore } from '../store/agents';
import { AGENTS } from './strings';

const LINGER = 4000;

export function useAgentPresence(): { open: boolean; message: string | null } {
  const { status, activity } = useStore(agentsStore);
  const [seen, setSeen] = useState(0);
  useEffect(() => {
    if (activity === null) return;
    const timer = setTimeout(() => setSeen(activity.at), LINGER);
    // Après le rendu de la modification : les nouveaux éléments sont alors en place.
    const frame = requestAnimationFrame(() => flash(activity.items));
    return () => { clearTimeout(timer); cancelAnimationFrame(frame); };
  }, [activity]);
  const message = activity === null || activity.at === seen ? null : activity.changed ? AGENTS.working : AGENTS.reading;
  return { open: status === 'on', message };
}

function flash(ids: readonly string[]): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const id of ids.slice(0, 60)) for (const element of document.querySelectorAll(`[data-tour="canvas"] [data-item-id="${CSS.escape(id)}"]`)) {
    element.animate([{ filter: 'drop-shadow(0 0 0 var(--accent))' }, { filter: 'drop-shadow(0 0 7px var(--accent))', offset: 0.25 }, { filter: 'drop-shadow(0 0 0 transparent)' }], { duration: 1400, easing: 'ease-out' });
  }
}
