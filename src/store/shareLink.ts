/**
 * Partager une frise par un lien, sans serveur — PLAN-v2.md §5.5.
 *
 * Le document entier voyage dans le **fragment** de l'adresse (après « # »),
 * que le navigateur n'envoie jamais au serveur : personne d'autre que ceux qui
 * ont le lien ne reçoit la frise, et il n'y a rien à héberger ni à effacer.
 *
 * Forme : `#frise=1.<base64url(deflate-raw(json))>`, suivie de `&quiz` pour
 * ouvrir directement le quiz. Le « 1 » versionne cet emballage ; le JSON, lui,
 * porte sa propre version de schéma et passe par `migrate` puis
 * `parseDocument` comme n'importe quel fichier reçu.
 */
import { newId } from '../core/ids';
import { migrate } from '../core/migrations';
import { parseDocument } from '../core/schema';
import type { KronoDocument } from '../core/types';
import { SHARE } from '../ui/strings';

const VERSION = '1';
/** Au-delà, le lien n'est plus fiable d'un navigateur et d'une messagerie à l'autre. */
export const MAX_LINK_LENGTH = 32_000;
/** Au-delà, certaines messageries coupent les liens. */
export const LONG_LINK_LENGTH = 4_000;
/** Un fragment piégé ne doit pas pouvoir remplir la mémoire en se décompressant. */
const MAX_JSON_BYTES = 5 * 1024 * 1024;

export type ShareStart = 'view' | 'quiz';
export interface SharedFrise { document: KronoDocument; start: ShareStart }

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

/** Le fragment d'adresse, « # » compris. Les images n'y tiennent pas : elles sont laissées. */
export async function encodeShare(doc: KronoDocument, start: ShareStart = 'view'): Promise<string> {
  // Un uuid coûte 36 caractères incompressibles par élément : il ne sert à
  // rien pendant le voyage, et chaque lecteur en reçoit de nouveaux.
  const compact = remapIds(withoutImages(doc), (index, count) => index.toString(36).padStart((count - 1).toString(36).length, '0'));
  const bytes = new TextEncoder().encode(JSON.stringify({ ...compact, id: '-' }));
  const packed = await collect(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')), Infinity);
  return `#frise=${VERSION}.${toBase64Url(packed)}${start === 'quiz' ? '&quiz' : ''}`;
}

export function isShareHash(hash: string): boolean {
  return hash.startsWith('#frise=');
}

export async function decodeShare(hash: string): Promise<SharedFrise> {
  const match = /^#frise=([^.&]+)\.([\w-]+)(&quiz)?$/.exec(hash);
  if (match === null) throw new Error(SHARE.broken);
  if (match[1] !== VERSION) throw new Error(SHARE.tooRecent);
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
    start: match[3] === undefined ? 'view' : 'quiz',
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
