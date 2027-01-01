import { describe, expect, it } from 'vitest';
import antiquiteRaw from '../core/fixtures/antiquite.krono?raw';
import revolutionRaw from '../core/fixtures/revolution.krono?raw';
import stressRaw from '../core/fixtures/stress.krono?raw';
import { createDocument } from '../core/document';
import { parseDocument } from '../core/schema';
import { toFractionalYear } from '../core/dates';
import { FIGURE_IDS } from '../core/types';
import { figureToSvgString } from '../renderer/renderToSvgString';
import { exportPdf } from '../export/pdf';
import { approximateMeasurer } from '../layout/measure';
import { THEMES } from '../themes';
import { backdrop } from '../themes/backdrop';
import { buildFigure } from '.';
import { spread, stack } from './context';
import { slices } from './table';
import { between, clampView, focusOn, overviewOf } from './view';

const antiquite = parseDocument(JSON.parse(antiquiteRaw)), revolution = parseDocument(JSON.parse(revolutionRaw)), stress = parseDocument(JSON.parse(stressRaw));

describe.each(FIGURE_IDS)('figure %s', (id) => {
  it('dessine chaque élément une fois, sans valeur indéfinie', () => {
    for (const doc of [antiquite, revolution]) {
      const figure = buildFigure(doc, id), svg = figureToSvgString({ figure, title: doc.meta.title });
      expect(figure.items.map((item) => item.id).sort()).toEqual(doc.items.map((item) => item.id).sort());
      expect(svg).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
  it('garde ses étiquettes dans la feuille', () => {
    for (const doc of [antiquite, revolution, stress]) {
      const { width, height, items } = buildFigure(doc, id);
      for (const { name, box } of items) {
        const inside = box.x > -14 && box.y > -14 && box.x + box.width < width + 14 && box.y + box.height < height + 14;
        expect(`${name} ${inside}`).toBe(`${name} true`);
      }
    }
  });
  it('ne recouvre aucune étiquette d’événement par une autre', () => {
    // La spirale numérote : ses pastilles se touchent, sa légende non.
    if (id === 'spiral') return;
    const boxes = buildFigure(revolution, id).items.filter((item) => item.kind === 'event');
    for (const a of boxes) for (const b of boxes) {
      if (a.id >= b.id) continue;
      const apart = a.box.x + a.box.width <= b.box.x + 0.5 || b.box.x + b.box.width <= a.box.x + 0.5 || a.box.y + a.box.height <= b.box.y + 0.5 || b.box.y + b.box.height <= a.box.y + 0.5;
      expect(`${a.name} / ${b.name} ${apart}`).toBe(`${a.name} / ${b.name} true`);
    }
  });
  it('garde chaque libellé couché à la longueur de sa ligne', () => {
    for (const { over } of buildFigure(antiquite, id).items) for (const mark of over) if (mark.kind === 'pathText') {
      const length = mark.points.reduce((sum, [x, y], i) => i === 0 ? 0 : sum + Math.hypot(x - mark.points[i - 1]![0], y - mark.points[i - 1]![1]), 0);
      expect(length).toBeGreaterThanOrEqual(approximateMeasurer.measure(mark.text, mark.size, 600));
    }
  });
  it('retrouve une date depuis son point', () => {
    const figure = buildFigure(revolution, id);
    if (!figure.timeAt) { expect(id).toBe('cards'); return; }
    for (const year of [1775, 1789, 1801.5, 1812, 1828]) {
      const { x, y } = figure.pointAt(year);
      expect(Math.abs(figure.timeAt(x, y) - year)).toBeLessThan(0.6);
    }
  });
  it('ne souffle pas les réponses d’une fiche élève', () => {
    const doc = structuredClone(revolution);
    doc.pedagogy.maskedItems = doc.items.map((item) => ({ itemId: item.id, hide: 'both' }));
    const svg = figureToSvgString({ figure: buildFigure(doc, id, { worksheet: true }), title: '' });
    for (const item of doc.items) expect(svg).not.toContain(item.label);
  });
  it('supporte une frise vide', () => {
    const figure = buildFigure(createDocument(), id);
    expect(figure.items).toEqual([]);
    expect(figureToSvgString({ figure, title: '' })).not.toMatch(/NaN|Infinity/);
  });
  it('s’imprime sur une seule feuille, corrigé en plus', async () => {
    const { PDFDocument } = await import('pdf-lib');
    const doc = { ...antiquite, figure: id, pedagogy: { maskedItems: [{ itemId: antiquite.items[0]!.id, hide: 'both' as const }] } };
    const pdf = await PDFDocument.load(await exportPdf(doc, { size: 'a4', orientation: 'landscape', wall: false, worksheet: true, answerKey: true }));
    expect(pdf.getPageCount()).toBe(2);
  });
});

it('étire l’axe central sur une frise murale', async () => {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.load(await exportPdf({ ...antiquite, figure: 'median' }, { size: 'a4', orientation: 'landscape', wall: true, pages: 3 }));
  expect(pdf.getPageCount()).toBeGreaterThan(1);
});
it('place le début et la fin de l’axe aux bouts du cadran, sans les confondre', () => {
  const figure = buildFigure(revolution, 'dial');
  const a = figure.pointAt(toFractionalYear(revolution.axis.start)), b = figure.pointAt(toFractionalYear(revolution.axis.end));
  expect(a.x).toBeGreaterThan(b.x + 40);
});
it('empile sans recouvrir, et répartit une colonne sans déborder', () => {
  const placed = stack([{ value: 'a', anchor: 100, width: 80, height: 20 }, { value: 'b', anchor: 120, width: 80, height: 20 }, { value: 'c', anchor: 300, width: 80, height: 20 }], 0, 400);
  expect(placed.find((card) => card.value === 'a')!.row).toBe(1);
  expect(placed.find((card) => card.value === 'c')!.row).toBe(0);
  expect(spread([10, 12, 14], [20, 20, 20], 0, 100, 5)).toEqual([0, 25, 50]);
  expect(spread([95, 96], [20, 20], 0, 100, 5)).toEqual([55, 80]);
});
it('cadre sans sortir du dessin, et voyage de bout en bout', () => {
  const size = { width: 1000, height: 500 }, all = overviewOf(size, 1);
  expect(all).toEqual({ x: 0, y: -250, width: 1000, height: 1000 });
  const near = focusOn(size, { x: 900, y: 10, width: 80, height: 30 }, 2);
  expect(near.x + near.width).toBeLessThanOrEqual(1000);
  expect(near.y).toBeGreaterThanOrEqual(0);
  expect(between(all, near, 0)).toEqual(all);
  expect(between(all, near, 1)).toEqual(near);
  expect(clampView({ x: -50, y: 480, width: 100, height: 100 }, size)).toEqual({ x: 0, y: 400, width: 100, height: 100 });
});
it.each(THEMES)('le papier de $name tient dans la feuille', (theme) => {
  for (const [width, height] of [[1200, 700], [300, 120]] as const) {
    const text = JSON.stringify(backdrop(theme, width, height));
    expect(text).not.toMatch(/NaN|null/);
  }
});
it('découpe l’axe en tranches rondes, segment par segment', () => {
  const axis = (start: number, ...until: number[]) => ({ start: { year: start }, end: { year: until.at(-1)! }, segments: until.map((year) => ({ until: { year }, weight: 1 })) });
  expect(slices(axis(1770, 1830), 6)).toEqual([1770, 1780, 1790, 1800, 1810, 1820, 1830]);
  expect(slices(axis(-3000, 0, 2000), 4)).toEqual([-3000, -1999, 0, 1000, 2000]);
  expect(slices(axis(1789, 1790), 6)).toHaveLength(7);
  expect(slices(axis(-300000, 2000), 6).length).toBeLessThan(9);
});
