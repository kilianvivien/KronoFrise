/**
 * Tableau : une ligne par bande, une colonne par tranche de temps. On y lit
 * d'un coup ce qui arrive au même moment dans des domaines différents. Les
 * colonnes ont la même largeur ; une période les traverse à l'échelle de chacune.
 */
import { formatDate, fromFractionalYear, toFractionalYear } from '../core/dates';
import type { Axis, Lane } from '../core/types';
import { themeColors } from '../renderer/themeColors';
import { n, rectPath, type Mark } from '../shared/marks';
import { LABEL, makeCard, packPeriods, SMALL, strip, stripLabel, titleMarks, wrap, type Context, type Entry, type Figure, type FigureItem } from './context';
import { pathTrack } from './track';

const PAD = 24;
const HEAD = 30;
const STRIP = 24;
const CELL = 8;

/** Un pas rond : 1, 2, 5, 10… ans, ou des mois entiers pour une frise courte. */
function roundStep(wanted: number): number {
  for (const step of [1 / 12, 1 / 6, 1 / 4, 1 / 2, 1]) if (step >= wanted - 1e-9) return step;
  const power = 10 ** Math.floor(Math.log10(wanted));
  return [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((step) => step >= wanted - 1e-9 && Number.isInteger(step)) ?? 10 * power;
}

/** Les bornes des colonnes. Chaque segment de l'axe a les siennes : une coupure change le pas. */
export function slices(axis: Axis, columns: number): number[] {
  const weight = axis.segments.reduce((sum, segment) => sum + segment.weight, 0), bounds = [toFractionalYear(axis.start)];
  for (const segment of axis.segments) {
    const from = bounds.at(-1)!, to = toFractionalYear(segment.until), step = roundStep((to - from) / Math.max(1, Math.round((columns * segment.weight) / weight)));
    for (let i = Math.floor(from / step) + 1; i * step < to - step * 0.3; i++) {
      // L'an 1 av. J.-C. vaut 0 : « 800 av. J.-C. » tombe donc un an après −800.
      const bound = i * step + (i <= 0 && step > 1 ? 1 : 0);
      if (bound > from + step * 0.3) bounds.push(bound);
    }
    bounds.push(to);
  }
  return bounds;
}

export function table(context: Context, width = 1200): Figure {
  const { doc, entries, theme } = context, title = titleMarks(context, width), top = PAD + title.height;
  const lanes = doc.lanes.filter((lane) => lane.collapsed !== true), named = lanes.some((lane) => lane.name.trim() !== '');
  const side = named ? 124 : 0, left = PAD + side, right = width - PAD;
  const bounds = slices(doc.axis, width < 1000 ? 4 : 6), columns = bounds.length - 1, column = (right - left) / columns;
  const columnOf = (time: number): number => { let i = columns - 1; while (i > 0 && bounds[i]! > time) i--; return i; };
  const xOf = (time: number): number => { const i = columnOf(time), from = bounds[i]!; return left + (i + Math.max(0, Math.min(1, (time - from) / (bounds[i + 1]! - from)))) * column; };

  // Une période aux dates trop longues pour sa case se contente des années.
  const fitted = (entry: Entry): Entry => {
    const { item } = entry, room = column - 2 * CELL - 18;
    if (item.kind === 'event' || context.width(entry.dates, SMALL) <= room) return entry;
    const years = `${formatDate({ year: item.start.year })} – ${formatDate({ year: item.end.year })}`;
    return { ...entry, dates: wrap(context, context.text(years), SMALL, false, room, 1)[0]! };
  };
  const body = top + HEAD, items: FigureItem[] = [], rows: { lane: Lane; y: number; height: number }[] = [];
  let y = body;
  for (const lane of lanes) {
    const mine = entries.filter((entry) => entry.item.laneId === lane.id), { track, count } = packPeriods(mine);
    const cells = y + CELL + count * (STRIP + 4) + (count > 0 ? 4 : 0), floor = Array.from({ length: columns }, () => cells);
    for (const entry of mine) {
      const item: FigureItem = { id: entry.item.id, kind: entry.item.kind, name: entry.name, under: [], over: [], box: { x: left, y: cells, width: 0, height: 0 } };
      let card = entry.item.kind === 'event';
      if (entry.item.kind === 'period') {
        const a = xOf(entry.from), b = Math.max(a + 4, xOf(entry.to)), middle = y + CELL + track.get(item.id)! * (STRIP + 4) + STRIP / 2;
        const path = pathTrack([{ x: 0, y: middle, angle: 0, length: width }]), label = stripLabel(context, entry, path, a, b, 0);
        item.over.push(...strip(context, entry, path, a, b, 0, STRIP), ...label ?? []);
        item.box = { x: a, y: middle - STRIP / 2, width: b - a, height: STRIP };
        card = label === null;
      }
      if (card) {
        const index = columnOf(entry.from), at = floor[index]!, drawn = makeCard(context, fitted(entry), { maxWidth: column - 2 * CELL, lines: 3, description: columns < 5 ? 2 : 0 });
        item.over.push(...drawn.draw(left + index * column + CELL, at));
        item.box = { x: left + index * column + CELL, y: at, width: drawn.width, height: drawn.height };
        floor[index] = at + drawn.height + CELL;
      }
      items.push(item);
    }
    const height = Math.max(54, ...floor.map((value) => value - y + (value > cells ? 0 : -CELL / 2)));
    rows.push({ lane, y, height }); y += height;
  }
  if (rows.length === 0) y += 54;

  const radius = Math.min(theme.shape.card, 10), base: Mark[] = [...title.marks];
  // Une colonne sur deux se teinte : l'œil la suit d'une bande à l'autre.
  for (let i = 1; i < columns; i += 2) base.push({ kind: 'path', d: rectPath(left + i * column, body, column, y - body, 0), fill: context.line, opacity: 0.4 });
  base.push({ kind: 'path', d: rectPath(left, top, right - left, HEAD, radius), fill: context.ink });
  const name = (time: number): string => formatDate(fromFractionalYear(time + 1e-6, Number.isInteger(Math.round(time * 1e6) / 1e6) && bounds.every((bound, i) => i === 0 || bound - bounds[i - 1]! >= 0.99) ? 'year' : 'month'));
  for (let i = 0; i < columns; i++) {
    const full = context.text(`${name(bounds[i]!)} – ${name(bounds[i + 1]!)}`), short = context.text(name(bounds[i]!));
    const text = context.width(full, SMALL, true) <= column - 12 ? full : context.width(short, SMALL, true) <= column - 8 ? short : '';
    if (text !== '') base.push({ kind: 'text', x: n(left + (i + 0.5) * column), y: n(top + HEAD / 2 + 4), text, size: SMALL, color: context.paper, bold: true, anchor: 'middle' });
  }
  let grid = '';
  for (let i = 1; i < columns; i++) grid += `M ${n(left + i * column)} ${n(body)} V ${n(y)} `;
  if (grid !== '') base.push({ kind: 'path', d: grid, stroke: context.muted, width: 0.8, opacity: 0.35 });
  rows.forEach(({ lane, y: at, height }, index) => {
    if (index > 0) base.push({ kind: 'path', d: `M ${PAD} ${n(at)} H ${right}`, stroke: context.muted, width: 1, opacity: 0.6 });
    if (!named) return;
    const color = themeColors(lane.color ?? 'pierre', theme);
    base.push({ kind: 'path', d: rectPath(PAD, at + 3, side - 8, height - 6, radius), fill: color.fill, stroke: color.base, width: theme.shape.stroke });
    const lines = wrap(context, context.text(lane.name), LABEL, true, side - 26, 3);
    lines.forEach((line, i) => base.push({ kind: 'text', x: PAD + 9, y: n(at + height / 2 + LABEL * 0.35 + (i - (lines.length - 1) / 2) * 17), text: line, size: LABEL, color: color.text, bold: true }));
  });
  base.push({ kind: 'path', d: rectPath(named ? PAD : left, body, right - (named ? PAD : left), y - body, 0), stroke: context.ink, width: theme.shape.axis });
  return {
    width, height: Math.ceil(y + PAD), base, items,
    pointAt: (time) => ({ x: xOf(time), y: top + HEAD / 2 }),
    timeAt: (x) => { const place = Math.max(0, Math.min(columns, (x - left) / column)), i = Math.min(columns - 1, Math.floor(place)); return bounds[i]! + (place - i) * (bounds[i + 1]! - bounds[i]!); },
  };
}
