/**
 * Import CSV / presse-papiers — docs/format.md §8.2.
 *
 * Les professeurs ont déjà leurs listes dans un tableur : on accepte `;`, `,`
 * ou une tabulation, on reconnaît les colonnes par leur en-tête (sans tenir
 * compte de la casse ni des accents), et on lit les dates avec le même
 * analyseur que l'inspecteur — « v. 800 », « -52 », « XVIe siècle ».
 *
 * Une ligne illisible n'interrompt jamais l'import : elle est signalée.
 */
import { DOC } from '../../shared/strings';
import { compareDates, parseDateInput, toFractionalYear } from '../dates';
import { linearAxis } from '../document';
import { newId } from '../ids';
import { SCHEMA_VERSION, YEAR_MAX, YEAR_MIN, type Item, type KDate, type KronoDocument, type Lane } from '../types';
import { paletteFor } from './micetfColors';
import { PALETTE } from '../../shared/palette';

export interface CsvImport {
  document: KronoDocument;
  /** numéros des lignes ignorées (1 = première ligne de données) */
  skipped: number[];
}

const SEPARATORS = [';', '\t', ','] as const;

/** Le séparateur est celui qui découpe le plus la première ligne. */
export function detectSeparator(firstLine: string): string {
  let best: string = SEPARATORS[0];
  let count = -1;
  for (const separator of SEPARATORS) {
    const found = firstLine.split(separator).length;
    if (found > count) { count = found; best = separator; }
  }
  return best;
}

/** « Libellé », « libelle », « LIBELLÉ » — même colonne. */
function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^"|"$/g, '');
}

const COLUMNS: Record<'start' | 'end' | 'label' | 'description' | 'color' | 'lane', readonly string[]> = {
  start: ['date', 'debut', 'annee', 'an'],
  end: ['fin', 'jusqu_a', 'jusqua'],
  label: ['libelle', 'titre', 'nom', 'evenement', 'texte'],
  description: ['description', 'detail', 'details', 'note'],
  color: ['couleur', 'color'],
  lane: ['bande'],
};

/**
 * Cellules du tableau. Un guillemet n'ouvre une cellule qu'à son début : il
 * peut alors contenir séparateurs et retours à la ligne, comme l'écrivent les
 * tableurs. Un guillemet jamais refermé ne doit pas avaler la suite du fichier :
 * on relit alors ligne par ligne.
 */
function readTable(text: string, separator: string): string[][] {
  const table = readCells(text, separator) ?? text.split(/\r?\n/).flatMap((line) => readCells(line, separator) ?? [line.split(separator)]);
  return table.map((row) => row.map((cell) => cell.trim())).filter((row) => row.some((cell) => cell !== ''));
}

function readCells(text: string, separator: string): string[][] | null {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i] as string;
    if (quoted) {
      if (char !== '"') current += char;
      else if (text[i + 1] === '"') { current += '"'; i++; }
      else quoted = false;
    } else if (char === '"' && current.trim() === '') { quoted = true; current = ''; }
    else if (char === separator) { row.push(current); current = ''; }
    else if (char === '\n') { row.push(current); rows.push(row); row = []; current = ''; }
    else current += char;
  }
  if (quoted) return null;
  row.push(current);
  return [...rows, row];
}

/** L'apostrophe que l'export met devant une cellule qu'un tableur exécuterait. */
function plainText(value: string): string {
  return value.replace(/^'(?=[=+@-])/, '').trim();
}

function colorOf(value: string): string {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  const wanted = normalizeHeader(value);
  const entry = PALETTE.find((color) => normalizeHeader(color.name) === wanted || color.id === wanted);
  return entry?.id ?? paletteFor(wanted);
}

export interface CsvRows {
  items: Item[];
  /** numéros des lignes ignorées (1 = première ligne de données) */
  skipped: number[];
}

/**
 * Lignes d'un tableau converties en éléments d'une bande donnée. Sert à
 * l'import d'un fichier comme au collage dans une frise déjà ouverte.
 * `laneFor` reçoit la colonne « bande », vide si le tableau n'en a pas.
 */
export function csvItems(text: string, laneFor: (name: string) => string): CsvRows {
  const content = text.trim();
  if (content === '') throw new Error(EMPTY);
  const table = readTable(content, detectSeparator(content.split(/\r?\n/, 1)[0] as string));
  if (table.length === 0) throw new Error(EMPTY);
  const header = (table[0] as string[]).map(normalizeHeader);

  const index = { start: -1, end: -1, label: -1, description: -1, color: -1, lane: -1 };
  for (const key of Object.keys(index) as (keyof typeof index)[]) {
    index[key] = header.findIndex((cell) => (COLUMNS[key] ?? []).includes(cell));
  }
  // Sans en-tête reconnu, on suppose l'ordre canonique « date ; libellé ; description ».
  const hasHeader = index.start >= 0 || index.label >= 0;
  if (!hasHeader) { index.start = 0; index.label = 1; index.description = 2; }

  const items: Item[] = [];
  const skipped: number[] = [];
  const rows = hasHeader ? table.slice(1) : table;

  rows.forEach((cells, offset) => {
    const cell = (position: number): string => (position >= 0 ? cells[position] ?? '' : '');
    const start = parseDateInput(cell(index.start));
    const label = plainText(cell(index.label));
    if (start === null || label === '') { skipped.push(offset + 1); return; }
    const description = plainText(cell(index.description));
    const color = cell(index.color).trim();
    const base = {
      id: newId(), laneId: laneFor(plainText(cell(index.lane))), label,
      color: color === '' ? 'brique' : colorOf(color),
      ...(description === '' ? {} : { description }),
    };
    const end = parseDateInput(cell(index.end));
    if (end !== null && compareDates(start, end) < 0) {
      items.push({ ...base, kind: 'period', start, end, shape: 'bar' });
    } else {
      items.push({ ...base, kind: 'event', date: start });
    }
  });

  return { items, skipped };
}

export function importCsv(text: string, now = new Date()): CsvImport {
  const lanes = new Map<string, Lane>();
  const { items, skipped } = csvItems(text, (name) => {
    const lane = lanes.get(name) ?? { id: newId(), name: name === '' ? DOC.defaultLaneName : name };
    lanes.set(name, lane);
    return lane.id;
  });
  if (items.length === 0) throw new Error(EMPTY);

  const stamp = now.toISOString();
  return {
    document: {
      schema: SCHEMA_VERSION,
      id: newId(),
      meta: { title: DOC.importedTitle, createdAt: stamp, modifiedAt: stamp },
      axis: axisFor(items),
      themeId: 'manuel-scolaire',
      lanes: [...lanes.values()],
      items,
      pedagogy: { maskedItems: [] },
    },
    skipped,
  };
}

/** L'axe encadre les éléments importés, arrondi à une décennie de marge. */
function axisFor(items: readonly Item[]): KronoDocument['axis'] {
  const years = items.flatMap((item) => item.kind === 'event'
    ? [toFractionalYear(item.date)]
    : [toFractionalYear(item.start), toFractionalYear(item.end)]);
  const min = Math.floor(Math.min(...years));
  const max = Math.ceil(Math.max(...years));
  const margin = Math.max(1, Math.round((max - min) * 0.05));
  const start: KDate = { year: Math.max(YEAR_MIN, min - margin) };
  const end: KDate = { year: Math.min(YEAR_MAX, max + margin) };
  return linearAxis(start, end);
}

/** Message d'erreur d'un collage vide ou incompréhensible. */
export const EMPTY = 'Aucune ligne exploitable. Attendu : une date, un libellé, et éventuellement une fin, une description et une couleur.';
