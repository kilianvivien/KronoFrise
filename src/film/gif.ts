/**
 * Image animée GIF : elle se colle dans un document et s'y joue seule, là où
 * une vidéo ne passe pas. Une palette commune au film, et seulement les pixels
 * qui changent d'une image à l'autre.
 */
export type Rgba = Uint8ClampedArray | Uint8Array;

const bin = (r: number, g: number, b: number): number => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

/** Coupe médiane sur un histogramme en 15 bits, puis table de correspondance complète. */
export class Palette {
  readonly colors: number[][];
  readonly table = new Uint8Array(32768);
  constructor(images: readonly Rgba[], limit = 255) {
    const counts = new Float64Array(32768);
    for (const image of images) for (let i = 0; i < image.length; i += 4) counts[bin(image[i]!, image[i + 1]!, image[i + 2]!)]!++;
    const used: { c: [number, number, number]; n: number }[] = [];
    // La racine carrée laisse une place aux petites surfaces : le texte et les pastilles comptent plus que le papier.
    counts.forEach((n, i) => { if (n > 0) used.push({ c: [i >> 10, (i >> 5) & 31, i & 31], n: Math.sqrt(n) }); });
    let boxes = [used];
    const spread = (box: typeof used): { axis: number; score: number } => {
      let best = { axis: 0, score: -1 };
      const weight = box.reduce((sum, { n }) => sum + n, 0);
      for (const axis of [0, 1, 2]) {
        let min = 31, max = 0;
        for (const { c } of box) { min = Math.min(min, c[axis]!); max = Math.max(max, c[axis]!); }
        if ((max - min) * weight > best.score) best = { axis, score: max > min ? (max - min) * weight : 0 };
      }
      return best;
    };
    while (boxes.length < limit) {
      let target = -1, best = { axis: 0, score: 0 };
      boxes.forEach((box, i) => { const found = box.length > 1 ? spread(box) : { axis: 0, score: 0 }; if (found.score > best.score) { best = found; target = i; } });
      if (target < 0) break;
      const box = [...boxes[target]!].sort((a, b) => a.c[best.axis]! - b.c[best.axis]!), half = box.reduce((sum, { n }) => sum + n, 0) / 2;
      let cut = 1, sum = box[0]!.n;
      while (cut < box.length - 1 && sum < half) sum += box[cut++]!.n;
      boxes = [...boxes.slice(0, target), box.slice(0, cut), box.slice(cut), ...boxes.slice(target + 1)];
    }
    this.colors = boxes.filter((box) => box.length > 0).map((box) => {
      const total = box.reduce((sum, { n }) => sum + n, 0);
      return [0, 1, 2].map((axis) => { const mean = box.reduce((sum, { c, n }) => sum + c[axis]! * n, 0) / total; return Math.round((mean * 255) / 31); });
    });
    for (let i = 0; i < 32768; i++) {
      const r = ((i >> 10) * 255) / 31, g = (((i >> 5) & 31) * 255) / 31, b = ((i & 31) * 255) / 31;
      let nearest = 0, distance = Infinity;
      for (let k = 0; k < this.colors.length; k++) {
        const [pr, pg, pb] = this.colors[k]!, d = (r - pr!) ** 2 * 0.3 + (g - pg!) ** 2 * 0.59 + (b - pb!) ** 2 * 0.11;
        if (d < distance) { distance = d; nearest = k; }
      }
      this.table[i] = nearest;
    }
  }
  index(image: Rgba): Uint8Array {
    const out = new Uint8Array(image.length / 4);
    for (let i = 0, p = 0; p < out.length; i += 4, p++) out[p] = this.table[bin(image[i]!, image[i + 1]!, image[i + 2]!)]!;
    return out;
  }
}

/** LZW à codes de longueur variable, 8 bits par pixel, en blocs de 255 octets. */
export function lzw(pixels: Uint8Array): Uint8Array {
  const out: number[] = [];
  let buffer = 0, bits = 0, size = 9, next = 258;
  let block: number[] = [];
  const byte = (value: number): void => { block.push(value); if (block.length === 255) { out.push(255, ...block); block = []; } };
  const emit = (code: number): void => { buffer |= code << bits; bits += size; while (bits >= 8) { byte(buffer & 255); buffer >>>= 8; bits -= 8; } };
  // Table à adressage direct : 4096 préfixes × 256 suites.
  const table = new Int16Array(4096 * 256);
  emit(256);
  let prefix = pixels[0] ?? 0;
  for (let i = 1; i < pixels.length; i++) {
    const pixel = pixels[i]!, key = prefix * 256 + pixel, found = table[key]!;
    if (found !== 0) { prefix = found; continue; }
    emit(prefix);
    if (next < 4096) { table[key] = next; if (next === 1 << size) size++; next++; }
    else { emit(256); table.fill(0); size = 9; next = 258; }
    prefix = pixel;
  }
  emit(prefix); emit(257);
  if (bits > 0) byte(buffer & 255);
  if (block.length > 0) out.push(block.length, ...block);
  return new Uint8Array(out);
}

export class GifWriter {
  readonly #parts: Uint8Array<ArrayBuffer>[] = [];
  #previous: Uint8Array | null = null;
  /** délai en attente : une image identique à la précédente la prolonge */
  #held: { delay: number; write: (delay: number) => void } | null = null;
  readonly width: number; readonly height: number; readonly palette: Palette;
  constructor(width: number, height: number, palette: Palette) {
    this.width = width; this.height = height; this.palette = palette;
    const table = new Uint8Array(768);
    palette.colors.forEach((color, i) => table.set(color, i * 3));
    const word = (value: number): number[] => [value & 255, value >> 8];
    this.#parts.push(new Uint8Array([...'GIF89a'].map((char) => char.charCodeAt(0))), new Uint8Array([...word(width), ...word(height), 0xf7, 0, 0]), table,
      new Uint8Array([0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((char) => char.charCodeAt(0)), 3, 1, 0, 0, 0]));
  }
  /** `delay` en centièmes de seconde */
  add(image: Rgba, delay: number): void {
    const pixels = this.palette.index(image), previous = this.#previous, { width, height } = this;
    let left = 0, top = 0, right = width - 1, bottom = height - 1;
    if (previous) {
      left = width; top = height; right = -1; bottom = -1;
      for (let y = 0, p = 0; y < height; y++) for (let x = 0; x < width; x++, p++) if (pixels[p] !== previous[p]) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; bottom = y; }
      if (right < 0) { if (this.#held) this.#held.delay += delay; return; }
    }
    this.#flush();
    const w = right - left + 1, h = bottom - top + 1, crop = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y + top) * width + x + left; crop[y * w + x] = previous && pixels[p] === previous[p] ? 255 : pixels[p]!; }
    const data = lzw(crop), word = (value: number): number[] => [value & 255, value >> 8];
    this.#held = { delay, write: (total) => {
      this.#parts.push(new Uint8Array([0x21, 0xf9, 4, 0b00000101, ...word(Math.min(65535, total)), 255, 0, 0x2c, ...word(left), ...word(top), ...word(w), ...word(h), 0, 8]), data as Uint8Array<ArrayBuffer>, new Uint8Array([0]));
    } };
    this.#previous = pixels;
  }
  #flush(): void { if (this.#held) { this.#held.write(this.#held.delay); this.#held = null; } }
  finish(): Blob {
    this.#flush();
    return new Blob([...this.#parts, new Uint8Array([0x3b])], { type: 'image/gif' });
  }
}
