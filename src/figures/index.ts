/**
 * Les représentations — DESIGN.md §22, docs/format.md §2.
 *
 * Mêmes données, autre dessin. Une figure est une liste de marques déjà
 * placées (`shared/marks.ts`) : l'écran, le SVG, le PNG, le PDF et le film
 * dessinent les mêmes. La frise à bandes, elle, garde sa mise en page propre
 * (`layout/`) et ses gestes.
 */
import type { FigureId, KronoDocument } from '../core/types';
import { cards } from './cards';
import { createContext, type Box, type Figure, type FigureOptions } from './context';
import { column, median } from './linear';
import { river } from './river';
import { dial, spiral } from './round';
import { serpentine } from './serpentine';
import { table } from './table';
import type { Context } from './context';

export type { Box, Figure, FigureItem, FigureOptions } from './context';

const BUILDERS: Record<FigureId, (context: Context, width?: number) => Figure> = { median, column, serpentine, dial, spiral, cards, river, table };

export function buildFigure(doc: KronoDocument, figure: FigureId, options: FigureOptions = {}): Figure {
  return BUILDERS[figure](createContext(doc, options), options.width);
}

export function figureBoxes(figure: Figure): Map<string, Box> {
  return new Map(figure.items.map((item) => [item.id, item.box]));
}
