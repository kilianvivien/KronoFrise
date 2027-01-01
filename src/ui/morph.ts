/**
 * Changer de thème, de style ou de représentation redessine toute la feuille :
 * le nouveau dessin s'étend depuis l'endroit qu'on vient de toucher, et l'ancien
 * recule devant lui (DESIGN.md §8).
 *
 * L'ancien est une copie inerte, et non `document.startViewTransition` : pendant
 * une transition native, la page n'entend plus la souris, et un glissement
 * commencé aussitôt était perdu.
 */
const HOLE = '--morph-hole';
/** le dernier point touché, d'où part l'onde */
let origin: { x: number; y: number; at: number } | null = null;
let wave = false;
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', ({ clientX, clientY, timeStamp }) => { origin = { x: clientX, y: clientY, at: timeStamp }; }, { capture: true, passive: true });
  // Une longueur déclarée s'anime ; sans cela, l'ancien dessin s'efface en fondu.
  try { CSS.registerProperty({ name: HOLE, syntax: '<length>', inherits: false, initialValue: '0px' }); wave = true; }
  catch (cause) { wave = cause instanceof DOMException && cause.name === 'InvalidModificationError'; }
}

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
  // Un choix au clavier n'a pas de lieu : il part du milieu de la feuille.
  const recent = origin !== null && performance.now() - origin.at < 1000;
  const x = recent ? origin!.x - box.left : box.width / 2, y = recent ? origin!.y - box.top : box.height / 2;
  const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
  // Le geste part du bord de la feuille le plus proche : sans cela, l'onde mettrait du temps à l'atteindre.
  const start = Math.hypot(Math.max(0, -x, x - box.width), Math.max(0, -y, y - box.height));
  let animation: Animation;
  if (wave) {
    const mask = `radial-gradient(circle at ${x}px ${y}px, transparent calc(var(${HOLE}) - 90px), black var(${HOLE}))`;
    ghost.style.setProperty('mask-image', mask); ghost.style.setProperty('-webkit-mask-image', mask);
    animation = ghost.animate([{ [HOLE]: `${start}px` }, { [HOLE]: `${reach + 90}px` }], { duration: 460, easing: 'cubic-bezier(0.35, 0, 0.25, 1)', fill: 'forwards' });
  } else animation = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
  void animation.finished.catch(() => {}).finally(() => ghost.remove());
}
