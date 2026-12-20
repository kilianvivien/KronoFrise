/**
 * Lire et écrire le format `.krono` — indépendamment de la plateforme.
 *
 * Choisir le fichier, l'écrire sur le disque ou le télécharger revient à
 * `platform/` (PLAN-v2.md §3.1) ; ici on ne fait que transformer du texte en
 * document validé, et l'inverse.
 */
import { importText } from '../core/importers';
import { migrate } from '../core/migrations';
import { parseDocument } from '../core/schema';
import type { KronoDocument } from '../core/types';
import { EDITOR, ERRORS } from '../ui/strings';

export const MAX_FILE_BYTES = 20 * 1024 * 1024;

function checkSize(text: string): void {
  if (new TextEncoder().encode(text).length > MAX_FILE_BYTES) throw new Error(EDITOR.fileTooLarge);
}

export function decodeFile(text: string): KronoDocument {
  checkSize(text);
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new Error(ERRORS.notAKronoFile); }
  return parseDocument(migrate(json));
}

/** Ouverture tolérante : `.krono`, export MiCetF ou tableau (docs/format.md §8). */
export function decodeAny(text: string): { document: KronoDocument; skipped: number[]; source: string } {
  checkSize(text);
  return importText(text);
}

export async function readAnyFile(file: File): Promise<{ document: KronoDocument; skipped: number[]; source: string }> {
  if (file.size > MAX_FILE_BYTES) throw new Error(EDITOR.fileTooLarge);
  return decodeAny(await file.text());
}

export function serializeFile(doc: KronoDocument, now = new Date()): string {
  const text = JSON.stringify(parseDocument({ ...doc, meta: { ...doc.meta, modifiedAt: now.toISOString() } }), null, 2);
  checkSize(text);
  return text;
}

/** Nom proposé au sélecteur d'enregistrement, dérivé du titre. */
export function kronoFilename(doc: KronoDocument): string {
  return `${doc.meta.title.replace(/[<>:"/\\|?*]/g, '_').trim() || EDITOR.defaultFilename}.krono`;
}
