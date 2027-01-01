/**
 * Primitives de dessin — ce que savent faire tous nos rendus.
 *
 * Les fonds de thème et les représentations (`figure/`) ne produisent que ces
 * marques, déjà colorées. Deux traducteurs, et deux seulement, les dessinent :
 * `renderer/Marks.tsx` en SVG, `export/pdfMarks.ts` en PDF. Une forme nouvelle
 * sort donc à l'écran et sur papier sans être décidée deux fois.
 */
export interface PathMark { kind: 'path'; d: string; fill?: string; stroke?: string; width?: number; dash?: number[]; opacity?: number; round?: boolean }
export interface CircleMark { kind: 'circle'; x: number; y: number; r: number; fill?: string; stroke?: string; width?: number; opacity?: number }
export interface TextMark {
  kind: 'text'; x: number; y: number; text: string; size: number; color: string; bold?: boolean;
  /** écrit dans la fonte du titre */
  title?: boolean;
  anchor?: 'start' | 'middle' | 'end'; opacity?: number;
  /** degrés, sens horaire, autour de (x, y) */
  rotate?: number;
}
/** Texte qui suit une ligne brisée — la ligne de base —, centré sur sa longueur. */
export interface PathTextMark { kind: 'pathText'; points: readonly (readonly [number, number])[]; text: string; size: number; color: string; bold?: boolean }
export interface ImageMark { kind: 'image'; x: number; y: number; width: number; height: number; src: string; radius?: number; opacity?: number; fit?: 'contain'; focus?: 'top' | 'bottom' | 'left' | 'right'; /** filet autour de l'image */ stroke?: string }
export type Mark = PathMark | CircleMark | TextMark | PathTextMark | ImageMark;

export function rectPath(x: number, y: number, width: number, height: number, radius = 0): string {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  if (r === 0) return `M ${n(x)} ${n(y)} H ${n(x + width)} V ${n(y + height)} H ${n(x)} Z`;
  return `M ${n(x + r)} ${n(y)} H ${n(x + width - r)} A ${r} ${r} 0 0 1 ${n(x + width)} ${n(y + r)}`
    + ` V ${n(y + height - r)} A ${r} ${r} 0 0 1 ${n(x + width - r)} ${n(y + height)}`
    + ` H ${n(x + r)} A ${r} ${r} 0 0 1 ${n(x)} ${n(y + height - r)}`
    + ` V ${n(y + r)} A ${r} ${r} 0 0 1 ${n(x + r)} ${n(y)} Z`;
}

/**
 * Le repère d'un événement. Les surfaces restent proches de celle du disque :
 * un losange n'a pas à crier plus fort qu'une pastille.
 */
export function markerPath(marker: 'dot' | 'ring' | 'diamond' | 'square' | 'triangle' | 'star' | 'cross' | 'drop', x: number, y: number, r: number): string {
  const d = r * 1.3, s = r * 0.9;
  // Le sens de l'arc décide du trou de l'anneau : SVG et PDF comptent les tours pareil.
  const disc = (radius: number, sweep: 0 | 1, cy = y): string => `M ${n(x - radius)} ${n(cy)} A ${n(radius)} ${n(radius)} 0 1 ${sweep} ${n(x + radius)} ${n(cy)} A ${n(radius)} ${n(radius)} 0 1 ${sweep} ${n(x - radius)} ${n(cy)} Z`;
  switch (marker) {
    case 'dot': return disc(r, 1);
    case 'ring': return `${disc(r * 1.25, 1)} ${disc(r * 0.6, 0)}`;
    case 'diamond': return `M ${n(x)} ${n(y - d)} L ${n(x + d)} ${n(y)} L ${n(x)} ${n(y + d)} L ${n(x - d)} ${n(y)} Z`;
    case 'square': return rectPath(x - s, y - s, 2 * s, 2 * s);
    case 'triangle': return `M ${n(x)} ${n(y - d)} L ${n(x + d)} ${n(y + s)} L ${n(x - d)} ${n(y + s)} Z`;
    case 'star': return `M ${Array.from({ length: 10 }, (_, i) => {
      const angle = (i * Math.PI) / 5 - Math.PI / 2, reach = i % 2 === 0 ? r * 1.6 : r * 0.72;
      return `${n(x + Math.cos(angle) * reach)} ${n(y + Math.sin(angle) * reach)}`;
    }).join(' L ')} Z`;
    case 'cross': {
      const a = r * 1.3, b = r * 0.45;
      return `M ${n(x - b)} ${n(y - a)} H ${n(x + b)} V ${n(y - b)} H ${n(x + a)} V ${n(y + b)} H ${n(x + b)} V ${n(y + a)} H ${n(x - b)} V ${n(y + b)} H ${n(x - a)} V ${n(y - b)} H ${n(x - b)} Z`;
    }
    // Une épingle : la pointe touche la date, le rond se tient au-dessus.
    case 'drop': {
      const top = y - r * 1.5;
      return `M ${n(x)} ${n(y + r * 0.4)} L ${n(x - r * 1.05)} ${n(top + r * 0.55)} A ${n(r * 1.2)} ${n(r * 1.2)} 0 1 1 ${n(x + r * 1.05)} ${n(top + r * 0.55)} Z`;
    }
  }
}

/** Ce qu'un repère de ce rayon occupe au-dessus de la ligne. */
export function markerRise(marker: Parameters<typeof markerPath>[0], r: number): number {
  return r * ({ dot: 1, ring: 1.25, diamond: 1.3, square: 0.9, triangle: 1.3, star: 1.6, cross: 1.3, drop: 2.7 } as const)[marker];
}

/** Part de l'image rognée à gauche et en haut quand elle déborde de son cadre. */
export function imageAnchor(focus: ImageMark['focus']): { x: number; y: number } {
  return { x: focus === 'left' ? 0 : focus === 'right' ? 1 : 0.5, y: focus === 'top' ? 0 : focus === 'bottom' ? 1 : 0.5 };
}
/** Le même réglage, dit en SVG. */
export function imageAspect({ fit, focus }: Pick<ImageMark, 'fit' | 'focus'>): string {
  const word = (share: number): string => (share === 0 ? 'Min' : share === 1 ? 'Max' : 'Mid'), { x, y } = imageAnchor(focus);
  return `x${word(x)}Y${word(y)} ${fit === 'contain' ? 'meet' : 'slice'}`;
}

/** Décalage d'une ombre franche ; il tient dans le blanc qui sépare deux rangées. */
export const SHADOW_OFFSET = 3;

/** Deux décimales : un centième de pixel ne se voit pas, et le fichier reste court. */
export function n(value: number): number {
  return Math.round(value * 100) / 100;
}
