/**
 * Vignettes : une planche de cartes dans l'ordre chronologique. Elle ne dit pas
 * les durées ; chaque carte porte donc un petit axe qui situe l'élément.
 */
import { makeScale } from '../layout/scale';
import { framed, n, rectPath, type Mark } from '../shared/marks';
import { blank, numberDisc, shadow, SMALL, titleMarks, wrap, type Context, type Figure } from './context';

const PAD = 24;
const GAP = 22;
const PICTURE = 124;

export function cards(context: Context, width = 1200): Figure {
  const { entries, theme } = context, title = titleMarks(context, width), top = PAD + title.height;
  const columns = Math.max(1, Math.min(4, entries.length)), outer = width - 2 * PAD;
  const side = entries.length < 3 ? Math.min(420, (outer - (columns - 1) * GAP) / columns) : (outer - (columns - 1) * GAP) / columns;
  const start = PAD + (outer - columns * side - (columns - 1) * GAP) / 2, inner = side - 32;
  const lanes = context.doc.lanes.filter((lane) => lane.name.trim() !== '').length > 1 ? new Map(context.doc.lanes.map((lane) => [lane.id, lane.name])) : null;
  const scale = makeScale(context.doc.axis, inner, 0, 1);
  const drafts = entries.map((entry) => {
    const picture = entry.item.image, credit = picture?.credit?.trim() ? wrap(context, context.text(picture.credit.trim()), 10, false, inner, 1)[0]! : '';
    const label = entry.hideLabel ? [''] : wrap(context, entry.label, 15, true, inner, 3);
    const text = entry.hideLabel ? [] : wrap(context, context.text(entry.item.description ?? ''), 12, false, inner, 6);
    return { entry, picture, credit, label, text, height: (credit === '' ? 0 : 14) + (picture === undefined ? 8 : PICTURE + 4) + 34 + label.length * 19 + text.length * 16 + 38 };
  });
  const items: Figure['items'] = [], base: Mark[] = [...title.marks];
  let y = top;
  for (let row = 0; row * columns < drafts.length; row++) {
    const mine = drafts.slice(row * columns, (row + 1) * columns), height = Math.max(...mine.map((draft) => draft.height));
    mine.forEach(({ entry, picture, credit, label, text }, column) => {
      const x = start + column * (side + GAP), index = row * columns + column, { colors } = entry;
      if (index + 1 < drafts.length && column + 1 < columns) base.push({ kind: 'path', d: `M ${n(x + side + GAP / 2 - 3)} ${n(y + height / 2 - 6)} l 6 6 l -6 6`, stroke: context.muted, width: 2, round: true });
      const paper: Mark[] = [
        ...shadow(context, x, y, side, height, theme.shape.card + 2),
        { kind: 'path', d: rectPath(x, y, side, height, theme.shape.card + 2), fill: context.paper, stroke: colors.base, width: Math.max(1.25, theme.shape.stroke) },
        // Une teinte de l'élément sur son papier ; l'encre du texte reste celle du thème.
        { kind: 'path', d: rectPath(x + 1, y + 1, side - 2, 7, 0), fill: colors.base },
      ];
      let at = y + 8;
      if (picture !== undefined) { paper.push(framed(picture, x + 1, at, side - 2, PICTURE, { color: colors.base, radius: 0, inks: [colors.base, context.paper] })); at += PICTURE; }
      paper.push(...numberDisc(context, entry, index + 1, x + 25, at + 20));
      const lane = lanes?.get(entry.item.laneId) ?? '';
      const dates = lane.trim() === '' ? entry.dates : `${entry.dates} · ${context.text(lane)}`;
      if (entry.hideDate) paper.push(blank(x + 42, at + 24, 90, context.ink));
      else paper.push({ kind: 'text', x: n(x + 42), y: n(at + 24), text: wrap(context, dates, SMALL, true, inner - 26, 1)[0] ?? '', size: SMALL, color: context.muted, bold: true });
      at += 34 + 16;
      if (entry.hideLabel) paper.push(blank(x + 16, at, inner, context.ink));
      for (const line of label) { if (line !== '') paper.push({ kind: 'text', x: n(x + 16), y: n(at), text: line, size: 15, color: context.ink, bold: true }); at += 19; }
      for (const line of text) { paper.push({ kind: 'text', x: n(x + 16), y: n(at), text: line, size: 12, color: context.muted }); at += 16; }
      if (credit !== '') paper.push({ kind: 'text', x: n(x + 16), y: n(at - 2), text: credit, size: 10, color: context.muted, opacity: 0.85 });
      const axis = n(y + height - 14), left = x + 16, a = Math.max(0, Math.min(inner, scale.timeToX(entry.from))), b = Math.max(0, Math.min(inner, scale.timeToX(entry.to, 'left')));
      paper.push({ kind: 'path', d: `M ${n(left)} ${axis} h ${n(inner)}`, stroke: context.muted, width: 1.25, opacity: 0.5 });
      if (!entry.hideDate) paper.push(entry.item.kind === 'event' ? { kind: 'circle', x: n(left + a), y: axis, r: 4, fill: colors.base }
        : { kind: 'path', d: `M ${n(left + a)} ${axis} H ${n(left + Math.max(b, a + 3))}`, stroke: colors.base, width: 6, round: true });
      items.push({ id: entry.item.id, kind: entry.item.kind, name: entry.name, under: [], over: paper, box: { x, y, width: side, height } });
    });
    y += height + GAP;
  }
  const height = Math.ceil(Math.max(y - GAP + PAD, top + 300));
  return {
    width, height, base, items,
    // Sans échelle, une date se situe par la carte qui la précède.
    pointAt: (time) => {
      const next = entries.findIndex((entry) => entry.from > time), index = Math.max(0, (next < 0 ? entries.length : next) - 1), box = items[index]?.box;
      return box === undefined ? { x: width / 2, y: height / 2 } : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    },
  };
}
