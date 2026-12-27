import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createDocument, linearAxis } from '../core/document';
import { formatDate, parseDateInput } from '../core/dates';
import { parseDocument } from '../core/schema';
import type { EventItem, KronoDocument } from '../core/types';
import { ADVICES, adviceFor } from './advice';
import { COMMANDS } from './commands';
import { GUIDE_LIST, searchGuides } from './guides';
import { CHAPTERS } from './onboardingScene';
import { ADVICE, GUIDES } from './strings';

describe('guides', () => {
  it('chaque article est présent une fois, illustré, et mène quelque part de réel', () => {
    expect(GUIDE_LIST.map(({ id }) => id).sort()).toEqual(Object.keys(GUIDES.articles).sort());
    for (const { command, art } of GUIDE_LIST) {
      if (command !== undefined) expect(COMMANDS).toHaveProperty([command]);
      if ('stage' in art) expect(CHAPTERS.map(({ id }) => id)).toContain(art.stage);
    }
  });
  it('les réglages montrés du doigt existent dans l’interface', () => {
    const sources = ['Inspector', 'AxisEditor', 'Outline'].map((file) => readFileSync(`src/ui/${file}.tsx`, 'utf8')).join('');
    for (const spot of ['figure', 'theme', 'axis', 'lanes', 'titleBlock']) expect(sources).toContain(`data-guide="${spot}"`);
  });
  it.each([['vidéo', 'film'], ['SPIRALE', 'figures'], ['imprimer', 'export'], ['qr', 'link'], ['prehistoire', 'elastic'], ['excel', 'import'], ['trous', 'worksheet']])('« %s » trouve le guide %s', (query, id) => {
    expect(searchGuides(query)[0]?.id).toBe(id);
  });
  it('une recherche vide montre tout, une recherche absurde rien', () => {
    expect(searchGuides('  ')).toBe(GUIDE_LIST);
    expect(searchGuides('zzzz')).toEqual([]);
  });
  it('les dates données en exemple sont bien comprises ainsi', () => {
    for (const [typed, shown] of GUIDES.art.dates) expect(formatDate(parseDateInput(typed)!).replaceAll('\u00A0', ' ').replaceAll('\u202F', ' ')).toBe(shown);
  });
});

function doc(years: readonly number[], patch: Partial<KronoDocument> = {}): KronoDocument {
  const base = createDocument({ title: 'La Renaissance', axis: linearAxis({ year: 1000 }, { year: 2000 }) });
  const items = years.map((year, i): EventItem => ({ id: `e${i}`, kind: 'event', laneId: base.lanes[0]!.id, label: `E${i}`, color: i % 2 ? 'brique' : 'ocre', date: { year } }));
  return { ...base, items, ...patch };
}
const spaced = (count: number): number[] => Array.from({ length: count }, (_unused, i) => 1000 + (i * 1000) / count);

describe('conseils', () => {
  it('ne dit rien d’une frise vide, ni d’un modèle équilibré au départ', () => {
    expect(adviceFor(doc([]), [])).toBeNull();
    expect(adviceFor(doc([1200, 1500]), [])).toBeNull();
  });
  it('reconnaît chaque situation', () => {
    const untitled = doc([1100, 1300, 1700]);
    expect(adviceFor({ ...untitled, meta: { ...untitled.meta, title: 'Frise sans titre' } }, [])?.id).toBe('title');
    expect(adviceFor(doc([1100, 1785, 1789, 1790, 1792, 1794, 1799]), [])?.id).toBe('elastic');
    const plain = doc(spaced(7));
    expect(adviceFor({ ...plain, items: plain.items.map((item) => ({ ...item, color: 'ocre' })) }, [])?.id).toBe('colors');
    expect(adviceFor(doc(spaced(12)), [])?.id).toBe('lanes');
    expect(adviceFor(doc(spaced(8)), [])?.id).toBe('figure');
    expect(adviceFor(doc(spaced(6)), [])?.id).toBe('quiz');
    expect(adviceFor(doc(spaced(8), { figure: 'spiral' }), ['quiz'])?.id).toBe('film');
  });
  it('ne se répète pas, et finit par se taire', () => {
    const revolution = parseDocument(JSON.parse(readFileSync('src/core/fixtures/revolution.krono', 'utf8'))), seen: string[] = [];
    for (let next = adviceFor(revolution, seen); next; next = adviceFor(revolution, seen)) { expect(seen).not.toContain(next.id); seen.push(next.id); }
    expect(seen.length).toBeGreaterThan(1);
    expect(ADVICES.map(({ id }) => id).sort()).toEqual(Object.keys(ADVICE.cards).sort());
  });
});
