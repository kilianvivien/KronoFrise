/**
 * Cadrages d'un dessin dans une fenêtre : rien que de la géométrie, partagée
 * par le canevas des figures, la présentation et le film.
 */
import type { Box } from './context';

export interface Size { width: number; height: number }

/** La fenêtre qui montre tout le dessin, centré, aux proportions `aspect`. */
export function overviewOf(size: Size, aspect: number, margin = 0): Box {
  const width = Math.max(size.width + margin * 2, (size.height + margin * 2) * aspect), height = width / aspect;
  return { x: (size.width - width) / 2, y: (size.height - height) / 2, width, height };
}

/** Garde la fenêtre sur le dessin ; un côté plus grand que lui le centre. */
export function clampView(view: Box, size: Size): Box {
  const along = (at: number, length: number, total: number): number =>
    length >= total ? (total - length) / 2 : Math.max(0, Math.min(total - length, at));
  return { ...view, x: along(view.x, view.width, size.width), y: along(view.y, view.height, size.height) };
}

/** Un élément dans son contexte : jamais moins d'un tiers du dessin, l'élément au centre. */
export function focusOn(size: Size, box: Box, aspect: number, share = 3): Box {
  const all = overviewOf(size, aspect).width;
  const width = Math.min(all, Math.max(all / share, box.width * 1.8, box.height * 2.4 * aspect));
  const height = width / aspect;
  return clampView({ x: box.x + box.width / 2 - width / 2, y: box.y + box.height / 2 - height / 2, width, height }, size);
}

/** Voyage : le zoom s'interpole géométriquement, le centre en ligne droite. `t` est déjà adouci. */
export function between(from: Box, to: Box, t: number): Box {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const width = from.width * (to.width / from.width) ** t, height = from.height * (to.height / from.height) ** t;
  // Le centre suit la part de zoom déjà faite : sans cela, l'élément visé sortirait du cadre en route.
  const pace = Math.abs(from.width - to.width) < 1 ? t : (width - from.width) / (to.width - from.width);
  const centre = (box: Box): [number, number] => [box.x + box.width / 2, box.y + box.height / 2];
  const [ax, ay] = centre(from), [bx, by] = centre(to);
  return { x: ax + (bx - ax) * pace - width / 2, y: ay + (by - ay) * pace - height / 2, width, height };
}
