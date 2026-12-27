import { describe, expect, it } from 'vitest';
import { createDocument, linearAxis } from './document';
import { grandesPeriodes, revolution } from './fixtures/index';
import { findingCount, reviewDocument } from './review';
import type { EventItem, KronoDocument } from './types';

const base = createDocument({ title: 'Essai', axis: linearAxis({ year: 1700 }, { year: 1900 }) });
const event = (id: string, label: string, year: number, patch: Partial<EventItem> = {}): EventItem =>
  ({ id, laneId: base.lanes[0]!.id, kind: 'event', color: 'brique', label, date: { year }, ...patch });
const withItems = (...items: EventItem[]): KronoDocument => ({ ...base, items });
const found = (doc: KronoDocument) => reviewDocument(doc).map(({ kind, items }) => [kind, items.map((item) => item.id)]);

describe('relecture', () => {
  it('signale « Les Trois Glorieuses », hors de l’axe de la Révolution', () => {
    const outside = reviewDocument(revolution).find(({ kind }) => kind === 'outside');
    expect(outside?.items.map((item) => item.label)).toEqual(['Les Trois Glorieuses']);
  });

  it('ne trouve rien à redire à une frise saine', () => {
    expect(reviewDocument(grandesPeriodes)).toEqual([]);
    expect(reviewDocument(createDocument())).toEqual([]);
  });

  it('repère les libellés vides ou restés par défaut, sans les prendre pour des doublons', () => {
    expect(found(withItems(event('a', 'Nouvel événement', 1789), event('b', 'Nouvel événement', 1789), event('c', ' ', 1800))))
      .toEqual([['unnamed', ['a', 'b', 'c']]]);
  });

  it('distingue un doublon d’un désaccord sur la date, sans casse ni accents', () => {
    expect(found(withItems(event('a', 'Sacre', 1804), event('b', 'Édit', 1787), event('c', 'SACRE', 1804), event('d', 'edit', 1788))))
      .toEqual([['duplicate', ['a', 'c']], ['conflict', ['b', 'd']]]);
  });

  it('signale les éléments d’une bande repliée et le titre par défaut', () => {
    const doc = { ...withItems(event('a', 'Sacre', 1804)), meta: { ...base.meta, title: 'Frise sans titre' }, lanes: [{ ...base.lanes[0]!, collapsed: true }] };
    expect(found(doc)).toEqual([['untitled', []], ['collapsed', ['a']]]);
    expect(findingCount(reviewDocument(doc))).toBe(2);
  });
});
