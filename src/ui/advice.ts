/**
 * Les conseils contextuels — DESIGN.md §24. Règles pures sur l'état de la
 * frise : chacune reconnaît une situation où une fonction que l'on n'a pas
 * encore employée rendrait service. L'ordre est celui de l'utilité.
 */
import { itemStart } from '../core/document';
import { toFractionalYear } from '../core/dates';
import type { KronoDocument } from '../core/types';
import type { CommandId } from './commands';
import type { GuideId, Spot } from './guides';
import type { ADVICE} from './strings';
import { DOC } from './strings';

export type AdviceId = keyof typeof ADVICE.cards;
export type AdviceAction = { command: CommandId } | { spot: Spot } | { guide: GuideId };
export interface Advice { id: AdviceId; action: AdviceAction; when(doc: KronoDocument): boolean }

const untitled = (doc: KronoDocument): boolean => doc.meta.title.trim() === '' || doc.meta.title === DOC.untitled;

/** Au moins cinq événements dont l'essentiel tient dans un dixième de l'axe. */
function squeezed(doc: KronoDocument): boolean {
  const span = toFractionalYear(doc.axis.end) - toFractionalYear(doc.axis.start), times = doc.items.map((item) => toFractionalYear(itemStart(item))).sort((a, b) => a - b);
  const wanted = Math.ceil(times.length * 0.7);
  if (times.length < 5 || doc.axis.segments.length > 1) return false;
  return times.some((from, i) => { const to = times[i + wanted - 1]; return to !== undefined && to - from < span / 10; });
}

export const ADVICES: readonly Advice[] = [
  { id: 'title', action: { guide: 'title' }, when: (doc) => doc.items.length >= 3 && untitled(doc) },
  { id: 'elastic', action: { spot: 'axis' }, when: (doc) => doc.figure === undefined && squeezed(doc) },
  { id: 'colors', action: { guide: 'colors' }, when: (doc) => doc.items.length >= 6 && new Set(doc.items.map((item) => item.color)).size === 1 },
  { id: 'lanes', action: { spot: 'lanes' }, when: (doc) => doc.figure === undefined && doc.items.length >= 12 && doc.lanes.length === 1 },
  { id: 'figure', action: { spot: 'figure' }, when: (doc) => doc.figure === undefined && doc.items.length >= 8 && doc.lanes.length <= 2 },
  { id: 'quiz', action: { command: 'mode.quiz' }, when: (doc) => doc.items.length >= 6 && !untitled(doc) },
  { id: 'film', action: { command: 'file.film' }, when: (doc) => doc.items.length >= 8 && !untitled(doc) },
];

export function adviceFor(doc: KronoDocument, seen: readonly string[]): Advice | null {
  return ADVICES.find((advice) => !seen.includes(advice.id) && advice.when(doc)) ?? null;
}
