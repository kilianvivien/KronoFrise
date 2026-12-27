/**
 * Recherche dans la frise et dans les commandes — PLAN-v2.md §5.8.
 *
 * Un enseignant tape « vercingetorix » ou « etats generaux » : la casse, les
 * accents et les ligatures ne doivent jamais empêcher de trouver.
 */
import { formatDate } from './dates';
import { chronological, itemEnd, itemStart } from './document';
import type { Item, KronoDocument } from './types';

/** Forme de comparaison : minuscules, sans accents, ligatures ouvertes, espaces simples. */
export function fold(text: string): string {
  return text
    .normalize('NFKD').replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’ʼ]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pertinence de `text` pour `query`, ou 0 si un mot de la requête manque.
 * Le début du texte vaut plus que le début d'un mot, qui vaut plus que le
 * milieu d'un mot : « rev » trouve « Révolution » avant « La trêve ».
 */
export function matchScore(query: string, text: string): number {
  const words = fold(query).split(' ').filter((word) => word !== '');
  if (words.length === 0) return 1;
  const target = fold(text);
  let score = 0;
  for (const word of words) {
    const at = target.indexOf(word);
    if (at < 0) return 0;
    const startsWord = at === 0 || new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(word)}`, 'u').test(target);
    score += at === 0 ? 4 : startsWord ? 3 : 1;
  }
  return score / words.length;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Dates d'un élément, telles qu'on les lit : « 1804 – 1814 ». */
export function itemDatesText(item: Item): string {
  const start = formatDate(itemStart(item));
  return item.kind === 'event' ? start : `${start} – ${formatDate(itemEnd(item))}`;
}

/**
 * Éléments qui répondent à la requête, les plus pertinents d'abord, puis dans
 * l'ordre chronologique. Le libellé prime sur la date, la date sur la
 * description. Une requête vide rend toute la frise, dans l'ordre du temps.
 */
export function findItems(doc: KronoDocument, query: string): Item[] {
  return chronological(doc.items)
    .map((item) => {
      const label = matchScore(query, item.label);
      if (label > 0) return { item, score: 20 + label };
      const dates = matchScore(query, itemDatesText(item));
      if (dates > 0) return { item, score: 10 + dates };
      return { item, score: matchScore(query, `${item.label} ${itemDatesText(item)} ${item.description ?? ''}`) };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);
}
