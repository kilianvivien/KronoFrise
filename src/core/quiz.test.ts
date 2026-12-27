import { describe, expect, it } from 'vitest';
import { apply } from './commands';
import { isWithinAxis } from './document';
import { antiquite, revolution, stress } from './fixtures';
import { setMask } from './pedagogy';
import { attempt, giveUp, NEW_QUIZ, quizDocument, quizItems, quizScore, slotAt } from './quiz';
import type { KronoDocument } from './types';
import { layout } from '../layout/layout';
import { makeScale } from '../layout/scale';

const ids = (doc: KronoDocument) => quizItems(doc).map((item) => item.id);

describe('quiz', () => {
  it('demande toute la frise, ou seulement ce que la fiche élève masque', () => {
    expect(ids(revolution)).toEqual(revolution.items.filter((item) => isWithinAxis(revolution, item)).map((item) => item.id));
    const [first, second] = revolution.items;
    const masked = apply(apply(revolution, setMask(first!.id, 'label')), setMask(second!.id, 'date'));
    expect(ids(masked)).toEqual([first!.id]);
  });

  it('ne demande jamais ce qu’on ne voit pas', () => {
    const lane = antiquite.lanes[0]!.id;
    const folded = { ...antiquite, lanes: antiquite.lanes.map((entry) => entry.id === lane ? { ...entry, collapsed: true } : entry) };
    expect(quizItems(folded).some((item) => item.laneId === lane)).toBe(false);
    const [item] = revolution.items;
    const outside = apply(revolution, { name: 'updateItems', label: 't', patches: [{ itemId: item!.id, patch: item!.kind === 'event' ? { date: { year: 1200 } } : { start: { year: 1200 }, end: { year: 1201 } } }] });
    expect(ids(outside)).not.toContain(item!.id);
  });

  it('lève le masque de ce qui est placé, sans toucher au document', () => {
    const [a, b] = ids(revolution);
    const before = structuredClone(revolution);
    const masks = quizDocument(revolution, { placed: [a!], missed: [] }).pedagogy.maskedItems;
    expect(masks.map((mask) => mask.itemId)).not.toContain(a);
    expect(masks).toContainEqual({ itemId: b, hide: 'label' });
    expect(quizDocument(revolution, NEW_QUIZ, true).pedagogy.maskedItems.every((mask) => mask.hide === 'both')).toBe(true);
    expect(revolution).toEqual(before);
  });

  it('garde la même géométrie du début à la fin : rien ne saute quand une étiquette se place', () => {
    for (const doc of [revolution, antiquite, stress]) {
      const boxes = (state: { placed: string[]; missed: string[] }) => {
        const scene = layout(quizDocument(doc, state), makeScale(doc.axis, 1200), { worksheet: true });
        return [...scene.events.map((event) => event.chip), ...scene.periods.map(({ x0, x1, y }) => ({ x0, x1, y }))];
      };
      expect(boxes({ placed: [], missed: [] })).toEqual(boxes({ placed: ids(doc), missed: [] }));
    }
  });

  it('compte juste du premier coup, et seulement cela', () => {
    const [a, b, c] = ids(revolution);
    let state = attempt(revolution, NEW_QUIZ, a!, a!).state;
    const wrong = attempt(revolution, state, b!, c!);
    expect(wrong.correct).toBe(false);
    state = attempt(revolution, wrong.state, b!, b!).state;
    state = giveUp(state, c!);
    expect(quizScore(revolution, state)).toMatchObject({ firstTry: 1, placed: 3, done: false });
    for (const id of ids(revolution)) state = giveUp(state, id);
    expect(quizScore(revolution, state)).toMatchObject({ firstTry: 1, done: true });
  });

  it('accepte l’un pour l’autre deux éléments de même libellé', () => {
    const [a, b] = ids(revolution);
    const twins = apply(revolution, { name: 'updateItems', label: 't', patches: [a!, b!].map((itemId) => ({ itemId, patch: { label: 'Traité de Paris' } })) });
    expect(attempt(twins, NEW_QUIZ, a!, b!)).toMatchObject({ correct: true, state: { placed: [b] } });
  });

  it('refuse un emplacement déjà rempli sans compter de faute', () => {
    const [a, b] = ids(revolution);
    const state = { placed: [a!], missed: [] };
    expect(attempt(revolution, state, b!, a!)).toEqual({ state, correct: false });
  });

  it('vise l’emplacement sous le doigt, sinon le plus proche à portée', () => {
    const slots = [{ id: 'a', x: 0, y: 0, width: 50, height: 20 }, { id: 'b', x: 70, y: 0, width: 50, height: 20 }];
    expect(slotAt(slots, 10, 10)).toBe('a');
    expect(slotAt(slots, 64, 10)).toBe('b');
    expect(slotAt(slots, 10, 60)).toBeNull();
  });
});
