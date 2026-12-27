/**
 * Recherche dans Wikidata — PLAN-v2.md §5.1.
 *
 * Couche extérieure : `core/` ne l'importe jamais, et rien ne part sur le
 * réseau tant que l'enseignant n'a pas lancé une recherche. Les deux API
 * acceptent les requêtes d'un navigateur (`origin=*`) : pas de serveur à nous.
 *
 * Tout ce qui revient est traité comme une donnée étrangère : lu champ par
 * champ, et affiché comme du texte.
 */
import { centuryStartYear, compareDates, daysInMonth, formatDate, yearFromBc } from '../core/dates';
import { newId } from '../core/ids';
import { YEAR_MAX, YEAR_MIN, type Item, type ItemImage, type KDate } from '../core/types';
import { WIKIDATA } from '../ui/strings';

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
/** « mul » porte les noms propres identiques dans toutes les langues. */
const LANGUAGES = ['fr', 'mul', 'en'];
const MAX_POSITIONS = 6;
/** Une des tailles de vignette que Wikimedia sert sans la recalculer. */
const THUMB_WIDTH = 500;

export interface Candidate { id: string; label: string; description: string }

/** Une étendue de temps qu'on peut insérer : la vie, un règne, une bataille. */
export interface Span { kind: string; start: KDate; end?: KDate }
export interface Entity extends Candidate { spans: Span[]; imageFile?: string }
export interface Portrait { url: string; credit: string }

type Json = Record<string, unknown>;
type Fetch = typeof fetch;
interface Request { signal?: AbortSignal; fetcher?: Fetch }

async function call(api: string, params: Record<string, string>, { signal, fetcher = fetch }: Request): Promise<Json> {
  let response: Response;
  try {
    response = await fetcher(`${api}?${new URLSearchParams({ ...params, format: 'json', origin: '*' }).toString()}`, signal ? { signal } : {});
  } catch (cause) {
    if (signal?.aborted) throw cause;
    throw new Error(WIKIDATA.offline, { cause });
  }
  if (!response.ok) throw new Error(WIKIDATA.unavailable);
  const body = object(await response.json().catch(() => null));
  if (body === null || body.error !== undefined) throw new Error(WIKIDATA.unavailable);
  return body;
}

export async function searchEntities(query: string, request: Request = {}): Promise<Candidate[]> {
  const body = await call(WIKIDATA_API, {
    action: 'wbsearchentities', search: query.trim(), language: 'fr', uselang: 'fr', type: 'item', limit: '8',
  }, request);
  return list(body.search).flatMap((entry) => {
    const hit = object(entry);
    if (hit === null || typeof hit.id !== 'string') return [];
    return [{ id: hit.id, label: text(hit.label) || hit.id, description: text(hit.description) }];
  });
}

export async function readEntity(candidate: Candidate, request: Request = {}): Promise<Entity> {
  const entity = object((await getEntities([candidate.id], 'labels|descriptions|claims', request))[candidate.id]) ?? {};
  const claims = object(entity.claims) ?? {};
  const spans: Span[] = [];
  const add = (kind: string, start: KDate | null, end: KDate | null): void => {
    const span = makeSpan(kind, start, end);
    if (span && !spans.some((known) => known.kind === span.kind && known.start.year === span.start.year)) spans.push(span);
  };

  add(WIKIDATA.dates, time(claims, 'P580') ?? time(claims, 'P585'), time(claims, 'P582'));
  const birth = time(claims, 'P569'), death = time(claims, 'P570');
  add(birth && death ? WIKIDATA.life : birth ? WIKIDATA.birth : WIKIDATA.death, birth, death);
  add(WIKIDATA.existence, time(claims, 'P571'), time(claims, 'P576'));

  // Règnes et mandats : la fonction (P39) et ses dates en qualificatifs.
  const positions = statements(claims, 'P39').flatMap((statement) => {
    const id = text(object(value(object(statement.mainsnak)))?.id);
    const qualifiers = object(statement.qualifiers) ?? {};
    const start = qualifier(qualifiers, 'P580'), end = qualifier(qualifiers, 'P582');
    return id !== '' && start && end ? [{ id, start, end }] : [];
  }).sort((a, b) => compareDates(a.start, b.start)).slice(0, MAX_POSITIONS);
  if (positions.length > 0) {
    const names = await getEntities([...new Set(positions.map((position) => position.id))], 'labels', request);
    for (const position of positions) add(localized(object(names[position.id])?.labels) || WIKIDATA.position, position.start, position.end);
  }

  const imageFile = text(value(object(statements(claims, 'P18')[0]?.mainsnak)));
  return {
    id: candidate.id,
    label: localized(entity.labels) || candidate.label,
    description: localized(entity.descriptions) || candidate.description,
    spans,
    ...(imageFile === '' ? {} : { imageFile }),
  };
}

async function getEntities(ids: string[], props: string, request: Request): Promise<Json> {
  const body = await call(WIKIDATA_API, { action: 'wbgetentities', ids: ids.join('|'), props, languages: LANGUAGES.join('|') }, request);
  return object(body.entities) ?? {};
}

/** La vignette et ses crédits, ou null si l'image n'est pas réutilisable telle quelle. */
export async function readPortrait(file: string, request: Request = {}): Promise<Portrait | null> {
  const body = await call(COMMONS_API, {
    action: 'query', titles: `File:${file}`, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: String(THUMB_WIDTH),
  }, request);
  const page = object(Object.values(object(object(body.query)?.pages) ?? {})[0]);
  const info = object(list(page?.imageinfo)[0]);
  const url = text(info?.thumburl);
  if (!url.startsWith('https://upload.wikimedia.org/')) return null;
  const metadata = object(info?.extmetadata) ?? {};
  const field = (name: string): string => plain(text(object(metadata[name])?.value));
  return { url, credit: WIKIDATA.credit(field('Artist') || WIKIDATA.unknownAuthor, field('LicenseShortName') || WIKIDATA.unknownLicence) };
}

export async function downloadPortrait(portrait: Portrait, { signal, fetcher = fetch }: Request = {}): Promise<File> {
  const response = await fetcher(portrait.url, signal ? { signal } : {});
  if (!response.ok) throw new Error(WIKIDATA.unavailable);
  const blob = await response.blob();
  return new File([blob], 'portrait', { type: blob.type });
}

/** L'élément à insérer. La source et les crédits suivent dans la description. */
export function entityItem(entity: Entity, span: Span, options: { laneId: string; color: string; image?: ItemImage; credit?: string }): Item {
  const description = entity.description === '' ? '' : `${entity.description[0]!.toUpperCase()}${entity.description.slice(1)}.`;
  const sources = [options.image && options.credit, WIKIDATA.source(entity.id)].filter((line) => line !== undefined);
  const base = {
    id: newId(), laneId: options.laneId, color: options.color, label: entity.label,
    description: [description, sources.join(' ')].filter((line) => line !== '').join('\n'),
  };
  // Seuls les événements portent une image sur la frise (docs/format.md §4),
  // mais la Présentation la montre aussi pour une période.
  const image = options.image ? { image: options.image } : {};
  return span.end === undefined
    ? { ...base, ...image, kind: 'event', date: span.start }
    : { ...base, ...image, kind: 'period', start: span.start, end: span.end, shape: 'bar' };
}

export function spanText(span: Span): string {
  return span.end === undefined ? formatDate(span.start) : `${formatDate(span.start)} – ${formatDate(span.end)}`;
}

function makeSpan(kind: string, start: KDate | null, end: KDate | null): Span | null {
  if (start && end && compareDates(start, end) < 0) return { kind, start, end };
  const only = start ?? end;
  return only ? { kind, start: only } : null;
}

/**
 * Une date Wikidata → `KDate`.
 *
 * - En JSON, « -0044 » est l'an 44 av. J.-C. : il n'y a pas d'an 0.
 * - La date est écrite dans son propre calendrier (`calendarmodel`) : les ides
 *   de mars restent le 15 mars, comme dans les manuels. On ne convertit pas
 *   (docs/format.md §1).
 * - Plus large que l'année, la précision devient `circa`, au **milieu** de
 *   l'intervalle : « XVIᵉ siècle » donne « v. 1550 », pas « v. 1600 ».
 */
export function parseWikidataTime(raw: unknown): KDate | null {
  const input = object(raw);
  const match = /^([+-])(\d+)-(\d{2})-(\d{2})T/.exec(text(input?.time));
  const precision = input?.precision;
  if (match === null || typeof precision !== 'number') return null;
  const bc = match[1] === '-', digits = Number(match[2]);
  if (digits === 0) return null;
  let year = bc ? yearFromBc(digits) : digits;
  if (precision === 7) year = centuryStartYear(Math.ceil(digits / 100), bc) + 49;
  else if (precision === 6) year = bc ? yearFromBc(Math.ceil(digits / 1000) * 1000 - 500) : Math.ceil(digits / 1000) * 1000 - 500;
  if (year < YEAR_MIN || year > YEAR_MAX) return null;
  if (precision < 9) return { year, circa: true };
  const month = Number(match[3]), day = Number(match[4]);
  if (precision < 10 || month < 1 || month > 12) return { year };
  if (precision < 11 || day < 1 || day > daysInMonth(year, month)) return { year, month };
  return { year, month, day };
}

/** Déclarations utiles d'une propriété : les « préférées » s'il y en a, jamais les obsolètes. */
function statements(claims: Json, property: string): Json[] {
  const all = list(claims[property]).flatMap((entry) => {
    const statement = object(entry);
    return statement !== null && statement.rank !== 'deprecated' && value(object(statement.mainsnak)) !== undefined ? [statement] : [];
  });
  // Pour les fonctions, « préféré » désigne la plus récente : on les veut toutes.
  const preferred = property === 'P39' ? [] : all.filter((statement) => statement.rank === 'preferred');
  return preferred.length > 0 ? preferred : all;
}

/** « Vers » : la circonstance (P1480) qui accompagne une date incertaine. */
const CIRCA = 'Q5727902';

function time(claims: Json, property: string): KDate | null {
  for (const statement of statements(claims, property)) {
    const date = parseWikidataTime(value(object(statement.mainsnak)));
    if (date === null) continue;
    const circa = list(object(statement.qualifiers)?.P1480).some((snak) => object(value(object(snak)))?.id === CIRCA);
    return circa ? { ...date, circa: true } : date;
  }
  return null;
}
function qualifier(qualifiers: Json, property: string): KDate | null {
  return parseWikidataTime(value(object(list(qualifiers[property])[0])));
}
/** Valeur d'un « snak », absente pour « inconnu » ou « aucune valeur ». */
function value(snak: Json | null): unknown {
  return snak?.snaktype === 'value' ? object(snak.datavalue)?.value : undefined;
}
function localized(map: unknown): string {
  const all = object(map);
  for (const language of LANGUAGES) {
    const found = text(object(all?.[language])?.value);
    if (found !== '') return found;
  }
  return '';
}

/** Les crédits de Commons arrivent en HTML : on n'en garde que le texte, court. */
export function plain(html: string): string {
  const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
  const result = html.replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Math.min(Number(code), 0x10ffff)))
    .replace(/&(\w+);/g, (all, name: string) => entities[name] ?? all)
    .replace(/\s+/g, ' ').trim();
  return result.length > 120 ? `${result.slice(0, 119).trimEnd()}…` : result;
}

function object(raw: unknown): Json | null {
  return raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw as Json : null;
}
function list(raw: unknown): unknown[] { return Array.isArray(raw) ? raw : []; }
function text(raw: unknown): string { return typeof raw === 'string' ? raw : ''; }
