import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseDocument } from '../core/schema';
import { FIGURE_IDS } from '../core/types';
import { writeMp4, writeWebm, type VideoSample } from './containers';
import { frameSize, filmSubject } from './film';
import { GifWriter, lzw, Palette } from './gif';
import { buildScore, FILM_STYLES as STYLES, type FilmOptions } from './score';

const doc = parseDocument(JSON.parse(readFileSync('src/core/fixtures/revolution.krono', 'utf8')));
const options: FilmOptions = { style: 'tour', pace: 3, title: true, captions: true, aspect: 16 / 9 };

describe('partition du film', () => {
  for (const figure of [undefined, ...FIGURE_IDS]) for (const style of STYLES) it(`${figure ?? 'bandes'} · ${style} : tout paraît, dans l'ordre, et la fin montre tout`, () => {
    const { subject } = filmSubject(figure === undefined ? doc : { ...doc, figure }, 'wide');
    const score = buildScore(subject, { ...options, style });
    expect(subject.items).toHaveLength(doc.items.length);
    expect(score.frameAt(0).appear.size).toBe(0);
    const seen: string[] = [];
    let before = score.frameAt(0).view;
    for (let time = 0; time <= score.duration; time += 1 / 30) {
      const frame = score.frameAt(time);
      for (const id of frame.appear.keys()) if (!seen.includes(id)) seen.push(id);
      expect(frame.view.width / frame.view.height).toBeCloseTo(16 / 9, 4);
      // Aucun saut : la caméra ne franchit jamais plus d'un cinquième d'écran entre deux images.
      const jump = Math.hypot(frame.view.x + frame.view.width / 2 - before.x - before.width / 2, frame.view.y + frame.view.height / 2 - before.y - before.height / 2);
      // Un fondu ou le noir de l'iris ont justement le droit de changer de plan.
      const hidden = (frame.from !== undefined && frame.from.share < 0.1) || (frame.iris !== undefined && frame.iris.open < 0.1);
      if (!hidden) expect(jump).toBeLessThan(before.width / 5);
      before = frame.view;
    }
    const order = subject.items.map((item) => item.id);
    expect(seen).toEqual(style === 'rewind' ? order.reverse() : order);
    const last = score.frameAt(score.duration);
    expect([...last.appear.values()].every((share) => share === 1)).toBe(true);
    expect(last.view.width).toBeGreaterThanOrEqual(subject.width);
    expect(last.view.height).toBeGreaterThanOrEqual(subject.height);
    expect(last.caption).toBeNull();
    expect(last.title).toBe(0);
  });

  it('ouvre sur le titre, ou sans lui', () => {
    const { subject } = filmSubject(doc, 'wide');
    expect(buildScore(subject, options).frameAt(0).title).toBe(1);
    expect(buildScore(subject, { ...options, title: false }).frameAt(0).title).toBe(0);
    expect(buildScore(subject, { ...options, captions: false }).frameAt(12).caption).toBeNull();
  });

  it('la tête de lecture avance sans jamais reculer', () => {
    const score = buildScore(filmSubject(doc, 'wide').subject, { ...options, style: 'travel' });
    let last = -Infinity;
    for (let time = 0; time < score.duration; time += 0.1) { const { clock } = score.frameAt(time); if (clock !== null) { expect(clock).toBeGreaterThanOrEqual(last); last = clock; } }
    expect(last).toBeGreaterThan(1829);
  });

  it('à rebours, la date ne fait que remonter', () => {
    const score = buildScore(filmSubject(doc, 'wide').subject, { ...options, style: 'rewind' });
    let last = Infinity;
    for (let time = 0; time < score.duration; time += 0.1) { const { clock } = score.frameAt(time); if (clock !== null) { expect(clock).toBeLessThanOrEqual(last); last = clock; } }
    expect(last).toBeLessThan(1775);
  });

  it('le grand recul ne resserre jamais le cadre, et garde ce qui a paru', () => {
    const { subject } = filmSubject(doc, 'wide'), score = buildScore(subject, { ...options, style: 'pullback' });
    let width = 0;
    for (let time = 0; time < score.duration; time += 0.1) { const { view } = score.frameAt(time); expect(view.width).toBeGreaterThanOrEqual(width - 1e-6); width = view.width; }
  });

  it('une frise vide donne tout de même un film', () => {
    for (const style of STYLES) expect(buildScore(filmSubject({ ...doc, items: [] }, 'tall').subject, { ...options, style }).duration).toBeGreaterThan(3);
  });
});

it('les images ont des côtés pairs', () => {
  for (const shape of ['wide', 'square', 'tall'] as const) for (const side of [360, 480, 540, 720, 1080]) {
    const { width, height } = frameSize(shape, side);
    expect([width % 2, height % 2, Math.min(width, height)]).toEqual([0, 0, side]);
  }
});

const samples: VideoSample[] = Array.from({ length: 90 }, (_unused, i) => ({ data: new Uint8Array(10 + i).fill(i), frame: i, key: i % 60 === 0 }));
const text = (bytes: Uint8Array): string => Buffer.from(bytes).toString('latin1');
describe('conteneurs', () => {
  it('MP4 : moov avant mdat, et une adresse qui tombe sur la première image', () => {
    const file = writeMp4({ width: 1920, height: 1080, fps: 30, samples }, new Uint8Array([1, 100, 0, 40])), content = text(file), view = new DataView(file.buffer);
    expect(content.slice(4, 8)).toBe('ftyp');
    expect(content.indexOf('moov')).toBeLessThan(content.indexOf('mdat'));
    const offset = view.getUint32(content.indexOf('stco') + 12);
    expect(offset).toBe(content.indexOf('mdat') + 4);
    expect([...file.slice(offset, offset + 10)]).toEqual([...samples[0]!.data]);
    // Les boîtes de premier niveau couvrent exactement le fichier.
    let at = 0; const names: string[] = [];
    while (at < file.length) { names.push(content.slice(at + 4, at + 8)); at += view.getUint32(at); }
    expect(names).toEqual(['ftyp', 'moov', 'mdat']);
    expect(at).toBe(file.length);
    expect(content).not.toContain('ctts');
  });
  it('MP4 : des images rendues dans le désordre gardent leur instant', () => {
    const order = [0, 2, 1, 4, 3], file = writeMp4({ width: 16, height: 16, fps: 30, samples: order.map((frame, i) => ({ data: new Uint8Array(4), frame, key: i === 0 })) }, new Uint8Array(4));
    expect(text(file)).toContain('ctts');
    expect(text(file)).toContain('elst');
  });
  it('WebM : le sommaire désigne le début des groupes', () => {
    const file = writeWebm({ width: 640, height: 360, fps: 30, samples }, 'V_VP9'), content = text(file);
    expect([...file.slice(0, 4)]).toEqual([0x1a, 0x45, 0xdf, 0xa3]);
    expect(content).toContain('V_VP9');
    const cluster = '\x1f\x43\xb6\x75', segment = content.indexOf('\x18\x53\x80\x67');
    let head = 1; while (!(file[segment + 4]! & (0x80 >> (head - 1)))) head++;
    const start = segment + 4 + head, view = new DataView(file.buffer), cues = content.indexOf('\xf1\x84', content.indexOf('\x1c\x53\xbb\x6b'));
    expect(start + view.getUint32(cues + 2)).toBe(content.indexOf(cluster));
  });
});

/** Décodeur de contrôle, écrit à part de l'encodeur. */
function unlzw(blocks: Uint8Array): number[] {
  const bytes: number[] = [];
  for (let at = 0; at < blocks.length; at += blocks[at]! + 1) bytes.push(...blocks.slice(at + 1, at + 1 + blocks[at]!));
  const out: number[] = []; let dict: number[][] = [], size = 9, bit = 0, previous: number[] | null = null;
  const reset = (): void => { dict = Array.from({ length: 258 }, (_unused, i) => [i]); size = 9; previous = null; };
  const read = (): number => { let value = 0; for (let i = 0; i < size; i++, bit++) value |= ((bytes[bit >> 3]! >> (bit & 7)) & 1) << i; return value; };
  reset();
  for (;;) {
    const code = read();
    if (code === 256) { reset(); continue; }
    if (code === 257) return out;
    const entry: number[] = dict[code] ?? [...previous!, previous![0]!];
    out.push(...entry);
    if (previous && dict.length < 4096) dict.push([...previous, entry[0]!]);
    if (dict.length === 1 << size && size < 12) size++;
    previous = entry;
  }
}
describe('GIF', () => {
  it('la compression se relit à l’identique, table pleine comprise', () => {
    let state = 7;
    const noise = Uint8Array.from({ length: 30_000 }, () => { state = (state * 1103515245 + 12345) % 2147483648; return (state >> 12) & 255; });
    for (const pixels of [noise, new Uint8Array(20_000).fill(3), Uint8Array.from({ length: 9000 }, (_unused, i) => i % 7)]) expect(unlzw(lzw(pixels))).toEqual([...pixels]);
  });
  it('n’écrit que ce qui change, et prolonge une image fixe', async () => {
    const image = (color: number): Uint8Array => { const data = new Uint8Array(20 * 20 * 4).fill(255); data.set([color, 0, 0], (5 * 20 + 6) * 4); return data; };
    const writer = new GifWriter(20, 20, new Palette([image(0), image(200)]));
    writer.add(image(0), 8); writer.add(image(0), 8); writer.add(image(200), 8);
    const file = new Uint8Array(await writer.finish().arrayBuffer()), first = 13 + 768 + 19;
    expect(text(file.slice(0, 6))).toBe('GIF89a');
    expect(file[first + 4]).toBe(16);
    const second = file.lastIndexOf(0x2c, file.length - 4);
    expect([...file.slice(second, second + 9)]).toEqual([0x2c, 6, 0, 5, 0, 1, 0, 1, 0]);
  });
  it('garde une petite couleur vive au milieu du papier', () => {
    const data = new Uint8Array(100 * 100 * 4).fill(250); data.set([200, 30, 30], 400);
    const palette = new Palette([data]), [r, g] = palette.colors[palette.index(data)[100]!]!;
    expect(r!).toBeGreaterThan(180); expect(g!).toBeLessThan(60);
  });
});
