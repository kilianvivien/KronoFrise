/**
 * Changer de thème ou de représentation redessine toute la feuille : l'ancien
 * dessin s'efface au-dessus du nouveau (DESIGN.md §8).
 *
 * C'est une copie inerte, et non `document.startViewTransition` : pendant une
 * transition native, la page n'entend plus la souris, et un glissement
 * commencé aussitôt était perdu.
 */
export function morph(update: () => void): void {
  const sheet = document.querySelector<HTMLElement>('[data-tour="canvas"] > :first-child');
  if (!sheet || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { update(); return; }
  document.querySelector('[data-morph]')?.remove();
  const box = sheet.getBoundingClientRect(), ghost = sheet.cloneNode(true) as HTMLElement;
  ghost.inert = true; ghost.dataset.morph = ''; ghost.setAttribute('aria-hidden', 'true');
  for (const item of ghost.querySelectorAll('[data-item-id]')) item.removeAttribute('data-item-id');
  Object.assign(ghost.style, { position: 'fixed', zIndex: '5', margin: '0', top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px`, pointerEvents: 'none' });
  const { scrollTop } = sheet;
  document.body.append(ghost); ghost.scrollTop = scrollTop;
  update();
  void ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).finally(() => ghost.remove());
}
