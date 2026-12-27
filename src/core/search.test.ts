import { describe, expect, it } from 'vitest';
import { FIXTURES } from './fixtures';
import { findItems, fold, matchScore } from './search';
import { addItems, apply } from './commands';
import { createDocument } from './document';
import type { Item, KronoDocument } from './types';

function frise(...items: { label: string; year: number; description?: string }[]): KronoDocument {
  const doc = createDocument();
  const lane = doc.lanes[0]!.id;
  return apply(doc, addItems(doc, items.map((item, index): Item => ({
    id: `i${index}`, laneId: lane, kind: 'event', color: 'brique', label: item.label, date: { year: item.year },
    ...(item.description === undefined ? {} : { description: item.description }),
  }))));
}
const labels = (doc: KronoDocument, query: string) => findItems(doc, query).map((item) => item.label);

describe('recherche', () => {
  it('ignore casse, accents, ligatures et apostrophes typographiques', () => {
    expect(fold('  L’Œuvre des ÉTATS  généraux ')).toBe("l'oeuvre des etats generaux");
    expect(matchScore('etats generaux', 'Ouverture des États généraux')).toBeGreaterThan(0);
  });

  it('exige tous les mots, dans n’importe quel ordre', () => {
    expect(matchScore('bastille prise', 'Prise de la Bastille')).toBeGreaterThan(0);
    expect(matchScore('prise versailles', 'Prise de la Bastille')).toBe(0);
  });

  it('préfère un début de mot à un milieu de mot', () => {
    expect(labels(frise({ label: 'La trêve', year: 1100 }, { label: 'Révolution', year: 1789 }), 'rev')).toEqual(['Révolution', 'La trêve']);
  });

  it('trouve par date et par description, après les libellés', () => {
    const doc = frise(
      { label: 'Serment', year: 1700, description: 'Prélude de Waterloo' },
      { label: 'Waterloo', year: 1815 },
    );
    expect(labels(doc, 'waterloo')).toEqual(['Waterloo', 'Serment']);
    expect(labels(doc, '1815')).toEqual(['Waterloo']);
  });

  it('ne prend pas la requête pour une expression régulière', () => {
    expect(labels(frise({ label: 'Traité (1er)', year: 1800 }), '(1er')).toEqual(['Traité (1er)']);
  });

  it('rend toute la frise dans l’ordre du temps pour une requête vide', () => {
    expect(labels(frise({ label: 'B', year: 2 }, { label: 'A', year: 1 }), ' ')).toEqual(['A', 'B']);
    for (const fixture of FIXTURES) expect(findItems(fixture.document, '')).toHaveLength(fixture.document.items.length);
  });
});
