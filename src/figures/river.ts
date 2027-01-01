/**
 * Fleuve : le temps traverse la feuille en méandres, d'un bord à l'autre. Les
 * périodes sont ses courants, côte à côte dans l'eau ; les événements bordent
 * ses rives, tour à tour en haut et en bas.
 */
import { makeScale } from '../layout/scale';
import { themeColors } from '../renderer/themeColors';
import { n, type Mark } from '../shared/marks';
import {
  boxOf, coupureMark, makeCard, marker, packPeriods, SMALL, stack, strip, stripLabel, titleMarks,
  type Context, type Figure, type FigureItem, type Stacked,
} from './context';
import { curveTrack, nearest, polyline, type Track } from './track';

const PAD = 24;
const CURRENT = 24;
const CHANNEL = 30;
const GAP = 8;

export function river(context: Context, width = 1200): Figure {
  const { entries, theme } = context, title = titleMarks(context, width);
  const { track: rows, count } = packPeriods(entries);
  const band = CHANNEL + count * (CURRENT + 3) + (count > 0 ? 5 : 0), half = band / 2;
  const wave = (2 * Math.PI * Math.max(1, Math.round(width / 460))) / width;
  // Un méandre trop serré ferait se croiser les deux rives.
  const bend = Math.min(58, 1 / (1.5 * half * wave * wave));
  // Le cosinus est plat aux deux bouts : le fleuve entre et sort droit de la feuille.
  const course = (middle: number): Track => curveTrack(0, width, (x) => middle + bend * Math.cos(wave * x));
  const flat = course(0), scale = makeScale(context.doc.axis, flat.length, 0, 1, { left: 46, right: 46 });
  const bank = (track: Track, s: number, side: number): { x: number; y: number } => {
    const { x, y, angle } = track.at(s);
    return { x: x + Math.sin(angle) * half * side, y: y - Math.cos(angle) * half * side };
  };
  const spanOf = (from: number, to: number): [number, number] => [scale.timeToX(from), scale.timeToX(to, 'left')];
  /** milieu d'un courant ; les dates coulent le long de la rive haute */
  const current = (id: string): number => half - CHANNEL - rows.get(id)! * (CURRENT + 3) - CURRENT / 2;

  let turn = 0;
  const labelled = entries.flatMap((entry) => {
    const [a, b] = spanOf(entry.from, entry.to), period = entry.item.kind === 'period';
    if (period && stripLabel(context, entry, flat, a, b, current(entry.item.id)) !== null) return [];
    const side = period || turn++ % 2 === 1 ? -1 : 1, s = (a + b) / 2, card = makeCard(context, entry, { maxWidth: 190 });
    return [{ side, value: { entry, card, s }, anchor: Math.max(PAD, Math.min(width - PAD, bank(flat, s, side).x)), width: card.width, height: card.height }];
  });
  /** Chaque étiquette descend jusqu'à la rive, ou jusqu'à celles qui la bordent déjà. */
  const settle = (side: 1 | -1): (Stacked<typeof labelled[number]['value']> & { y: number })[] => {
    const shore = flat.points(0, flat.length, half * side), done: (Stacked<typeof labelled[number]['value']> & { y: number })[] = [];
    for (const card of stack(labelled.filter((entry) => entry.side === side), PAD, width - PAD).sort((a, b) => a.row - b.row)) {
      // `limit` : ce que l'étiquette ne doit pas dépasser, compté en s'éloignant du fleuve.
      const near = shore.filter(([x]) => x > card.x - GAP && x < card.x + card.width + GAP).map(([, y]) => -y * side);
      const below = done.filter((other) => card.x < other.x + other.width + GAP && other.x < card.x + card.width + GAP).map((other) => (side > 0 ? -other.y : other.y + other.height) + GAP);
      const limit = Math.max(0, ...near.map((y) => y + 16), ...below);
      done.push({ ...card, y: side > 0 ? -limit - card.height : limit });
    }
    return done;
  };
  const up = settle(1), down = settle(-1);
  const rise = Math.max(bend + half + 20, ...up.map((card) => -card.y)), fall = Math.max(bend + half + 20, ...down.map((card) => card.y + card.height));
  const middle = PAD + title.height + rise, track = course(middle);

  const water = themeColors('ardoise', theme), line = (offset: number): string => polyline(track.points(0, track.length, offset));
  const base: Mark[] = [...title.marks,
    { kind: 'path', d: line(0), stroke: water.base, width: band, opacity: theme.monochrome === true ? 0.1 : 0.17 },
    { kind: 'path', d: `${line(half)} ${line(-half)}`, stroke: water.base, width: Math.max(1.5, theme.shape.axis) },
    { kind: 'path', d: line(half - CHANNEL), stroke: water.base, width: 0.8, dash: [10, 7], opacity: 0.55 }];
  let previous = -Infinity;
  for (const tick of scale.visibleTicks()) {
    if (tick.x < 0 || tick.x > track.length) continue;
    const { x, y, angle } = track.at(tick.x), at = (offset: number): string => `${n(x + Math.sin(angle) * offset)} ${n(y - Math.cos(angle) * offset)}`;
    base.push({ kind: 'path', d: `M ${at(half)} L ${at(half - (tick.major ? 8 : 4))}`, stroke: water.base, width: 1 });
    const label = context.text(tick.label ?? '');
    if (!tick.major || label === '') continue;
    const space = context.width(label, SMALL, true) / 2;
    if (tick.x - space < previous + 8 || tick.x - space < 4 || tick.x + space > track.length - 4) continue;
    previous = tick.x + space;
    // La date épouse la rive ; droite, un courant la couvrirait dans un creux.
    base.push({ kind: 'pathText', points: track.points(Math.max(0, tick.x - space * 1.4 - 4), Math.min(track.length, tick.x + space * 1.4 + 4), half - 22), text: label, size: SMALL, color: context.ink, bold: true });
  }
  for (const coupure of scale.coupures) base.push(...coupureMark(context, track.at(coupure.x + coupure.width / 2)));

  const items = new Map<string, FigureItem>();
  for (const entry of entries) {
    const [a, b] = spanOf(entry.from, entry.to), at = track.at(a);
    const item: FigureItem = { id: entry.item.id, kind: entry.item.kind, name: entry.name, under: [], over: [], box: { x: at.x - 6, y: at.y - 6, width: 12, height: 12 } };
    if (entry.item.kind === 'period') {
      const offset = current(entry.item.id);
      item.over.push(...strip(context, entry, track, a, b, offset, CURRENT), ...stripLabel(context, entry, track, a, b, offset) ?? []);
      item.box = boxOf(track.points(a, Math.max(b, a + 2), offset), CURRENT / 2);
    }
    items.set(item.id, item);
  }
  for (const [side, cards] of [[1, up], [-1, down]] as const) for (const { value: { entry, card, s }, anchor, x, y: own } of cards) {
    const item = items.get(entry.item.id)!, y = own + middle, shore = bank(track, s, side), period = entry.item.kind === 'period';
    const { x: cx, y: cy, angle } = track.at(s), foot = period ? { x: cx + Math.sin(angle) * current(item.id), y: cy - Math.cos(angle) * current(item.id) } : shore;
    item.under.push({ kind: 'path', d: `M ${n(anchor)} ${n(side > 0 ? y + card.height : y)} L ${n(shore.x)} ${n(shore.y)}${period ? ` L ${n(foot.x)} ${n(foot.y)}` : ''}`, stroke: entry.colors.base, width: 1.25 });
    if (!period) item.under.push(marker(context, n(shore.x), n(shore.y), 5, entry.colors.base));
    item.over.push(...card.draw(x, y));
    item.box = { x, y, width: card.width, height: card.height };
  }
  return {
    width, height: Math.ceil(middle + fall + PAD), base, items: [...items.values()],
    pointAt: (time) => { const { x, y } = track.at(scale.timeToX(time)); return { x, y }; },
    timeAt: (x, y) => scale.xToTime(nearest(track, x, y)),
  };
}
