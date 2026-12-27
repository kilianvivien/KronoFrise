/**
 * Frise collective — PLAN-v2.md §5.13.
 *
 * Chaque groupe d'élèves rend sa frise ; elles se réunissent dans la frise
 * ouverte, une bande par groupe, sur un axe commun. Le tout est une seule
 * commande : un ⌘Z la défait.
 */
import { PALETTE } from '../shared/palette';
import { axisCovering } from './axis';
import { addItems, type Command } from './commands';
import { toFractionalYear } from './dates';
import { chronological, itemEnd, itemStart, linearAxis } from './document';
import { newId } from './ids';
import { YEAR_MAX, YEAR_MIN, type Axis, type Item, type KronoDocument, type Lane } from './types';

export interface MergeSource {
  /** nom du groupe : celui de sa bande */
  readonly name: string;
  readonly document: KronoDocument;
}

/** Des teintes éloignées l'une de l'autre, pour que deux bandes voisines se distinguent. */
const GROUP_COLORS = ['brique', 'ardoise', 'foret', 'ocre', 'prune', 'canard', 'terre', 'encre', 'olive', 'lie-de-vin']
  .filter((id) => PALETTE.some((color) => color.id === id));

export function mergeDocuments(doc: KronoDocument, sources: readonly MergeSource[], { colorByGroup = false } = {}): Command {
  const lanes: Lane[] = [];
  const items: Item[] = [];
  sources.forEach(({ name, document }, index) => {
    const color = colorByGroup ? GROUP_COLORS[index % GROUP_COLORS.length] : undefined;
    const lane: Lane = { id: newId(), name, ...(color === undefined ? {} : { color }) };
    lanes.push(lane);
    for (const item of chronological(document.items)) {
      const copy: Item = { ...item, id: newId(), laneId: lane.id, ...(color === undefined ? {} : { color }) };
      // Une rangée fixée dans une autre frise n'a plus de sens dans celle-ci.
      delete copy.pinnedRow;
      items.push(copy);
    }
  });

  // Dans une frise encore vide, la bande anonyme de départ ne sert plus à rien.
  const empty = doc.items.length === 0;
  const unused = empty ? doc.lanes.filter((lane) => lane.name === '') : [];
  const axis = empty ? commonAxis(sources, items) : axisCovering(doc.axis, items);
  return { name: 'batch', label: 'mergeDocuments', commands: [
    ...lanes.map((lane, index): Command => ({ name: 'insertLane', lane, at: doc.lanes.length + index })),
    ...unused.map((lane): Command => ({ name: 'removeLane', lane, at: doc.lanes.indexOf(lane) })).reverse(),
    addItems(doc, items),
    ...(axis === null ? [] : [{ name: 'setAxis', axis } as const]),
  ] };
}

/**
 * Axe d'une frise collective partie de rien. Les groupes ont souvent travaillé
 * sur le même modèle : son axe, coupures comprises, est alors conservé.
 */
function commonAxis(sources: readonly MergeSource[], items: readonly Item[]): Axis | null {
  const [first] = sources;
  if (first !== undefined && sources.every(({ document }) => JSON.stringify(document.axis) === JSON.stringify(first.document.axis))) {
    return axisCovering(first.document.axis, items) ?? first.document.axis;
  }
  if (items.length === 0) return null;
  const from = Math.floor(Math.min(...items.map((item) => toFractionalYear(itemStart(item)))));
  const to = Math.ceil(Math.max(...items.map((item) => toFractionalYear(itemEnd(item)))));
  const margin = Math.max(1, Math.round((to - from) * 0.05));
  return linearAxis({ year: Math.max(YEAR_MIN, from - margin) }, { year: Math.min(YEAR_MAX, to + margin) });
}
