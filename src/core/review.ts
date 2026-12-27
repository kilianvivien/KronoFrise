/**
 * Relecture de la frise — PLAN-v2.md §5.12.
 *
 * Ce qu'un enseignant vérifie avant d'imprimer, sans IA et hors connexion. La
 * relecture signale, elle ne corrige rien ; elle ne juge pas non plus les
 * faits. Chaque point doit rester rare et sûr : une liste pleine de fausses
 * alertes n'est plus lue.
 */
import { DOC, NEW_ITEM_LABELS } from '../shared/strings';
import { compareDates } from './dates';
import { chronological, isWithinAxis, itemEnd, itemStart } from './document';
import { fold } from './search';
import type { Item, KronoDocument } from './types';

export type FindingKind =
  /** la frise porte encore son titre par défaut */
  | 'untitled'
  /** entièrement au-delà des bornes de l'axe : il déborde dans la marge, ou disparaît */
  | 'outside'
  /** dans une bande repliée : absent de l'impression */
  | 'collapsed'
  /** libellé vide ou resté à sa valeur de création */
  | 'unnamed'
  /** même libellé, mêmes dates */
  | 'duplicate'
  /** même libellé, dates différentes */
  | 'conflict';

export interface Finding {
  readonly kind: FindingKind;
  /** les éléments concernés, dans l'ordre du temps ; ceux d'un même doublon se suivent */
  readonly items: readonly Item[];
}

/** Points à vérifier, dans l'ordre où il est utile de les traiter. */
export function reviewDocument(doc: KronoDocument): Finding[] {
  const items = chronological(doc.items);
  const collapsed = new Set(doc.lanes.filter((lane) => lane.collapsed === true).map((lane) => lane.id));
  const defaults = Object.values(NEW_ITEM_LABELS).map(fold);
  const isUnnamed = (item: Item): boolean => fold(item.label) === '' || defaults.includes(fold(item.label));

  const byLabel = new Map<string, Item[]>();
  for (const item of items) {
    if (isUnnamed(item)) continue;
    const key = fold(item.label);
    byLabel.set(key, [...byLabel.get(key) ?? [], item]);
  }
  const repeated = [...byLabel.values()].filter((group) => group.length > 1);
  const sameDates = (group: readonly Item[]): boolean => group.every((item) =>
    item.kind === group[0]!.kind
    && compareDates(itemStart(item), itemStart(group[0]!)) === 0
    && compareDates(itemEnd(item), itemEnd(group[0]!)) === 0);

  const findings: Finding[] = [
    { kind: 'outside', items: items.filter((item) => !isWithinAxis(doc, item)) },
    { kind: 'collapsed', items: items.filter((item) => collapsed.has(item.laneId)) },
    { kind: 'unnamed', items: items.filter(isUnnamed) },
    { kind: 'duplicate', items: repeated.filter(sameDates).flat() },
    { kind: 'conflict', items: repeated.filter((group) => !sameDates(group)).flat() },
  ];
  return [
    ...(fold(doc.meta.title) === fold(DOC.untitled) && doc.items.length > 0 ? [{ kind: 'untitled', items: [] } as const] : []),
    ...findings.filter((finding) => finding.items.length > 0),
  ];
}

/** Nombre de points : un par élément, un pour le titre. */
export function findingCount(findings: readonly Finding[]): number {
  return findings.reduce((sum, { items }) => sum + Math.max(1, items.length), 0);
}
