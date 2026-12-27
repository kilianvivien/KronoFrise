import { describe, expect, it } from 'vitest';
import { apply, invert } from './commands';
import { createDocument, isWithinAxis } from './document';
import { antiquite, grandesPeriodes, revolution } from './fixtures/index';
import { mergeDocuments } from './merge';
import { parseDocument } from './schema';

const sources = [{ name: 'Groupe A', document: revolution }, { name: 'Groupe B', document: antiquite }];

describe('réunir des frises', () => {
  it('donne une bande par groupe et un axe commun à une frise vide', () => {
    const doc = createDocument();
    const merged = parseDocument(apply(doc, mergeDocuments(doc, sources)));
    expect(merged.lanes.map((lane) => lane.name)).toEqual(['Groupe A', 'Groupe B']);
    expect(merged.items).toHaveLength(revolution.items.length + antiquite.items.length);
    expect(merged.items.every((item) => isWithinAxis(merged, item))).toBe(true);
    expect(merged.meta).toEqual(doc.meta);
  });

  it('garde ce que contenait la frise ouverte, et l’axe ne fait que s’étendre', () => {
    const merged = parseDocument(apply(revolution, mergeDocuments(revolution, sources)));
    expect(merged.lanes).toHaveLength(revolution.lanes.length + 2);
    expect(merged.items.slice(0, revolution.items.length)).toEqual(revolution.items);
    expect(merged.axis.start.year).toBeLessThan(antiquite.axis.start.year + 400);
  });

  it('s’annule en une fois, à l’identique', () => {
    for (const doc of [createDocument(), revolution, { ...createDocument(), lanes: [{ id: 'a', name: '' }, { id: 'b', name: 'Arts' }, { id: 'c', name: '' }] }]) {
      const command = mergeDocuments(doc, sources);
      expect(apply(apply(doc, command), invert(doc, command))).toEqual(doc);
    }
  });

  it('reprend l’axe élastique quand tous les groupes sont partis du même modèle', () => {
    const doc = createDocument();
    const merged = apply(doc, mergeDocuments(doc, [{ name: 'A', document: grandesPeriodes }, { name: 'B', document: grandesPeriodes }]));
    expect(merged.axis).toEqual(grandesPeriodes.axis);
    expect(new Set(merged.items.map((item) => item.id)).size).toBe(merged.items.length);
    parseDocument(merged);
  });

  it('colore chaque groupe à la demande', () => {
    const doc = createDocument();
    const merged = apply(doc, mergeDocuments(doc, sources, { colorByGroup: true }));
    for (const lane of merged.lanes) {
      expect(new Set(merged.items.filter((item) => item.laneId === lane.id).map((item) => item.color))).toEqual(new Set([lane.color]));
    }
  });

  it('accepte des frises vides', () => {
    const doc = createDocument();
    const one = { name: 'A', document: createDocument() };
    const other = { name: 'B', document: { ...createDocument(), axis: revolution.axis } };
    expect(parseDocument(apply(doc, mergeDocuments(doc, [one, other]))).axis).toEqual(doc.axis);
  });
});
