/**
 * Partager une frise par un lien, sans serveur — PLAN-v2.md §5.5.
 *
 * Le document entier voyage dans le **fragment** de l'adresse (après « # »),
 * que le navigateur n'envoie jamais au serveur : personne d'autre que ceux qui
 * ont le lien ne reçoit la frise, et il n'y a rien à héberger ni à effacer.
 *
 * Forme : `#frise=1.<base64url(deflate-raw(json))>`, suivie d'options qui
 * disent comment l'ouvrir (`&fiche`, `&quiz`, `&quiz-seul`, `&sans-copie`). Le
 * « 1 » versionne cet emballage ; le JSON, lui, porte sa propre version de
 * schéma et passe par `migrate` puis `parseDocument` comme n'importe quel
 * fichier reçu.
 *
 * Une option d'ouverture n'est qu'une consigne : qui sait lire une adresse peut
 * l'ôter. Ce qui doit rester secret est donc **retiré du document** avant
 * l'encodage (`shareDocument`), jamais seulement caché à l'affichage.
 */
import { maskOf } from '../core/document';
import { newId } from '../core/ids';
import { migrate } from '../core/migrations';
import { maskAll, hides } from '../core/pedagogy';
import { apply } from '../core/commands';
import { parseDocument } from '../core/schema';
import type { KronoDocument } from '../core/types';
import { SHARE } from '../ui/strings';

const VERSION = '1';
const FLAGS: ReadonlySet<string> = new Set(['fiche', 'quiz', 'quiz-seul', 'sans-copie']);
/** Au-delà, le lien n'est plus fiable d'un navigateur et d'une messagerie à l'autre. */
export const MAX_LINK_LENGTH = 32_000;
/** Au-delà, certaines messageries coupent les liens. */
export const LONG_LINK_LENGTH = 4_000;
/** Un fragment piégé ne doit pas pouvoir remplir la mémoire en se décompressant. */
const MAX_JSON_BYTES = 5 * 1024 * 1024;

export type ShareKind = 'frise' | 'worksheet' | 'quiz';
/** Comment le lien s'ouvre. */
export interface ShareAccess {
  kind: ShareKind;
  /** quiz : le lecteur peut aussi voir la frise complète */
  reveal: boolean;
  /** le lecteur se voit proposer une copie modifiable */
  copy: boolean;
}
export interface ShareOptions extends ShareAccess { descriptions: boolean; author: boolean }
export interface SharedFrise extends ShareAccess { document: KronoDocument }
export const SHARE_ALL: ShareOptions = { kind: 'frise', reveal: true, copy: true, descriptions: true, author: true };

/** Un quiz sans la frise : ni consultation, ni copie, qui donneraient les réponses. */
export const quizOnly = ({ kind, reveal }: ShareAccess): boolean => kind === 'quiz' && !reveal;

/**
 * Réécrit les identifiants internes ; les références suivent. L'**ordre** des
 * identifiants est gardé : la mise en page départage par eux deux éléments de
 * même date, et une frise partagée doit s'empiler comme l'originale.
 */
function remapIds(doc: KronoDocument, make: (index: number, count: number) => string): KronoDocument {
  const old = [...new Set([...doc.lanes, ...doc.items].map((entry) => entry.id))].sort((a, b) => a.localeCompare(b));
  const fresh = old.map((_, index) => make(index, old.length)).sort((a, b) => a.localeCompare(b));
  const ids = new Map(old.map((id, index) => [id, fresh[index]!]));
  const next = (id: string): string => ids.get(id) ?? id;
  return {
    ...doc,
    lanes: doc.lanes.map((lane) => ({ ...lane, id: next(lane.id) })),
    items: doc.items.map((item) => ({ ...item, id: next(item.id), laneId: next(item.laneId) })),
    pedagogy: { maskedItems: doc.pedagogy.maskedItems.map((mask) => ({ ...mask, itemId: next(mask.itemId) })) },
  };
}

export function imageCount(doc: KronoDocument): number {
  return doc.items.filter((item) => item.image !== undefined).length + (doc.background === undefined ? 0 : 1);
}

function withoutImages(doc: KronoDocument): KronoDocument {
  const light = { ...doc, items: doc.items.map((item) => { const copy = { ...item }; delete copy.image; return copy; }) };
  delete light.background;
  return light;
}

/**
 * Ce que le lien contiendra vraiment, hors identifiants. Les images n'y
 * tiennent pas. Dans une fiche, un libellé masqué est effacé, avec la
 * description qui le trahirait ; sans masque choisi, tous les libellés le sont
 * (la règle du quiz). Une date masquée, elle, reste : elle place l'élément.
 */
export function shareDocument(doc: KronoDocument, options: ShareOptions): KronoDocument {
  let shared = withoutImages(doc);
  if (options.kind === 'worksheet' && shared.pedagogy.maskedItems.length === 0) shared = apply(shared, maskAll(shared, 'label'));
  const meta = { ...shared.meta };
  if (!options.author) delete meta.author;
  const items = shared.items.map((item) => {
    const copy = { ...item }, mask = options.kind === 'worksheet' ? maskOf(shared, item.id) : undefined;
    if (!options.descriptions || quizOnly(options) || mask !== undefined) delete copy.description;
    if (hides(mask, 'label')) copy.label = '';
    return copy;
  });
  return { ...shared, meta, items };
}

function flags(options: ShareAccess): string {
  const opening = options.kind === 'worksheet' ? '&fiche' : options.kind === 'frise' ? '' : options.reveal ? '&quiz' : '&quiz-seul';
  return opening + (options.copy || quizOnly(options) ? '' : '&sans-copie');
}

/** Le fragment d'adresse, « # » compris. */
export async function encodeShare(doc: KronoDocument, options: ShareOptions = SHARE_ALL): Promise<string> {
  // Un uuid coûte 36 caractères incompressibles par élément : il ne sert à
  // rien pendant le voyage, et chaque lecteur en reçoit de nouveaux.
  const compact = remapIds(shareDocument(doc, options), (index, count) => index.toString(36).padStart((count - 1).toString(36).length, '0'));
  const bytes = new TextEncoder().encode(JSON.stringify({ ...compact, id: '-' }));
  const packed = await collect(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')), Infinity);
  return `#frise=${VERSION}.${toBase64Url(packed)}${flags(options)}`;
}

export function isShareHash(hash: string): boolean {
  return hash.startsWith('#frise=');
}

export async function decodeShare(hash: string): Promise<SharedFrise> {
  const match = /^#frise=([^.&]+)\.([\w-]+)((?:&[\w-]+)*)$/.exec(hash);
  if (match === null) throw new Error(SHARE.broken);
  const opening = new Set(match[3]!.split('&').slice(1));
  // Une option inconnue restreint peut-être l'accès : on ne l'ignore pas.
  if (match[1] !== VERSION || [...opening].some((flag) => !FLAGS.has(flag))) throw new Error(SHARE.tooRecent);
  let document: KronoDocument;
  try {
    const stream = new Blob([fromBase64Url(match[2]!)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const json: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await collect(stream, MAX_JSON_BYTES)));
    document = parseDocument(migrate(json));
  } catch { throw new Error(SHARE.broken); }
  // Une image distante ferait appeler un site tiers par chaque lecteur : on
  // ne garde que ce que le lien contient vraiment, c'est-à-dire aucune image.
  return {
    document: { ...remapIds(withoutImages(document), newId), id: newId() },
    kind: opening.has('fiche') ? 'worksheet' : opening.has('quiz') || opening.has('quiz-seul') ? 'quiz' : 'frise',
    reveal: !opening.has('quiz-seul'),
    copy: !opening.has('sans-copie') && !opening.has('quiz-seul'),
  };
}

async function collect(stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) { await reader.cancel(); throw new Error('share: too large'); }
    chunks.push(value);
  }
  const all = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) { all.set(chunk, at); at += chunk.length; }
  return all;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
