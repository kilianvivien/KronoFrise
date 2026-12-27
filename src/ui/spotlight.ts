/**
 * Montrer un réglage du doigt : on le fait défiler jusqu'à l'écran, puis
 * l'anneau d'accent le désigne un instant. Il s'efface seul.
 */
import type { Spot } from './guides';

export function spotlight(spot: Spot): void {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Le panneau vient peut-être de s'ouvrir : on attend qu'il ait fini de glisser.
  setTimeout(() => {
    const target = document.querySelector<HTMLElement>(`[data-guide="${spot}"]`);
    if (!target) return;
    target.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
    target.dataset.spotlight = 'true';
    target.querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true });
    setTimeout(() => { delete target.dataset.spotlight; }, 2600);
  }, still ? 0 : 260);
}
