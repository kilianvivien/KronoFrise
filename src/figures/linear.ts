/** Les figures à axe droit : l'axe au milieu, et la colonne verticale. */
import { makeScale } from '../layout/scale';
import { n, rectPath, type Mark } from '../shared/marks';
import {
  boxOf, coupureMark, LABEL, makeCard, packPeriods, rowOffsets, SMALL, spread, stack, strip, stripInk, stripLabel, titleMarks,
  type Context, type Entry, type Figure, type FigureItem,
} from './context';
import { pathTrack } from './track';

const PAD = 24;
const TRACK = 24;
const TRACK_GAP = 4;

/** Axe au milieu : une étiquette au-dessus, la suivante au-dessous. */
export function median(context: Context, width = 1200): Figure {
  const { entries, theme } = context, title = titleMarks(context, width);
  const scale = makeScale(context.doc.axis, width, 0, 1, { left: PAD + 12, right: PAD + 12 });
  const x0 = scale.segments[0]!.x0, x1 = scale.segments.at(-1)!.x1;
  const { track: rows, count } = packPeriods(entries);
  const track = pathTrack([{ x: 0, y: 0, angle: 0, length: width }]);
  const spanOf = (entry: Entry): [number, number] => [scale.timeToX(entry.from), scale.timeToX(entry.to, 'left')];
  const inStrip = new Map<string, boolean>();
  for (const entry of entries) if (entry.item.kind === 'period') {
    const [a, b] = spanOf(entry);
    inStrip.set(entry.item.id, stripLabel(context, entry, track, a, b, 0) !== null);
  }
  const labelled = entries.filter((entry) => inStrip.get(entry.item.id) !== true).map((entry) => {
    const [a, b] = spanOf(entry);
    const card = makeCard(context, entry, { maxWidth: 190 });
    return { value: { entry, card }, anchor: Math.max(PAD, Math.min(width - PAD, (a + b) / 2)), width: card.width, height: card.height };
  });
  // Un événement au-dessus, le suivant au-dessous ; une période s'explique du côté de son bandeau.
  let turn = 0;
  const sides = labelled.map((card) => card.value.entry.item.kind === 'period' || turn++ % 2 === 1);
  const above = stack(labelled.filter((_card, i) => !sides[i]), PAD, width - PAD), below = stack(labelled.filter((_card, i) => sides[i]), PAD, width - PAD);
  const up = rowOffsets(above), down = rowOffsets(below);
  const band = 26, axisTop = PAD + title.height + Math.max(up.total, 30) + 14, tracksTop = axisTop + band + 8;
  const tracksBottom = tracksTop + count * (TRACK + TRACK_GAP), belowTop = tracksBottom + 14;
  const height = Math.ceil(belowTop + Math.max(down.total, 30) + PAD);
  const middle = axisTop + band / 2;

  const base: Mark[] = [...title.marks,
    { kind: 'path', d: rectPath(x0 - 10, axisTop, x1 - x0 + 20, band, theme.shape.bar + 4), fill: context.ink }];
  // Un nom de siècle s'écrit dans la barre : les traits s'effacent sous lui.
  const names = scale.visibleTicks().filter((tick) => tick.label !== undefined && tick.x >= x0 - 1 && tick.x <= x1 + 1).map((tick) => {
    const half = context.width(context.text(tick.label!), SMALL, true) / 2;
    return { tick, half, x: Math.max(x0 + half - 4, Math.min(x1 - half + 4, tick.x)) };
  });
  for (const tick of scale.visibleTicks()) {
    if (tick.x < x0 - 1 || tick.x > x1 + 1) continue;
    const name = names.find((entry) => entry.tick === tick || entry.tick.t === tick.t);
    if (name === undefined && names.some((entry) => Math.abs(entry.x - tick.x) < entry.half + 3)) continue;
    if (name === undefined) base.push({ kind: 'path', d: `M ${n(tick.x)} ${n(axisTop + (tick.major ? 7 : 10))} V ${n(axisTop + band - (tick.major ? 7 : 10))}`, stroke: context.paper, width: 1, opacity: 0.55 });
    else base.push({ kind: 'text', x: n(name.x), y: n(middle + 4), text: context.text(tick.label ?? ''), size: SMALL, color: context.paper, bold: true, anchor: 'middle' });
  }
  for (const coupure of scale.coupures) base.push(...coupureMark(context, { x: coupure.x + coupure.width / 2, y: middle, angle: 0 }));

  const items = new Map<string, FigureItem>();
  for (const entry of entries) {
    const [a, b] = spanOf(entry);
    const item: FigureItem = { id: entry.item.id, kind: entry.item.kind, name: entry.name, under: [], over: [], box: { x: a - 6, y: axisTop, width: 12, height: band } };
    if (entry.item.kind === 'period') {
      const y = tracksTop + rows.get(entry.item.id)! * (TRACK + TRACK_GAP) + TRACK / 2;
      const lane = pathTrack([{ x: 0, y, angle: 0, length: width }]);
      item.over.push(...strip(context, entry, lane, a, b, 0, TRACK), ...stripLabel(context, entry, lane, a, b, 0) ?? []);
      item.box = { x: a, y: y - TRACK / 2, width: Math.max(4, b - a), height: TRACK };
    } else item.under.push({ kind: 'circle', x: n(a), y: n(middle), r: 0.1, fill: entry.colors.base });
    items.set(item.id, item);
  }
  for (const [side, placed, rowsOf] of [[-1, above, up], [1, below, down]] as const) for (const { value: { entry, card }, anchor, x, row, height: own } of placed) {
    const item = items.get(entry.item.id)!;
    const offset = rowsOf.offset[row]!;
    const y = side < 0 ? axisTop - 14 - offset - own : belowTop + offset;
    const edge = side < 0 ? axisTop : axisTop + band;
    const foot = entry.item.kind === 'period' ? tracksTop + rows.get(entry.item.id)! * (TRACK + TRACK_GAP) + TRACK : edge;
    item.under.push({ kind: 'path', d: `M ${n(anchor)} ${n(side < 0 ? y + own : y)} V ${n(foot)}`, stroke: entry.colors.base, width: 1.25 });
    if (entry.item.kind === 'event') item.under.push({ kind: 'circle', x: n(anchor), y: n(edge), r: 5, fill: entry.colors.base, stroke: context.paper, width: 1.5 });
    item.over.push(...card.draw(x, y));
    item.box = { x, y, width: card.width, height: own };
  }
  return {
    width, height, base, items: [...items.values()],
    pointAt: (time) => ({ x: scale.timeToX(time), y: middle }), timeAt: (x) => scale.xToTime(x),
  };
}

/** Colonne : le temps descend, les récits de part et d'autre. */
export function column(context: Context, width = 900): Figure {
  const { entries } = context, title = titleMarks(context, width), top = PAD + title.height + 10;
  const { track: rows, count } = packPeriods(entries);
  const ticksWidth = 62, tracksWidth = count * (TRACK + TRACK_GAP), spine = ticksWidth + tracksWidth;
  const left = Math.round((width - spine) / 2), right = left + spine, reach = 38;
  const build = (height: number) => {
    const scale = makeScale(context.doc.axis, height, 0, 1, { left: 12, right: 12 });
    const lane = pathTrack([{ x: 0, y: top, angle: Math.PI / 2, length: height }]);
    return { scale, lane };
  };
  const cards = (scale: ReturnType<typeof makeScale>, lane: ReturnType<typeof pathTrack>) => entries.filter((entry) => {
    if (entry.item.kind === 'event') return true;
    // Une période qui porte un récit garde une étiquette, même si son nom tient dans le bandeau.
    return (entry.item.description ?? '') !== '' || stripLabel(context, entry, lane, scale.timeToX(entry.from), scale.timeToX(entry.to, 'left'), 0) === null;
  }).map((entry) => ({ entry, card: makeCard(context, entry, { maxWidth: left - PAD - reach, lines: 3, description: 4 }) }));
  // Les étiquettes décident de la hauteur : la colonne s'allonge plutôt que de les recouvrir.
  let height = 640;
  for (let pass = 0; pass < 3; pass++) {
    const { scale, lane } = build(height), all = cards(scale, lane);
    const need = [0, 1].map((side) => all.filter((_card, i) => i % 2 === side).reduce((sum, { card }) => sum + card.height + 12, 0));
    height = Math.max(height, Math.ceil(Math.max(...need) * 1.08));
  }
  const { scale, lane } = build(height);
  const base: Mark[] = [...title.marks,
    { kind: 'path', d: rectPath(left, top, ticksWidth, height, context.theme.shape.card), fill: context.line, opacity: 0.7 },
    { kind: 'path', d: `M ${left} ${n(top)} V ${n(top + height)} M ${right} ${n(top)} V ${n(top + height)}`, stroke: context.ink, width: context.theme.shape.axis }];
  let previous = -Infinity;
  for (const tick of scale.visibleTicks()) {
    if (tick.x < 0 || tick.x > height) continue;
    const y = n(top + tick.x);
    base.push({ kind: 'path', d: `M ${left} ${y} h ${tick.major ? 8 : 4} M ${left + ticksWidth} ${y} h ${tick.major ? -8 : -4}`, stroke: context.muted, width: 1 });
    if (!tick.major || tick.x - previous < 18) continue;
    const label = tick.label ?? '';
    if (label === '') continue;
    previous = tick.x;
    base.push({ kind: 'text', x: left + ticksWidth / 2, y: n(y + 4), text: context.text(label), size: SMALL, color: context.ink, bold: true, anchor: 'middle' });
  }
  for (const coupure of scale.coupures) base.push(...coupureMark(context, { x: left, y: top + coupure.x + coupure.width / 2, angle: Math.PI / 2 }), ...coupureMark(context, { x: right, y: top + coupure.x + coupure.width / 2, angle: Math.PI / 2 }));

  const items = new Map<string, FigureItem>();
  const laneX = (entry: Entry): number => left + ticksWidth + TRACK_GAP / 2 + rows.get(entry.item.id)! * (TRACK + TRACK_GAP) + TRACK / 2;
  for (const entry of entries) {
    const a = scale.timeToX(entry.from), b = scale.timeToX(entry.to, 'left');
    const item: FigureItem = { id: entry.item.id, kind: entry.item.kind, name: entry.name, under: [], over: [], box: { x: left, y: top + a - 6, width: ticksWidth, height: 12 } };
    if (entry.item.kind === 'period') {
      const offset = laneX(entry), length = b - a;
      item.over.push(...strip(context, entry, lane, a, b, offset, TRACK));
      const text = entry.hideLabel ? 90 : context.width(entry.label, LABEL, true);
      // De bas en haut, comme le dos d'un livre français.
      if (length >= text + 14 && !entry.hideLabel) item.over.push({ kind: 'text', x: n(laneX(entry) + 4.5), y: n(top + (a + b) / 2), text: entry.label, size: LABEL, bold: true, color: stripInk(entry, context.theme.monochrome === true), anchor: 'middle', rotate: -90 });
      item.box = { x: laneX(entry) - TRACK / 2, y: top + a, width: TRACK, height: Math.max(4, length) };
    }
    items.set(item.id, item);
  }
  const all = cards(scale, lane);
  for (const side of [0, 1]) {
    const mine = all.filter((_card, i) => i % 2 === side);
    const centre = (entry: Entry): number => top + (scale.timeToX(entry.from) + (entry.item.kind === 'event' ? scale.timeToX(entry.from) : scale.timeToX(entry.to, 'left'))) / 2;
    const order = mine.map((value) => ({ ...value, y: centre(value.entry) })).sort((a, b) => a.y - b.y);
    const tops = spread(order.map(({ y }) => y), order.map(({ card }) => card.height), top, top + height, 12);
    order.forEach(({ entry, card, y: wanted }, i) => {
      const item = items.get(entry.item.id)!, y = tops[i]!, mid = y + Math.min(card.height / 2, 24);
      const edge = side === 0 ? left : right, way = side === 0 ? -1 : 1, x = side === 0 ? left - reach - card.width : right + reach;
      item.under.push({ kind: 'path', d: `M ${edge} ${n(wanted)} h ${10 * way} L ${edge + (reach - 8) * way} ${n(mid)} h ${8 * way}`, stroke: entry.colors.base, width: 1.25 });
      if (entry.item.kind === 'event') item.over.push({ kind: 'circle', x: edge, y: n(wanted), r: 5.5, fill: entry.colors.base, stroke: context.paper, width: 1.5 });
      item.over.push(...card.draw(x, y));
      item.box = boxOf([[x, y], [x + card.width, y + card.height]], 0);
    });
  }
  return {
    width, height: Math.ceil(top + height + PAD), base, items: [...items.values()],
    pointAt: (time) => ({ x: width / 2, y: top + scale.timeToX(time) }), timeAt: (_x, y) => scale.xToTime(y - top),
  };
}
