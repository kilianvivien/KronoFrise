import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { antiquite, grandesPeriodes, revolution, stress } from '../core/fixtures';
import { apply } from '../core/commands';
import { maskAll } from '../core/pedagogy';
import { templatesForLevel } from '../core/templates';
import type { KronoDocument } from '../core/types';
import { layout } from '../layout/layout';
import { makeScale } from '../layout/scale';
import { SHARE } from '../ui/strings';
import { decodeShare, encodeShare, imageCount, isShareHash, SHARE_ALL, shareDocument } from './shareLink';

/** Le contenu d'une frise, identifiants remplacés par leur rang. */
function content(doc: KronoDocument) {
  const lane = (id: string) => doc.lanes.findIndex((candidate) => candidate.id === id);
  const item = (id: string) => doc.items.findIndex((candidate) => candidate.id === id);
  return {
    ...doc, id: '',
    lanes: doc.lanes.map((entry) => ({ ...entry, id: '' })),
    items: doc.items.map((entry) => { const copy = { ...entry, id: '', laneId: lane(entry.laneId) }; delete copy.image; return copy; }),
    pedagogy: doc.pedagogy.maskedItems.map((mask) => ({ hide: mask.hide, item: item(mask.itemId) })),
  };
}
const pack = (value: unknown): string => `#frise=1.${deflateRawSync(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url')}`;

describe('lien de partage', () => {
  it('rend la même frise, masques compris, sous de nouveaux identifiants', async () => {
    for (const source of [antiquite, grandesPeriodes, apply(revolution, maskAll(revolution, 'label')), stress]) {
      const shared = await decodeShare(await encodeShare(source));
      expect(content(shared.document)).toEqual(content(source));
      expect(shared.document.id).not.toBe(source.id);
      expect(new Set(shared.document.items.map((item) => item.id)).size).toBe(source.items.length);
    }
  });

  it('dessine la même scène', async () => {
    const { document } = await decodeShare(await encodeShare(antiquite));
    const boxes = (doc: KronoDocument) => layout(doc, makeScale(doc.axis, 1000)).periods.map(({ x0, x1, y, label }) => ({ x0, x1, y, label }));
    expect(boxes(document)).toEqual(boxes(antiquite));
  });

  it('retient ce qui est partagé et ce que le lecteur peut faire', async () => {
    const access = async (change: object) => {
      const { kind, reveal, copy } = await decodeShare(await encodeShare(antiquite, { ...SHARE_ALL, ...change }));
      return { kind, reveal, copy };
    };
    expect(await access({})).toEqual({ kind: 'frise', reveal: true, copy: true });
    expect(await access({ copy: false })).toEqual({ kind: 'frise', reveal: true, copy: false });
    expect(await access({ kind: 'worksheet' })).toEqual({ kind: 'worksheet', reveal: true, copy: true });
    expect(await access({ kind: 'quiz' })).toEqual({ kind: 'quiz', reveal: true, copy: true });
    expect(await access({ kind: 'quiz', reveal: false })).toEqual({ kind: 'quiz', reveal: false, copy: false });
  });

  it('ouvre encore les liens « &quiz » déjà envoyés', async () => {
    expect(await decodeShare(`${await encodeShare(antiquite)}&quiz`)).toMatchObject({ kind: 'quiz', reveal: true, copy: true });
  });

  it('refuse une option inconnue plutôt que de l’ignorer', async () => {
    await expect(decodeShare(`${await encodeShare(antiquite)}&autre`)).rejects.toThrow(SHARE.tooRecent);
  });

  it('efface de la fiche les libellés masqués et leur description', async () => {
    const [first, second] = antiquite.items.map((item) => item.id);
    const source: KronoDocument = {
      ...antiquite,
      items: antiquite.items.map((item) => ({ ...item, description: `secret ${item.id}` })),
      pedagogy: { maskedItems: [{ itemId: first!, hide: 'label' }, { itemId: second!, hide: 'date' }] },
    };
    const { document } = await decodeShare(await encodeShare(source, { ...SHARE_ALL, kind: 'worksheet' }));
    expect(document.items[0]!.label).toBe('');
    expect(document.items[0]!.description).toBeUndefined();
    expect(document.items[1]!.label).toBe(source.items[1]!.label);
    expect(document.items[1]!.description).toBeUndefined();
    expect(document.items[2]!.description).toBe(source.items[2]!.description);
    expect(document.pedagogy.maskedItems).toHaveLength(2);
  });

  it('efface tous les libellés d’une fiche sans masque', () => {
    const shared = shareDocument(antiquite, { ...SHARE_ALL, kind: 'worksheet' });
    expect(shared.items.every((item) => item.label === '')).toBe(true);
    expect(shared.pedagogy.maskedItems).toHaveLength(antiquite.items.length);
  });

  it('laisse l’auteur et les descriptions quand on les décoche, ou que le quiz est seul', () => {
    const source: KronoDocument = { ...antiquite, meta: { ...antiquite.meta, author: 'Mme Durand' }, items: antiquite.items.map((item) => ({ ...item, description: 'note' })) };
    const bare = JSON.stringify(shareDocument(source, { ...SHARE_ALL, author: false, descriptions: false }));
    expect(bare).not.toContain('Durand');
    expect(bare).not.toContain('"note"');
    expect(JSON.stringify(shareDocument(source, { ...SHARE_ALL, kind: 'quiz', reveal: false }))).not.toContain('"note"');
    expect(source.meta.author).toBe('Mme Durand');
  });

  it('laisse les images de côté, et le dit', async () => {
    expect(imageCount(revolution)).toBe(2);
    expect(imageCount((await decodeShare(await encodeShare(revolution))).document)).toBe(0);
  });

  it('garde un lien court pour une frise de classe', async () => {
    for (const template of templatesForLevel(null)) {
      expect((await encodeShare(template.document)).length).toBeLessThan(1500);
    }
  });

  it('n’est fait que de caractères sûrs dans une adresse', async () => {
    expect(await encodeShare(stress, { ...SHARE_ALL, kind: 'quiz' })).toMatch(/^#frise=1\.[\w-]+&quiz$/);
    expect(isShareHash('#frise=1.x')).toBe(true);
    expect(isShareHash('#autre')).toBe(false);
  });

  it('refuse en français un lien abîmé, étranger ou plus récent', async () => {
    const link = await encodeShare(antiquite);
    await expect(decodeShare(link.slice(0, -40))).rejects.toThrow(SHARE.broken);
    await expect(decodeShare('#frise=1.@@@')).rejects.toThrow(SHARE.broken);
    await expect(decodeShare(pack({ schema: 'krono/1' }))).rejects.toThrow(SHARE.broken);
    await expect(decodeShare(link.replace('=1.', '=2.'))).rejects.toThrow(SHARE.tooRecent);
  });

  it('retire une image distante glissée dans un lien fabriqué', async () => {
    const doc = { ...revolution, items: revolution.items.map((item) => ({ ...item, image: { src: 'https://exemple.test/pixel.png' } })) };
    expect(JSON.stringify((await decodeShare(pack(doc))).document)).not.toContain('exemple.test');
  });

  it('arrête la décompression d’un lien piégé', async () => {
    await expect(decodeShare(pack(' '.repeat(20 * 1024 * 1024)))).rejects.toThrow(SHARE.broken);
  });
});
