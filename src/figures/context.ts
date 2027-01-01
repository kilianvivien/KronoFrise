/** Ce que toutes les figures partagent : textes mesurés, étiquettes, bandeaux de période, titre. */
import { formatDate } from '../core/dates';
import { chronological, itemEnd, itemSpan, itemStart, maskOf } from '../core/document';
import type { Item, ItemImage, KronoDocument } from '../core/types';
import { titleBlock } from '../layout/layout';
import { approximateMeasurer, cachedMeasurer, foldForFace, forFace, tabular, type Measurer } from '../layout/measure';
import { TITLE_META_SIZE, TITLE_SUBTITLE_SIZE } from '../layout/metrics';
import { themeColors, type ThemeColors } from '../renderer/themeColors';
import { contrastText } from '../shared/palette';
import { coupureStrokes } from '../renderer/shapes';
import { BLANK_NAME } from '../shared/strings';
import { markerPath, n, rectPath, SHADOW_OFFSET, type Mark } from '../shared/marks';
import type { Theme } from '../themes';
import { documentTheme } from '../themes/style';
import { resolveToken } from '../ui/tokenValues';
import { polyline, type Track } from './track';

export interface Box { x: number; y: number; width: number; height: number }
export interface FigureOptions { width?: number; measurer?: Measurer; worksheet?: boolean }

export interface Entry {
  item: Item;
  from: number;
  to: number;
  colors: ThemeColors;
  label: string;
  dates: string;
  /** nom accessible : une fiche élève n'y souffle pas la réponse */
  name: string;
  /** fiche élève : ce que l'élève doit écrire */
  hideLabel: boolean;
  hideDate: boolean;
}

/** Un élément dessiné : `under` passe sous toutes les étiquettes, `over` les porte. */
export interface FigureItem { id: string; kind: Item['kind']; name: string; under: Mark[]; over: Mark[]; box: Box }

export interface Figure {
  width: number;
  height: number;
  base: Mark[];
  items: FigureItem[];
  /** où passe une date sur le dessin */
  pointAt(time: number): { x: number; y: number };
  /** la date sous un point ; absente quand la figure n'a pas d'échelle */
  timeAt?(x: number, y: number): number;
}

export interface Context {
  doc: KronoDocument;
  theme: Theme;
  ink: string;
  muted: string;
  line: string;
  paper: string;
  entries: Entry[];
  width(text: string, size: number, bold?: boolean): number;
  text(value: string): string;
}

export const LABEL = 13;
export const SMALL = 11;
const LEADING = 1.25;

export function createContext(doc: KronoDocument, options: FigureOptions): Context {
  const theme = documentTheme(doc);
  const measurer = cachedMeasurer(forFace(options.measurer ?? approximateMeasurer, theme.face));
  const text = (value: string): string => foldForFace(value, theme.face);
  const hidden = new Set(doc.lanes.filter((lane) => lane.collapsed === true).map((lane) => lane.id));
  const entries = chronological(doc.items).filter((item) => !hidden.has(item.laneId)).map((item): Entry => {
    const mask = options.worksheet === true ? maskOf(doc, item.id) : undefined;
    const start = formatDate(itemStart(item));
    const dates = item.kind === 'event' ? start : `${start} – ${formatDate(itemEnd(item))}`;
    const hideLabel = mask === 'label' || mask === 'both', hideDate = mask === 'date' || mask === 'both';
    return {
      item, ...itemSpan(item), colors: themeColors(item.color, theme), label: text(item.label),
      dates: text(dates), hideLabel, hideDate,
      name: [hideLabel ? BLANK_NAME : item.label, hideDate ? '' : dates].filter((part) => part !== '').join(', '),
    };
  });
  return {
    doc, theme, entries, text,
    ink: resolveToken(theme.axisInk), muted: resolveToken(theme.rulerInk), line: resolveToken(theme.paperLine), paper: resolveToken(theme.paper),
    width: (value, size, bold = false) => measurer.measure(tabular(value), size, bold ? 600 : 400),
  };
}

/** Coupe un texte en lignes ; la dernière porte des points de suspension s'il en manque. */
export function wrap(context: Context, value: string, size: number, bold: boolean, maxWidth: number, maxLines: number): string[] {
  const words = value.trim().split(/\s+/).filter((word) => word !== '');
  const lines: string[] = [];
  const fits = (candidate: string): boolean => context.width(candidate, size, bold) <= maxWidth;
  const clip = (line: string): string => {
    if (fits(line)) return line;
    let end = line.length;
    while (end > 1 && !fits(`${line.slice(0, end).trimEnd()}…`)) end--;
    return `${line.slice(0, end).trimEnd()}…`;
  };
  let current = '';
  for (let i = 0; i < words.length; i++) {
    const next = current === '' ? words[i]! : `${current} ${words[i]!}`;
    if (current === '' || fits(next)) { current = next; continue; }
    if (lines.length === maxLines - 1) { lines.push(clip(`${current} ${words.slice(i).join(' ')}`)); return lines; }
    lines.push(clip(current)); current = words[i]!;
  }
  if (current !== '') lines.push(clip(current));
  return lines;
}

/** Le repère d'un événement sur l'axe, à la forme choisie pour la frise. */
export function marker(context: Context, x: number, y: number, r: number, fill: string): Mark {
  const { marker: shape = 'dot', markerScale = 1 } = context.theme, style = { fill, stroke: context.paper, width: 1.5 };
  return shape === 'dot' ? { kind: 'circle', x, y, r: n(r * markerScale), ...style } : { kind: 'path', d: markerPath(shape, x, y, r * markerScale), ...style };
}

/** L'ombre franche d'une carte, quand le style en demande une. */
export function shadow(context: Context, x: number, y: number, width: number, height: number, radius: number): Mark[] {
  return context.theme.shadow === true ? [{ kind: 'path', d: rectPath(x + SHADOW_OFFSET, y + SHADOW_OFFSET, width, height, radius), fill: context.ink }] : [];
}

/** La ligne à compléter d'une fiche élève. */
export function blank(x: number, y: number, width: number, color: string): Mark {
  return { kind: 'path', d: `M ${n(x)} ${n(y)} H ${n(x + width)}`, stroke: color, width: 1.25, dash: [1.5, 3] };
}

export interface Card { width: number; height: number; draw(x: number, y: number): Mark[] }
export interface CardOptions { maxWidth: number; lines?: number; description?: number; image?: boolean; number?: number; plain?: boolean }

const PICTURES = { small: 36, medium: 60, large: 96 } as const;
/** L'image d'un élément dans le cadre donné, selon sa forme et son recadrage. */
export function frameImage(image: ItemImage, x: number, y: number, width: number, height: number, base: string, radius = 4): Mark {
  const round = image.shape === 'circle', w = round ? Math.min(width, height) : width;
  return {
    kind: 'image', x: n(x + (width - w) / 2), y: n(y), width: n(w), height, src: image.src, radius: round ? w / 2 : image.shape === 'square' ? 0 : radius,
    ...(image.fit === undefined ? {} : { fit: image.fit }), ...(image.focus === undefined ? {} : { focus: image.focus }), ...(image.frame === undefined ? {} : { stroke: base }),
  };
}

/** L'étiquette d'un élément : libellé, dates, et selon la place image et description. */
export function makeCard(context: Context, entry: Entry, { maxWidth, lines = 2, description = 0, image = true, number, plain = false }: CardOptions): Card {
  const { colors, item, hideLabel, hideDate } = entry, { shape } = context.theme;
  const padX = plain ? 0 : 9, padY = plain ? 0 : 6, disc = number === undefined ? 0 : 24;
  const picture = image ? item.image : undefined, px = picture === undefined ? 0 : PICTURES[picture.size ?? 'small'];
  // Une grande image ne laisserait plus de place au texte : elle passe au-dessus.
  const above = picture !== undefined && (picture.position === 'top' || picture.size === 'large'), side = px === 0 || above ? 0 : px + 8, lift = above ? px + 6 : 0;
  const inner = maxWidth - padX * 2 - side - disc;
  const label = hideLabel ? [] : wrap(context, entry.label, LABEL, true, inner, lines);
  const text = description > 0 && !hideLabel ? wrap(context, context.text(item.description ?? ''), SMALL, false, inner, description) : [];
  const blankWidth = Math.min(inner, 110);
  const content = Math.max(
    hideLabel ? blankWidth : 0, ...label.map((line) => context.width(line, LABEL, true)),
    hideDate ? 70 : context.width(entry.dates, SMALL), ...text.map((line) => context.width(line, SMALL)));
  const labelHeight = Math.max(1, label.length) * LABEL * LEADING, line = SMALL * 1.35;
  const block = labelHeight + line + (text.length > 0 ? 3 + text.length * line : 0);
  const height = Math.max(lift + block + padY * 2, side === 0 ? 0 : px + padY * 2);
  const width = Math.ceil(Math.max(content, above ? Math.min(px * 1.3, inner) : 0) + padX * 2 + side + disc);
  const inkOn = plain ? context.ink : colors.text;
  return {
    width, height,
    draw(x, y) {
      const marks: Mark[] = [];
      const radius = px > 0 || text.length > 0 ? shape.card : shape.chip;
      if (!plain) marks.push(...shadow(context, x, y, width, height, radius), { kind: 'path', d: rectPath(x, y, width, height, radius), fill: colors.fill, stroke: colors.base, width: shape.stroke });
      if (number !== undefined) marks.push(...numberDisc(context, entry, number, x + padX + 9, y + padY + 8));
      if (picture !== undefined) marks.push(frameImage(picture, x + padX + disc, y + padY, above ? width - padX * 2 - disc : px, px, colors.base));
      const left = x + padX + disc + side;
      // Contre une image plus haute que lui, le texte se centre ; une petite vignette le garde en haut.
      const textTop = y + padY + lift + (side > 0 && picture?.size !== undefined ? Math.max(0, (px - block) / 2) : 0);
      let baseline = textTop + LABEL;
      if (hideLabel) marks.push(blank(left, baseline, blankWidth, inkOn));
      for (const row of label) { marks.push({ kind: 'text', x: n(left), y: n(baseline), text: row, size: LABEL, color: inkOn, bold: true }); baseline += LABEL * LEADING; }
      baseline = textTop + labelHeight + SMALL * 0.95;
      if (hideDate) marks.push(blank(left, baseline, 70, inkOn));
      else marks.push({ kind: 'text', x: n(left), y: n(baseline), text: entry.dates, size: SMALL, color: inkOn, opacity: 0.85 });
      baseline += line + 3;
      for (const row of text) { marks.push({ kind: 'text', x: n(left), y: n(baseline), text: row, size: SMALL, color: inkOn }); baseline += line; }
      return marks;
    },
  };
}

/** Une pastille numérotée ; le chiffre renvoie à la légende. */
export function numberDisc(context: Context, entry: Entry, number: number, x: number, y: number): Mark[] {
  return [
    { kind: 'circle', x: n(x), y: n(y), r: 9, fill: entry.colors.fill, stroke: entry.colors.base, width: Math.max(1.25, context.theme.shape.stroke) },
    { kind: 'text', x: n(x), y: n(y + 3.6), text: String(number), size: number > 99 ? 8 : 10, color: entry.colors.text, bold: true, anchor: 'middle' },
  ];
}

export interface Stacked<T> { value: T; anchor: number; x: number; width: number; height: number; row: number }
/**
 * Empile des étiquettes au-dessus d'une ligne : chacune prend la rangée la plus
 * basse où elle ne recouvre rien et où aucune tige ne traverse une étiquette.
 * De droite à gauche, une étiquette partant vers la droite ne barre jamais la
 * tige de la précédente.
 */
export function stack<T>(items: readonly { value: T; anchor: number; width: number; height: number }[], left: number, right: number, gap = 8): Stacked<T>[] {
  const placed: Stacked<T>[] = [];
  for (const item of [...items].sort((a, b) => b.anchor - a.anchor)) {
    const x = Math.max(left, Math.min(right - item.width, item.anchor - 12));
    const crosses = (row: number): boolean => placed.some((other) =>
      (other.row === row && x < other.x + other.width + gap && other.x < x + item.width + gap)
      || (other.row > row && other.anchor > x - 3 && other.anchor < x + item.width + 3)
      || (other.row < row && item.anchor > other.x - 3 && item.anchor < other.x + other.width + 3));
    const top = placed.reduce((row, other) => Math.max(row, other.row), -1) + 1;
    let row = 0;
    while (row < top && crosses(row)) row++;
    placed.push({ ...item, x, row });
  }
  return placed;
}
/** Distance de chaque rangée à la ligne, d'après la plus haute étiquette de chacune. */
export function rowOffsets(placed: readonly { row: number; height: number }[], gap = 8): { offset: number[]; total: number } {
  const heights: number[] = [];
  for (const { row, height } of placed) heights[row] = Math.max(heights[row] ?? 0, height);
  const offset: number[] = [];
  let total = 0;
  for (let row = 0; row < heights.length; row++) { offset.push(total); total += (heights[row] ?? 0) + gap; }
  return { offset, total };
}

/** Répartit des hauteurs le long d'une colonne, chacune au plus près de l'endroit voulu. */
export function spread(wanted: readonly number[], heights: readonly number[], top: number, bottom: number, gap = 8): number[] {
  const y: number[] = [];
  let floor = top;
  wanted.forEach((value, i) => { y[i] = Math.max(floor, value - heights[i]! / 2); floor = y[i] + heights[i]! + gap; });
  let ceiling = bottom;
  for (let i = y.length - 1; i >= 0; i--) { y[i] = Math.min(y[i]!, ceiling - heights[i]!); ceiling = y[i]! - gap; }
  return y;
}

/** Une piste par période qui en chevauche une autre. */
export function packPeriods(entries: readonly Entry[]): { track: Map<string, number>; count: number } {
  const ends: number[] = [], track = new Map<string, number>();
  for (const entry of entries) {
    if (entry.item.kind !== 'period') continue;
    let row = ends.findIndex((end) => end <= entry.from);
    if (row < 0) row = ends.length;
    ends[row] = entry.to; track.set(entry.item.id, row);
  }
  return { track, count: ends.length };
}

const FADE = 5;
/** Le bandeau d'une période le long d'une piste : contour, aplat, motif, bords flous. */
export function strip(context: Context, entry: Entry, track: Track, from: number, to: number, offset: number, thickness: number): Mark[] {
  const { item, colors } = entry;
  const end = Math.max(to, from + 2), line = (a: number, b: number): string => polyline(track.points(a, b, offset));
  const fuzzyStart = item.kind === 'period' && item.fuzzyStart === true, fuzzyEnd = item.kind === 'period' && item.fuzzyEnd === true;
  const fade = Math.min(34, (end - from) / 3), a = fuzzyStart ? from + fade : from, b = fuzzyEnd ? end - fade : end;
  const fill = item.fillStyle === 'solid' ? colors.base : colors.fill, edge = Math.min(1.25, (end - from) / 4);
  const marks: Mark[] = [
    { kind: 'path', d: line(a, b), stroke: colors.base, width: thickness },
    { kind: 'path', d: line(a + (fuzzyStart ? 0 : edge), b - (fuzzyEnd ? 0 : edge)), stroke: item.fillStyle === 'none' ? context.paper : fill, width: thickness - 2.5 },
  ];
  const haze = context.theme.monochrome === true ? colors.base : fill, veil = context.theme.monochrome === true ? 0.35 : 1;
  // Un bord flou s'éteint par paliers : le PDF n'a pas de masque, tout le monde dessine donc les mêmes.
  for (let i = 0; i < FADE; i++) {
    const step = fade / FADE, opacity = n(0.85 - i * 0.17);
    if (fuzzyStart) marks.push({ kind: 'path', d: line(a - (i + 1) * step, a - i * step), stroke: haze, width: thickness, opacity: n(opacity * veil) });
    if (fuzzyEnd) marks.push({ kind: 'path', d: line(b + i * step, b + (i + 1) * step), stroke: haze, width: thickness, opacity: n(opacity * veil) });
  }
  const style = item.fillStyle;
  if (style !== undefined && !['tint', 'solid', 'none', 'gradient'].includes(style)) {
    let d = '';
    for (let s = a + 6; s < b - 4; s += 8) {
      const { x, y, angle } = track.at(s), half = thickness / 2 - 1.5, lean = style === 'hatch' || style === 'crosshatch' ? 3 : 0;
      const point = (o: number, along: number): string => `${n(x + Math.sin(angle) * o + Math.cos(angle) * along)} ${n(y - Math.cos(angle) * o + Math.sin(angle) * along)}`;
      if (style === 'dots') marks.push({ kind: 'circle', x: n(x + Math.sin(angle) * (offset + half * 0.55)), y: n(y - Math.cos(angle) * (offset + half * 0.55)), r: 1, fill: colors.base });
      else d += `M ${point(offset - half, -lean)} L ${point(offset + half, lean)} `;
    }
    if (d !== '') marks.push({ kind: 'path', d, stroke: colors.base, width: 0.8, opacity: 0.5 });
  }
  return marks;
}

/** Encre d'un libellé posé dans son bandeau. */
export function stripInk(entry: Entry, monochrome: boolean): string {
  return entry.item.fillStyle === 'solid' && !monochrome ? contrastOf(entry) : entry.colors.text;
}
function contrastOf(entry: Entry): string {
  return contrastText(entry.colors.base);
}

/** Le libellé d'une période couché dans son bandeau, s'il y tient ; sinon `null`. */
export function stripLabel(context: Context, entry: Entry, track: Track, from: number, to: number, offset: number): Mark[] | null {
  const width = entry.hideLabel ? 90 : context.width(entry.label, LABEL, true);
  if (to - from < width + 14) return null;
  const middle = (from + to) / 2, color = stripInk(entry, context.theme.monochrome === true);
  const flipped = Math.cos(track.at(middle).angle) < -0.01;
  // La ligne de base passe un tiers de corps sous le milieu des lettres.
  const baseline = offset + (flipped ? 1 : -1) * LABEL * 0.35;
  const points = track.points(Math.max(0, middle - width / 2 - 6), Math.min(track.length, middle + width / 2 + 6), baseline);
  if (flipped) points.reverse();
  if (entry.hideLabel) return [{ kind: 'path', d: polyline(points), stroke: color, width: 1.25, dash: [1.5, 3] }];
  return [{ kind: 'pathText', points, text: entry.label, size: LABEL, color, bold: true }];
}

export function boxOf(points: readonly (readonly [number, number])[], margin: number): Box {
  const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
  const x = Math.min(...xs) - margin, y = Math.min(...ys) - margin;
  return { x, y, width: Math.max(...xs) + margin - x, height: Math.max(...ys) + margin - y };
}

/** Le bloc de titre du document, aux mêmes lignes que dans la frise à bandes. */
export function titleMarks(context: Context, width: number): { marks: Mark[]; height: number } {
  const title = titleBlock(context.doc, width);
  if (title === undefined) return { marks: [], height: 0 };
  // `titleBlock` a déjà replié chaque ligne pour sa fonte.
  const line = (text: string | undefined, y: number | undefined, size: number, color: string, head = false): Mark[] =>
    text === undefined || y === undefined ? [] : [{ kind: 'text', x: title.x, y, text, size, color, bold: head, anchor: title.anchor, ...(head ? { title: true } : {}) }];
  return { height: title.height, marks: [
    ...line(title.title, title.titleY, title.size, context.ink, true),
    ...line(title.subtitle, title.subtitleY, TITLE_SUBTITLE_SIZE, context.muted),
    ...line(title.meta, title.metaY, TITLE_META_SIZE, context.muted),
  ] };
}

/** Le glyphe ⫽, tourné selon la piste, sur un petit blanc de papier. */
export function coupureMark(context: Context, point: { x: number; y: number; angle: number }): Mark[] {
  const turn = (x: number, y: number): string => `${n(point.x + Math.cos(point.angle) * x - Math.sin(point.angle) * y)} ${n(point.y + Math.sin(point.angle) * x + Math.cos(point.angle) * y)}`;
  return [
    { kind: 'path', d: `M ${turn(-4, 0)} L ${turn(4, 0)}`, stroke: context.paper, width: 26 },
    { kind: 'path', d: coupureStrokes(0, 0).map((stroke) => `M ${turn(stroke.x1, stroke.y1)} L ${turn(stroke.x2, stroke.y2)}`).join(' '), stroke: context.ink, width: 1.5 },
  ];
}
