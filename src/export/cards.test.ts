import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { revolution } from '../core/fixtures/index';
import { cardBox, cardPageCount, PAGE_WIDTH } from './cardLayout';
import { exportCards, wrapText } from './cards';

describe('cartes à réviser', () => {
  it('le verso est le miroir du recto, sur le bord long', () => {
    for (const perSheet of [8, 10] as const) for (let index = 0; index < perSheet; index++) {
      const front = cardBox(index, perSheet, 'front'), back = cardBox(index, perSheet, 'back');
      expect(back.x).toBeCloseTo(PAGE_WIDTH - front.x - front.width);
      expect(back.y).toBe(front.y);
      expect(front.y).toBeGreaterThan(0);
    }
  });

  it('imprime chaque recto suivi de son verso, en A4', async () => {
    const pdf = await PDFDocument.load(await exportCards(revolution, { perSheet: 8 }));
    expect(pdf.getPageCount()).toBe(cardPageCount(revolution.items.length, 8));
    expect(pdf.getPageCount() % 2).toBe(0);
    expect(pdf.getPage(0).getWidth()).toBeCloseTo(595.28, 0);
  }, 20_000);

  it('supporte un texte trop long pour sa carte', async () => {
    const long = 'Déclaration des droits de l’homme et du citoyen '.repeat(60);
    const doc = { ...revolution, items: revolution.items.map((item) => ({ ...item, label: long, description: long })) };
    await expect(exportCards(doc, { perSheet: 10 })).resolves.toBeInstanceOf(Uint8Array);
  }, 20_000);

  it('coupe aux espaces, et un mot trop large en son milieu', () => {
    const measure = (line: string): number => line.length;
    expect(wrapText('la prise de la Bastille', 8, measure)).toEqual(['la prise', 'de la', 'Bastille']);
    expect(wrapText('anticonstitutionnel', 8, measure)).toEqual(['anticons', 'titution', 'nel']);
  });
});
