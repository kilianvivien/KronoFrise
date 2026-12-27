/**
 * Serpentin : un long axe replié en rangées, une vers la droite, la suivante
 * vers la gauche. Le temps n'avance que sur les lignes droites ; les virages
 * relient deux rangées sans compter, et un chevron y montre le sens.
 */
import { makeScale } from '../layout/scale';
import { n, type Mark } from '../shared/marks';
import {
  boxOf, coupureMark, makeCard, packPeriods, rowOffsets, SMALL, stack, strip, stripLabel, titleMarks,
  type Context, type Figure, type FigureItem,
} from './context';
import { nearest, pathTrack, polyline, type Arc, type Line } from './track';

const TRACK = 22;
const PAD = 24;

export function serpentine(context: Context, width = 1200): Figure {
  const { entries } = context, title = titleMarks(context, width);
  const { track: lanes, count } = packPeriods(entries);
  const band = Math.max(1, count) * (TRACK + 2) + 10, bend = band / 2 + 14;
  const left = PAD + bend + band / 2 + 4, right = width - left, row = right - left;
  const drafts = entries.map((entry) => ({ entry, card: makeCard(context, entry, { maxWidth: 170 }) }));
  const wanted = drafts.filter(({ entry }) => entry.item.kind === 'event').reduce((sum, { card }) => sum + card.width + 10, 0);
  const rows = Math.max(2, Math.min(9, Math.ceil(wanted / (row * 1.15))));
  // Longueur d'axe déroulé, virages non comptés.
  const scale = makeScale(context.doc.axis, rows * row, 0, 1, { left: 14, right: 14 });
  const rowOf = (x: number): number => Math.max(0, Math.min(rows - 1, Math.floor(x / row)));
  const xIn = (x: number, index: number): number => index % 2 === 0 ? left + (x - index * row) : right - (x - index * row);

  /** la plus longue portion droite d'une période, en axe déroulé */
  const longest = (a: number, b: number): [number, number] => {
    let best: [number, number] = [a, Math.min(b, (rowOf(a) + 1) * row)];
    for (let index = rowOf(a); index <= rowOf(b); index++) {
      const from = Math.max(a, index * row), to = Math.min(b, (index + 1) * row);
      if (to - from > best[1] - best[0]) best = [from, to];
    }
    return best;
  };
  const flat = pathTrack([{ x: 0, y: 0, angle: 0, length: rows * row }]);
  const labelled = drafts.filter(({ entry }) => {
    if (entry.item.kind === 'event') return true;
    const [a, b] = longest(scale.timeToX(entry.from), scale.timeToX(entry.to, 'left'));
    return stripLabel(context, entry, flat, a, b, 0) === null;
  }).map(({ entry, card }) => {
    const [a, b] = entry.item.kind === 'event' ? [scale.timeToX(entry.from), scale.timeToX(entry.from)] : longest(scale.timeToX(entry.from), scale.timeToX(entry.to, 'left'));
    const index = rowOf((a + b) / 2);
    return { index, value: { entry, card }, anchor: Math.max(left, Math.min(right, xIn((a + b) / 2, index))), width: card.width, height: card.height };
  });
  const stacks = Array.from({ length: rows }, (_unused, index) => stack(labelled.filter((card) => card.index === index), left - 6, right + 6));
  const offsets = stacks.map((placed) => rowOffsets(placed));

  // Ordonnée du milieu de chaque rangée : la place de ses étiquettes décide de l'écart.
  const middles: number[] = [];
  let y = PAD + title.height;
  for (let index = 0; index < rows; index++) {
    y += Math.max(offsets[index]!.total + 16, index === 0 ? 10 : 0) + band / 2;
    if (index > 0) y = Math.max(y, middles[index - 1]! + 2 * bend + 24);
    middles.push(y);
    y += band / 2 + 24;
  }
  const height = Math.ceil(y + PAD - 6);

  const pieces: (Line | Arc)[] = [], starts: number[] = [];
  let length = 0;
  const push = (piece: Line | Arc): void => { pieces.push(piece); length += piece.length; };
  const quarter = (bend * Math.PI) / 2;
  for (let index = 0; index < rows; index++) {
    starts.push(length);
    const rightward = index % 2 === 0, at = middles[index]!;
    push({ x: rightward ? left : right, y: at, angle: rightward ? 0 : Math.PI, length: row });
    if (index === rows - 1) break;
    const next = middles[index + 1]!, x = rightward ? right : left, turn = rightward ? 1 : -1;
    push({ cx: x, cy: at + bend, r: bend, a: -Math.PI / 2, turn, length: quarter });
    push({ x: x + turn * bend, y: at + bend, angle: Math.PI / 2, length: next - at - 2 * bend });
    push({ cx: x, cy: next - bend, r: bend, a: rightward ? 0 : Math.PI, turn, length: quarter });
  }
  const track = pathTrack(pieces);
  const sOf = (x: number, side: 'start' | 'end' = 'start'): number => {
    let index = rowOf(x);
    // Une fin posée pile au bout d'une rangée y reste : elle ne prend pas le virage.
    if (side === 'end' && index > 0 && x - index * row < 0.5) index--;
    return starts[index]! + (x - index * row);
  };

  const path = polyline(track.points(0, track.length));
  const base: Mark[] = [...title.marks,
    { kind: 'path', d: path, stroke: context.ink, width: band + 3, round: true },
    { kind: 'path', d: path, stroke: context.paper, width: band, round: true },
    { kind: 'path', d: path, stroke: context.line, width: band, opacity: 0.55, round: true }];
  for (let index = 0; index < rows - 1; index++) {
    const { x, y: cy } = track.at((starts[index]! + row + starts[index + 1]!) / 2);
    base.push({ kind: 'path', d: `M ${n(x - 6)} ${n(cy - 3)} l 6 6 l 6 -6`, stroke: context.muted, width: 2, round: true });
  }
  for (const tick of scale.visibleTicks()) {
    if (tick.x < 0 || tick.x > rows * row) continue;
    const index = rowOf(tick.x), x = xIn(tick.x, index), bottom = middles[index]! + band / 2;
    base.push({ kind: 'path', d: `M ${n(x)} ${n(bottom)} v ${tick.major ? 7 : 4}`, stroke: context.ink, width: tick.major ? 1.25 : 1, opacity: tick.major ? 1 : 0.6 });
    if (tick.label !== undefined) base.push({ kind: 'text', x: n(x), y: n(bottom + 19), text: context.text(tick.label), size: SMALL, color: context.muted, anchor: 'middle' });
  }
  for (const coupure of scale.coupures) base.push(...coupureMark(context, track.at(sOf(coupure.x + coupure.width / 2))));

  const items = new Map<string, FigureItem>();
  for (const entry of entries) {
    const a = scale.timeToX(entry.from), b = scale.timeToX(entry.to, 'left'), at = track.at(sOf(a));
    const item: FigureItem = { id: entry.item.id, kind: entry.item.kind, name: entry.name, under: [], over: [], box: { x: at.x - 6, y: at.y - 6, width: 12, height: 12 } };
    if (entry.item.kind === 'period') {
      const offset = ((count - 1) / 2 - lanes.get(entry.item.id)!) * (TRACK + 2);
      item.over.push(...strip(context, entry, track, sOf(a), Math.max(sOf(b, 'end'), sOf(a) + 2), offset, TRACK));
      const [from, to] = longest(a, b);
      item.over.push(...stripLabel(context, entry, track, sOf(from), sOf(to, 'end'), offset) ?? []);
      item.box = boxOf(track.points(sOf(from), Math.max(sOf(to, 'end'), sOf(from) + 1), offset), TRACK / 2);
    }
    items.set(item.id, item);
  }
  stacks.forEach((placed, index) => placed.forEach(({ value: { entry, card }, anchor, x, row: level, height: own }) => {
    const item = items.get(entry.item.id)!, top = middles[index]! - band / 2, cardY = top - 14 - offsets[index]!.offset[level]! - own;
    const event = entry.item.kind === 'event';
    item.under.push({ kind: 'path', d: `M ${n(anchor)} ${n(cardY + own)} V ${n(top + (event ? 0 : 6))}`, stroke: entry.colors.base, width: 1.25 });
    if (event) item.over.push({ kind: 'circle', x: n(anchor), y: n(top), r: 5, fill: entry.colors.base, stroke: context.paper, width: 1.5 });
    item.over.push(...card.draw(x, cardY));
    item.box = { x, y: cardY, width: card.width, height: own };
  }));
  const straight = (s: number): number => {
    let index = rows - 1;
    while (index > 0 && starts[index]! > s) index--;
    return index * row + Math.min(row, s - starts[index]!);
  };
  return {
    width, height, base, items: [...items.values()],
    pointAt: (time) => track.at(sOf(Math.max(0, Math.min(rows * row, scale.timeToX(time))))),
    timeAt: (x, py) => scale.xToTime(straight(nearest(track, x, py))),
  };
}
