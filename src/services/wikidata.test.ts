import { describe, expect, it, vi } from 'vitest';
import { formatDate } from '../core/dates';
import { itemSchema } from '../core/schema';
import { WIKIDATA } from '../ui/strings';
import { entityItem, parseWikidataTime, plain, readEntity, readPortrait, searchEntities, spanText } from './wikidata';

/*
 * Réponses écrites à la main d'après la documentation du modèle JSON de
 * Wikibase : l'API réelle n'était pas joignable depuis la machine de travail.
 */
const GREGORIAN = 'http://www.wikidata.org/entity/Q1985727', JULIAN = 'http://www.wikidata.org/entity/Q1985786';
const at = (time: string, precision: number, calendarmodel = GREGORIAN) => ({ time, precision, calendarmodel, timezone: 0, before: 0, after: 0 });
const snak = (value: unknown) => ({ snaktype: 'value', datavalue: { value } });
const claim = (value: unknown, extra: object = {}) => ({ mainsnak: snak(value), rank: 'normal', ...extra });
const position = (id: string, start: string, end: string) => claim({ id }, { qualifiers: { P580: [snak(at(start, 11))], P582: [snak(at(end, 11))] } });

function api(replies: Record<string, unknown>) {
  const calls: URL[] = [];
  const fetcher = vi.fn((input: RequestInfo | URL) => {
    const url = new URL(input as string);
    calls.push(url);
    const key = url.searchParams.get('ids') ?? url.searchParams.get('titles') ?? 'search';
    return Promise.resolve(new Response(JSON.stringify(replies[key] ?? {})));
  });
  return { fetcher: fetcher as unknown as typeof fetch, calls };
}
const LOUIS = { id: 'Q7742', label: 'Louis XIV', description: 'roi de France' };
const louisApi = () => api({
  Q7742: { entities: { Q7742: {
    labels: { mul: { value: 'Louis XIV' } }, descriptions: { fr: { value: 'roi de France et de Navarre' } },
    claims: {
      P569: [claim(at('+1638-09-05T00:00:00Z', 11))], P570: [claim(at('+1715-09-01T00:00:00Z', 11))],
      P39: [position('Q18384454', '+1643-05-14T00:00:00Z', '+1715-09-01T00:00:00Z'), claim({ id: 'Q1' })],
      P18: [claim('Louis XIV.jpg')],
    },
  } } },
  Q18384454: { entities: { Q18384454: { labels: { fr: { value: 'roi de France' } } } } },
});

describe('dates de Wikidata', () => {
  it('lit les années avant notre ère sans an 0, et garde le calendrier julien', () => {
    const ides = parseWikidataTime(at('-0044-03-15T00:00:00Z', 11, JULIAN));
    expect(ides).toEqual({ year: -43, month: 3, day: 15 });
    expect(formatDate(ides!)).toContain('44 av. J.-C.');
    expect(parseWikidataTime(at('-0001-00-00T00:00:00Z', 9))).toEqual({ year: 0 });
  });

  it('ne montre jamais plus de précision que la source', () => {
    expect(parseWikidataTime(at('+1515-09-13T00:00:00Z', 11))).toEqual({ year: 1515, month: 9, day: 13 });
    expect(parseWikidataTime(at('+1515-09-00T00:00:00Z', 10))).toEqual({ year: 1515, month: 9 });
    expect(parseWikidataTime(at('+1515-01-01T00:00:00Z', 9))).toEqual({ year: 1515 });
    expect(parseWikidataTime(at('+1820-01-01T00:00:00Z', 8))).toEqual({ year: 1820, circa: true });
  });

  it('place un siècle en son milieu, quelle que soit la borne écrite', () => {
    for (const time of ['+1501', '+1550', '+1600']) expect(parseWikidataTime(at(`${time}-00-00T00:00:00Z`, 7))).toEqual({ year: 1550, circa: true });
    const fifthBc = parseWikidataTime(at('-0500-00-00T00:00:00Z', 7))!;
    expect(formatDate(fifthBc)).toBe('v. 451 av. J.-C.');
    expect(parseWikidataTime(at('+2000-00-00T00:00:00Z', 6))).toEqual({ year: 1500, circa: true });
  });

  it('écarte ce qui n’est pas une date lisible', () => {
    for (const raw of [null, 'x', {}, at('+0000-00-00T00:00:00Z', 9), at('-13798000000-00-00T00:00:00Z', 3)]) expect(parseWikidataTime(raw)).toBeNull();
    expect(parseWikidataTime(at('+1900-02-31T00:00:00Z', 11))).toEqual({ year: 1900, month: 2 });
  });
});

describe('fiches', () => {
  it('cherche en français et ne garde que des champs sûrs', async () => {
    const { fetcher, calls } = api({ search: { search: [{ id: 'Q7742', label: 'Louis XIV', description: 'roi' }, { id: 3 }, null] } });
    expect(await searchEntities(' Louis XIV ', { fetcher })).toEqual([{ id: 'Q7742', label: 'Louis XIV', description: 'roi' }]);
    expect(calls[0]!.searchParams.get('origin')).toBe('*');
    expect(calls[0]!.searchParams.get('search')).toBe('Louis XIV');
  });

  it('propose la vie et le règne, et un nom qui n’existe qu’en « mul »', async () => {
    const entity = await readEntity({ ...LOUIS, label: '' }, { fetcher: louisApi().fetcher });
    expect(entity.label).toBe('Louis XIV');
    expect(entity.spans.map((span) => span.kind)).toEqual([WIKIDATA.life, 'roi de France']);
    expect(spanText(entity.spans[1]!)).toBe(`${formatDate({ year: 1643, month: 5, day: 14 })} – ${formatDate({ year: 1715, month: 9, day: 1 })}`);
    expect(entity.imageFile).toBe('Louis XIV.jpg');
  });

  it('préfère la déclaration préférée, ignore l’obsolète, et retient « vers »', async () => {
    const circa = { qualifiers: { P1480: [snak({ id: 'Q5727902' })] } };
    const { fetcher } = api({ Q1048: { entities: { Q1048: { claims: {
      P569: [claim(at('-0102-00-00T00:00:00Z', 9)), claim(at('-0100-07-12T00:00:00Z', 9), { rank: 'preferred', ...circa })],
      P570: [claim(at('+0010-00-00T00:00:00Z', 9), { rank: 'deprecated' }), claim(at('-0044-03-15T00:00:00Z', 11))],
      P571: [{ mainsnak: { snaktype: 'somevalue' }, rank: 'normal' }],
    } } } } });
    const { spans } = await readEntity({ id: 'Q1048', label: 'Jules César', description: '' }, { fetcher });
    expect(spans).toEqual([{ kind: WIKIDATA.life, start: { year: -99, circa: true }, end: { year: -43, month: 3, day: 15 } }]);
  });

  it('fait un événement d’une date seule', async () => {
    const { fetcher } = api({ Q1: { entities: { Q1: { claims: { P585: [claim(at('+1815-06-18T00:00:00Z', 11))] } } } } });
    const entity = await readEntity({ id: 'Q1', label: 'Bataille de Waterloo', description: 'bataille' }, { fetcher });
    const item = entityItem(entity, entity.spans[0]!, { laneId: 'l', color: 'brique' });
    expect(item).toMatchObject({ kind: 'event', date: { year: 1815, month: 6, day: 18 }, description: 'Bataille.\nSource : Wikidata (Q1).' });
  });

  it('insère une période valide, crédits compris', async () => {
    const entity = await readEntity(LOUIS, { fetcher: louisApi().fetcher });
    const item = entityItem(entity, entity.spans[0]!, { laneId: 'l', color: 'brique', image: { src: 'data:image/jpeg;base64,x' }, credit: 'Image : Rigaud, domaine public, via Wikimedia Commons.' });
    expect(itemSchema.safeParse(item).success).toBe(true);
    expect(item.description).toBe('Roi de France et de Navarre.\nImage : Rigaud, domaine public, via Wikimedia Commons. Source : Wikidata (Q7742).');
  });

  it('lit les crédits de Commons en texte, et n’accepte que son serveur d’images', async () => {
    const reply = (thumburl: string) => ({ 'File:A.jpg': { query: { pages: { 1: { imageinfo: [{ thumburl, extmetadata: {
      Artist: { value: '<a href="//x">Hyacinthe&nbsp;Rigaud</a> <script>x</script>' }, LicenseShortName: { value: 'Public domain' } } }] } } } } });
    expect(await readPortrait('A.jpg', { fetcher: api(reply('https://upload.wikimedia.org/a.jpg')).fetcher }))
      .toEqual({ url: 'https://upload.wikimedia.org/a.jpg', credit: 'Image : Hyacinthe Rigaud x, Public domain, via Wikimedia Commons.' });
    expect(await readPortrait('A.jpg', { fetcher: api(reply('https://exemple.test/a.jpg')).fetcher })).toBeNull();
    expect(plain('a'.repeat(300))).toHaveLength(120);
  });

  it('nomme la panne en français', async () => {
    const down = (() => Promise.reject(new TypeError('x'))) as unknown as typeof fetch;
    await expect(searchEntities('a', { fetcher: down })).rejects.toThrow(WIKIDATA.offline);
    const broken = (() => Promise.resolve(new Response('', { status: 503 }))) as unknown as typeof fetch;
    await expect(searchEntities('a', { fetcher: broken })).rejects.toThrow(WIKIDATA.unavailable);
  });
});
