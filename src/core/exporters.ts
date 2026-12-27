/**
 * La frise en texte et en tableau — PLAN-v2.md §5.14, docs/format.md §9.
 *
 * Le texte s'adresse à un lecteur d'écran, à une plage braille ou à un
 * copier-coller dans un cours. Le tableau est la réciproque de l'import
 * (`importers/csv.ts`) : ce qu'il écrit se relit.
 */
import { PALETTE } from '../shared/palette';
import { CSV_HEADER, TEXT_EXPORT } from '../shared/strings';
import { formatDate } from './dates';
import { chronological, maskOf } from './document';
import { itemDatesText } from './search';
import type { Item, KDate, KronoDocument } from './types';

/** Liste chronologique. `masked` applique les masques de la fiche élève. */
export function exportText(doc: KronoDocument, { masked = false } = {}): string {
  const named = doc.lanes.filter((lane) => lane.name !== '');
  const laneName = (item: Item): string => named.length < 2 ? '' : named.find((lane) => lane.id === item.laneId)?.name ?? '';
  const lines = [
    doc.meta.title,
    ...[doc.titleBlock?.subtitle, doc.meta.author].filter((text) => text !== undefined && text !== '') as string[],
    TEXT_EXPORT.summary(formatDate(doc.axis.start), formatDate(doc.axis.end), doc.items.length),
  ];
  for (const item of chronological(doc.items)) {
    const mask = masked ? maskOf(doc, item.id) : undefined;
    const dates = mask === 'date' || mask === 'both' ? TEXT_EXPORT.blank : itemDatesText(item);
    const label = mask === 'label' || mask === 'both' ? TEXT_EXPORT.blank : item.label;
    const lane = laneName(item);
    const details = [item.kind === 'period' ? TEXT_EXPORT.period : '', lane].filter((text) => text !== '').join(', ');
    lines.push('', `${dates}${TEXT_EXPORT.colon}${label}${details === '' ? '' : ` (${details})`}`);
    // Une description cite presque toujours l'élément : sur une fiche, elle le trahirait.
    if (item.description !== undefined && item.description !== '' && mask === undefined) lines.push(item.description);
  }
  return `${lines.join('\n')}\n`;
}

/** Séparateur « ; » : celui qu'attend un tableur réglé en français. */
export function exportCsv(doc: KronoDocument): string {
  const rows = chronological(doc.items).map((item) => [
    dateCell(item.kind === 'event' ? item.date : item.start),
    item.kind === 'event' ? '' : dateCell(item.end),
    item.label,
    item.description ?? '',
    PALETTE.find((color) => color.id === item.color)?.name ?? item.color,
    doc.lanes.find((lane) => lane.id === item.laneId)?.name ?? '',
  ]);
  // La marque d'ordre des octets fait lire les accents correctement à Excel.
  return `\uFEFF${[CSV_HEADER, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')}\r\n`;
}

/** Sans espace dans les milliers : la date reste lisible par l'import. */
function dateCell(date: KDate): string {
  return formatDate(date).replace(/(\d)[\u202F\u00A0](?=\d)/g, '$1');
}

function cell(value: string): string {
  // Un tableur exécute une cellule qui commence ainsi : l'apostrophe la garde
  // en texte, et l'import la retire.
  const safe = /^[=+@\t\r-]/.test(value) ? `'${value}` : value;
  return /[";\r\n]|^\s|\s$/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
