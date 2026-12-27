/**
 * Géométrie des cartes à réviser. À part du dessin : la boîte d'export compte
 * les pages sans charger pdf-lib.
 */
import { MARGIN, pageDimensions } from './paper';

export type CardsPerSheet = 8 | 10;

export const COLUMNS = 2;
export const { width: PAGE_WIDTH, height: PAGE_HEIGHT } = pageDimensions('a4', 'portrait');

export interface CardBox { x: number; y: number; width: number; height: number }

/** Place d'une carte sur sa page, en points ; le verso inverse les colonnes. */
export function cardBox(index: number, perSheet: CardsPerSheet, side: 'front' | 'back'): CardBox {
  const slot = index % perSheet;
  const column = side === 'front' ? slot % COLUMNS : COLUMNS - 1 - (slot % COLUMNS);
  const row = Math.floor(slot / COLUMNS);
  const width = (PAGE_WIDTH - MARGIN * 2) / COLUMNS;
  const height = (PAGE_HEIGHT - MARGIN * 2) / (perSheet / COLUMNS);
  return { x: MARGIN + column * width, y: PAGE_HEIGHT - MARGIN - (row + 1) * height, width, height };
}

/** Deux pages par feuille : le recto puis son verso. */
export function cardPageCount(count: number, perSheet: CardsPerSheet): number {
  return Math.ceil(count / perSheet) * 2;
}
