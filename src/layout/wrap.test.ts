import { describe, expect, it } from 'vitest';
import { apply } from '../core/commands';
import { revolution } from '../core/fixtures';
import type { Item, KronoDocument } from '../core/types';
import { approximateMeasurer } from './measure';
import { layout } from './layout';
import { makeScale } from './scale';

const LONG = 'Déclaration des droits de l’homme et du citoyen, adoptée par l’Assemblée nationale constituante';
const named = (label: string, pick: (item: Item) => boolean, patch: object = {}): KronoDocument => {
  const item = revolution.items.find(pick)!;
  return apply(revolution, { name: 'updateItems', label: 'setLabel', patches: [{ itemId: item.id, patch: { label, ...patch } }] });
};
const scene = (doc: KronoDocument, width = 1200) => layout(doc, makeScale(doc.axis, width), { measurer: approximateMeasurer });
const wide = (item: Item): boolean => item.label === 'Consulat et Empire';

describe('libellés sur plusieurs lignes', () => {
  it('coupe entre les mots un long libellé d’événement, sans en perdre un', () => {
    const event = scene(named(LONG, (item) => item.kind === 'event')).events.find(({ label }) => label === LONG)!;
    expect(event.labelLines!.length).toBeGreaterThan(1);
    expect(event.labelLines!.join(' ')).toBe(LONG);
    expect(event.chip.width).toBeLessThan(270);
    expect(event.chip.height).toBeGreaterThan(40);
  });
  it('agrandit une barre pour y écrire son libellé', () => {
    const { periods, events } = scene(named(LONG, wide)), period = periods.find(({ label }) => label === LONG)!;
    expect(period.labelInside).toBe(true);
    expect(period.labelWidth).toBeLessThan(period.x1 - period.x0);
    expect(period.height).toBeGreaterThan(24);
    // La rangée a grandi avec elle : rien ne passe dessous.
    for (const { chip } of events) expect(chip.x < period.x1 && chip.x + chip.width > period.x0 && chip.y < period.y + period.height && chip.y + chip.height > period.y).toBe(false);
  });
  it('garde à côté le libellé d’une barre trop étroite pour un mot', () => {
    const period = scene(revolution, 700).periods.find(({ label }) => label === 'Convention')!;
    expect(period.labelInside).toBe(false);
    expect(period.labelLines).toBeUndefined();
  });
  it('laisse tel quel un libellé qui tient', () => {
    expect(scene(revolution).events.every(({ labelLines }) => labelLines === undefined)).toBe(true);
  });
  it('pousse le libellé d’une accolade au-dessus d’elle', () => {
    const period = scene(named(LONG, wide, { shape: 'bracket' })).periods.find(({ label }) => label === LONG)!;
    expect(period.labelLines!.length).toBeGreaterThan(1);
  });
});
