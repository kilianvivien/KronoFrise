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
  anchor?: 'start' | 'middle' | 'end'; opacity?: number;
  /** degrés, sens horaire, autour de (x, y) */
  rotate?: number;
}
/** Texte qui suit une ligne brisée — la ligne de base —, centré sur sa longueur. */
export interface PathTextMark { kind: 'pathText'; points: readonly (readonly [number, number])[]; text: string; size: number; color: string; bold?: boolean }
export interface ImageMark { kind: 'image'; x: number; y: number; width: number; height: number; src: string; radius?: number }
export type Mark = PathMark | CircleMark | TextMark | PathTextMark | ImageMark;

export function rectPath(x: number, y: number, width: number, height: number, radius = 0): string {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  if (r === 0) return `M ${n(x)} ${n(y)} H ${n(x + width)} V ${n(y + height)} H ${n(x)} Z`;
  return `M ${n(x + r)} ${n(y)} H ${n(x + width - r)} A ${r} ${r} 0 0 1 ${n(x + width)} ${n(y + r)}`
    + ` V ${n(y + height - r)} A ${r} ${r} 0 0 1 ${n(x + width - r)} ${n(y + height)}`
    + ` H ${n(x + r)} A ${r} ${r} 0 0 1 ${n(x)} ${n(y + height - r)}`
    + ` V ${n(y + r)} A ${r} ${r} 0 0 1 ${n(x + r)} ${n(y)} Z`;
}

/** Deux décimales : un centième de pixel ne se voit pas, et le fichier reste court. */
export function n(value: number): number {
  return Math.round(value * 100) / 100;
}
