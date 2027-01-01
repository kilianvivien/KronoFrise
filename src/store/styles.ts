/**
 * « Mes styles » : des réglages gardés sur l'appareil, pour que les frises
 * d'une même année se ressemblent. Chaque frise emporte une copie du sien :
 * supprimer un style n'en change aucune.
 */
import { createStore } from 'zustand/vanilla';
import * as z from 'zod';
import { newId } from '../core/ids';
import { styleSchema } from '../core/schema';
import type { DocumentStyle } from '../core/types';

const KEY = 'kronofrise:styles';
const MAX_STYLES = 24;
const savedSchema = z.object({ id: z.string().min(1), name: z.string().min(1), themeId: z.string().min(1), style: styleSchema.optional() }).strict();
export type SavedStyle = z.infer<typeof savedSchema>;

/** Une entrée abîmée, ou d'une version plus récente, est laissée de côté ; les autres restent. */
export function parseStyles(text: string | null): SavedStyle[] {
  try {
    const json: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(json) ? json.flatMap((entry) => { const result = savedSchema.safeParse(entry); return result.success ? [result.data] : []; }) : [];
  } catch { return []; }
}

function read(): SavedStyle[] {
  try { return parseStyles(window.localStorage.getItem(KEY)); } catch { return []; }
}

export const stylesStore = createStore<{ styles: SavedStyle[] }>(() => ({ styles: read() }));

function write(styles: SavedStyle[]): void {
  stylesStore.setState({ styles });
  try { window.localStorage.setItem(KEY, JSON.stringify(styles)); }
  catch { /* Stockage restreint : le style vaut pour cette session. */ }
}

/** Le même nom remplace : c'est ainsi qu'on met un style à jour. */
export function saveStyle(name: string, themeId: string, style: DocumentStyle | undefined): void {
  const saved: SavedStyle = { id: newId(), name, themeId, ...(style === undefined ? {} : { style }) };
  write([saved, ...stylesStore.getState().styles.filter((entry) => entry.name !== name)].slice(0, MAX_STYLES));
}
export function deleteStyle(id: string): void {
  write(stylesStore.getState().styles.filter((entry) => entry.id !== id));
}
