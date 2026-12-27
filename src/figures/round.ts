/** Les figures rondes : le cadran, où le temps fait un tour, et la spirale, où il en fait plusieurs. */
import { DATES } from '../shared/strings';
import { formatDate, toFractionalYear } from '../core/dates';
import { makeScale } from '../layout/scale';
import { n, type Mark } from '../shared/marks';
import {
  boxOf, coupureMark, makeCard, numberDisc, packPeriods, SMALL, spread, strip, stripLabel, titleMarks, wrap,
  type Context, type Figure, type FigureItem,
} from './context';
import { nearest, pathTrack, polyline, spiralTrack } from './track';

const PAD = 24;
const TRACK = 24;
/** Le tour s'interrompt en haut : le début et la fin ne se touchent pas. */
const GAP = Math.PI / 9;

export function dial(context: Context, width = 1200): Figure {
  const { entries } = context, title = titleMarks(context, width);
  const { track: lanes, count } = packPeriods(entries);
  const side = 270, reach = 34;
  const cards = entries.map((entry) => ({ entry, card: makeCard(context, entry, { maxWidth: side }) }));
  const layoutAt = (height: number) => {
    const outer = Math.min(height / 2 - PAD, width / 2 - PAD - side - reach);
    const start = -Math.PI / 2 + GAP / 2, sweep = 2 * Math.PI - GAP, thickness = Math.max(1, count) * (TRACK + 2) + 6;
    const track = pathTrack([{ cx: width / 2, cy: PAD + title.height + height / 2, r: outer, a: start, turn: 1, length: outer * sweep }]);
    return { outer, start, sweep, thickness, track, scale: makeScale(context.doc.axis, track.length, 0, 1, { left: 4, right: 4 }) };
  };
  /** période : sa piste, du bord extérieur vers le centre */
  const offsetOf = (id: string): number => -(5 + TRACK / 2 + lanes.get(id)! * (TRACK + 2));
  let height = 640;
  let made = layoutAt(height), needsCard = cards;
  for (let pass = 0; pass < 3; pass++) {
    const { scale, track } = made;
    needsCard = cards.filter(({ entry }) => entry.item.kind === 'event'
      || stripLabel(context, entry, track, scale.timeToX(entry.from), scale.timeToX(entry.to, 'left'), offsetOf(entry.item.id)) === null);
    const sums = [0, 0];
    for (const { entry, card } of needsCard) sums[track.at(scale.timeToX((entry.from + entry.to) / 2)).x < width / 2 ? 0 : 1]! += card.height + 8;
    const next = Math.max(height, Math.ceil(Math.max(...sums)) + 2 * PAD);
    if (next === height) break;
    height = next; made = layoutAt(height);
  }
  const { outer, start, sweep, thickness, track, scale } = made;
  const cx = width / 2, top = PAD + title.height, cy = top + height / 2, inner = outer - thickness;
  const ring = polyline(track.points(0, track.length, -thickness / 2));
  const base: Mark[] = [...title.marks,
    { kind: 'path', d: ring, stroke: context.ink, width: thickness + 2 },
    { kind: 'path', d: polyline(track.points(1, track.length - 1, -thickness / 2)), stroke: context.paper, width: thickness },
    { kind: 'path', d: polyline(track.points(1, track.length - 1, -thickness / 2)), stroke: context.line, width: thickness, opacity: 0.5 }];
  let lastLabel = -Infinity, widest = 0;
  for (const tick of scale.visibleTicks()) {
    if (tick.x < 0 || tick.x > track.length) continue;
    const a = start + (tick.x / track.length) * sweep, long = tick.major ? 9 : 5, cos = Math.cos(a), sin = Math.sin(a);
    base.push({ kind: 'path', d: `M ${n(cx + cos * inner)} ${n(cy + sin * inner)} L ${n(cx + cos * (inner - long))} ${n(cy + sin * (inner - long))}`, stroke: context.ink, width: tick.major ? 1.5 : 1, opacity: tick.major ? 1 : 0.55 });
    // L'anneau des graduations est plus court que la piste : on aère davantage.
    const spacing = (context.width(tick.label ?? '', SMALL) * Math.abs(sin) + 16 * Math.abs(cos) + 14) * (outer / Math.max(40, inner - 26));
    if (tick.label === undefined || tick.x - lastLabel < spacing) continue;
    lastLabel = tick.x; widest = Math.max(widest, context.width(tick.label, SMALL) * Math.abs(cos));
    const r = inner - 14 - Math.abs(cos) * context.width(tick.label, SMALL) / 2 - 4;
    base.push({ kind: 'text', x: n(cx + cos * r), y: n(cy + sin * r + 4), text: context.text(tick.label), size: SMALL, color: context.muted, anchor: 'middle' });
  }
  for (const coupure of scale.coupures) base.push(...coupureMark(context, track.at(coupure.x + coupure.width / 2)));
  // Le sens de lecture, dans l'ouverture du tour.
  base.push({ kind: 'path', d: `M ${n(cx - 5)} ${n(cy - outer + thickness / 2 - 6)} l 6 6 l -6 6`, stroke: context.muted, width: 2, round: true });
  const { axis } = context.doc, span = Math.round(toFractionalYear(axis.end) - toFractionalYear(axis.start));
  if (inner > 120) {
    const range = context.text(`${formatDate(axis.start)} – ${formatDate(axis.end)}`), size = Math.min(26, (26 * Math.max(40, inner - 34 - widest) * 2) / Math.max(1, context.width(range, 26, true)));
    base.push({ kind: 'text', x: cx, y: n(cy + size * 0.2), text: range, size: n(size), color: context.ink, bold: true, anchor: 'middle' });
    if (span >= 2) base.push({ kind: 'text', x: cx, y: n(cy + size * 0.2 + 22), text: `${span.toLocaleString('fr-FR').replace(/\u202F/g, '\u00A0')} ${DATES.years}`, size: 13, color: context.muted, anchor: 'middle' });
  }

  const items = new Map<string, FigureItem>();
  for (const { entry } of cards) {
    const a = scale.timeToX(entry.from), b = scale.timeToX(entry.to, 'left'), at = track.at(a);
    const item: FigureItem = { id: entry.item.id, kind: entry.item.kind, name: entry.name, under: [], over: [], box: { x: at.x - 6, y: at.y - 6, width: 12, height: 12 } };
    if (entry.item.kind === 'period') {
      const offset = offsetOf(entry.item.id);
      item.over.push(...strip(context, entry, track, a, b, offset, TRACK), ...stripLabel(context, entry, track, a, b, offset) ?? []);
      item.box = boxOf(track.points(a, Math.max(b, a + 2), offset), TRACK / 2);
    }
    items.set(item.id, item);
  }
  for (const leftSide of [true, false]) {
    const mine = needsCard.map((value) => ({ ...value, at: track.at(scale.timeToX((value.entry.from + value.entry.to) / 2)) }))
      .filter(({ at }) => (at.x < cx) === leftSide).sort((a, b) => a.at.y - b.at.y);
    const tops = spread(mine.map(({ at }) => at.y), mine.map(({ card }) => card.height), top, top + height);
    mine.forEach(({ entry, card, at }, i) => {
      const item = items.get(entry.item.id)!, y = tops[i]!, mid = y + card.height / 2;
      const x = leftSide ? cx - outer - reach - card.width - 10 : cx + outer + reach + 10, edge = leftSide ? x + card.width : x;
      const dx = (at.x - cx) / outer, dy = (at.y - cy) / outer;
      item.under.push({ kind: 'path', d: `M ${n(at.x)} ${n(at.y)} L ${n(at.x + dx * 12)} ${n(at.y + dy * 12)} L ${n(edge + (leftSide ? 12 : -12))} ${n(mid)} H ${n(edge)}`, stroke: entry.colors.base, width: 1.25, round: true });
      item.over.push({ kind: 'circle', x: n(at.x), y: n(at.y), r: 5, fill: entry.colors.base, stroke: context.paper, width: 1.5 }, ...card.draw(x, y));
      item.box = { x, y, width: card.width, height: card.height };
    });
  }
  return {
    width, height: Math.ceil(top + height + PAD), base, items: [...items.values()],
    pointAt: (time) => track.at(Math.max(0, Math.min(track.length, scale.timeToX(time)))), timeAt: (x, y) => scale.xToTime(nearest(track, x, y)),
  };
}

/** Spirale : du cœur, le plus ancien, vers le bord. Des numéros renvoient à une légende. */
export function spiral(context: Context, width = 1200): Figure {
  const { entries } = context, title = titleMarks(context, width);
  const { track: lanes, count } = packPeriods(entries);
  const column = 280, band = Math.max(1, count) * TRACK, pitch = band + 34, legendWidth = column - 28;
  const heights = entries.map((entry) => 8 + Math.max(1, wrap(context, entry.label, 13, true, legendWidth, 2).length) * 16 + 15);
  const total = heights.reduce((sum, value) => sum + value, 0);
  const height = Math.max(680, Math.ceil(total / 2 + 60)), radius = Math.min(height / 2 - 8, width / 2 - PAD - column - 10);
  const turns = Math.max(1.6, Math.min(4, (radius - 46 - band / 2) / pitch));
  const top = PAD + title.height, cx = width / 2, cy = top + height / 2;
  const r0 = Math.max(30, radius - band / 2 - 14 - pitch * turns);
  const track = spiralTrack(cx, cy, r0, pitch, turns);
  const scale = makeScale(context.doc.axis, track.length, 0, 1, { left: 6, right: 6 });
  const path = polyline(track.points(0, track.length));
  const base: Mark[] = [...title.marks,
    { kind: 'path', d: path, stroke: context.ink, width: band + 3, round: true },
    { kind: 'path', d: path, stroke: context.paper, width: band + 0.5, round: true },
    { kind: 'path', d: path, stroke: context.line, width: band + 0.5, opacity: 0.55, round: true }];
  let lastLabel = -Infinity;
  for (const tick of scale.visibleTicks()) {
    if (tick.x < 0 || tick.x > track.length) continue;
    const [[x1, y1], [x2, y2]] = [track.points(tick.x, tick.x, -band / 2)[0]!, track.points(tick.x, tick.x, -band / 2 - (tick.major ? 6 : 3))[0]!];
    base.push({ kind: 'path', d: `M ${x1} ${y1} L ${x2} ${y2}`, stroke: context.ink, width: 1, opacity: tick.major ? 1 : 0.5 });
    if (tick.label === undefined) continue;
    // Le nom suit la courbe : à l'horizontale, « 550 av. J.-C. » passerait sous le tour voisin.
    const half = context.width(tick.label, 10) / 2 + 6;
    const at = track.at(tick.x), r = Math.hypot(at.x - cx, at.y - cy), inside = r - band / 2 - 14;
    // Vers le centre, le tour intérieur est plus court que la piste : il en faut davantage pour les mêmes lettres.
    const reach = (half * 1.15 * r) / Math.max(1, inside);
    if (tick.x < reach || tick.x > track.length - reach || inside < 34 || tick.x - lastLabel < (2 * half * r) / inside) continue;
    lastLabel = tick.x;
    const flipped = Math.cos(at.angle) < 0, points = track.points(tick.x - reach, tick.x + reach, -band / 2 - 14 + (flipped ? 3.5 : -3.5));
    base.push({ kind: 'pathText', points: flipped ? points.reverse() : points, text: context.text(tick.label), size: 10, color: context.muted });
  }
  for (const coupure of scale.coupures) base.push(...coupureMark(context, track.at(coupure.x + coupure.width / 2)));

  // Les pastilles s'écartent le long de la piste ; un trait les relie à leur date exacte.
  const numbered = entries.map((entry, index) => ({ entry, number: index + 1, s: Math.min(scale.timeToX(entry.from) + (entry.item.kind === 'event' ? 0 : 12), scale.timeToX(entry.to, 'left')) }));
  const discs = [...numbered].sort((a, b) => a.s - b.s);
  const along = spread(discs.map(({ s }) => s), discs.map(() => 20), 0, track.length, 0);
  const place = new Map(discs.map(({ entry }, i) => [entry.item.id, along[i]! + 10]));

  let filled = 0;
  const items = numbered.map(({ entry, number, s }, index): FigureItem => {
    const under: Mark[] = [], over: Mark[] = [];
    let box = { x: cx - 5, y: cy - 5, width: 10, height: 10 };
    if (entry.item.kind === 'period') {
      const from = scale.timeToX(entry.from), to = scale.timeToX(entry.to, 'left'), offset = ((count - 1) / 2 - lanes.get(entry.item.id)!) * TRACK;
      over.push(...strip(context, entry, track, from, to, offset, TRACK - 2), ...stripLabel(context, entry, track, from, to, offset) ?? []);
      box = boxOf(track.points(from, Math.max(to, from + 2), offset), TRACK / 2);
    }
    const at = place.get(entry.item.id);
    if (at !== undefined) {
      const [x, y] = track.points(at, at, band / 2 + 3)[0]!, [tx, ty] = track.points(s, s, band / 2 - 3)[0]!;
      under.push({ kind: 'path', d: `M ${tx} ${ty} L ${x} ${y}`, stroke: entry.colors.base, width: 1.5 });
      over.push(...numberDisc(context, entry, number, x, y));
      if (entry.item.kind === 'event') box = { x: x - 11, y: y - 11, width: 22, height: 22 };
    }
    // Légende : la première moitié à gauche, la suite à droite.
    const right = filled + heights[index]! / 2 > total / 2, x = right ? width - PAD - column : PAD;
    let y = top + (right ? filled - secondStart(heights, total) : filled);
    filled += heights[index]!;
    over.push(...numberDisc(context, entry, number, x + 9, y + 11));
    y += 15;
    if (entry.hideLabel) over.push({ kind: 'path', d: `M ${x + 26} ${n(y)} h 110`, stroke: context.ink, width: 1.25, dash: [1.5, 3] });
    const rows = entry.hideLabel ? [''] : wrap(context, entry.label, 13, true, legendWidth, 2);
    for (const line of rows) { if (line !== '') over.push({ kind: 'text', x: x + 26, y: n(y), text: line, size: 13, color: context.ink, bold: true }); y += 16; }
    if (entry.hideDate) over.push({ kind: 'path', d: `M ${x + 26} ${n(y)} h 70`, stroke: context.ink, width: 1.25, dash: [1.5, 3] });
    else over.push({ kind: 'text', x: x + 26, y: n(y - 1), text: entry.dates, size: SMALL, color: context.muted });
    return { id: entry.item.id, kind: entry.item.kind, name: entry.name, under, over, box };
  });
  return {
    width, height: Math.ceil(top + height + PAD), base, items,
    pointAt: (time) => track.at(Math.max(0, Math.min(track.length, scale.timeToX(time)))), timeAt: (x, y) => scale.xToTime(nearest(track, x, y)),
  };
}
/** Hauteur consommée quand la légende passe à droite. */
function secondStart(heights: readonly number[], total: number): number {
  let filled = 0;
  for (const height of heights) { if (filled + height / 2 > total / 2) return filled; filled += height; }
  return filled;
}
