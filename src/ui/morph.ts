/**
 * Changer de thème ou de représentation redessine toute la feuille : l'ancien
 * dessin se fond dans le nouveau (DESIGN.md §8). Sans prise en charge, ou en
 * mouvement réduit, le changement est immédiat.
 */
import { flushSync } from 'react-dom';

export function morph(update: () => void): void {
  if (typeof document.startViewTransition !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { update(); return; }
  const transition = document.startViewTransition(() => flushSync(update));
  // Un second changement interrompt le premier fondu : ce n'est pas une erreur.
  transition.ready.catch(() => {}); transition.finished.catch(() => {});
}
