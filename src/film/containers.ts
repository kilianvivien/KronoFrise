/**
 * Conteneurs vidéo — MP4 et WebM, écrits ici plutôt qu'avec une bibliothèque :
 * une seule piste, une cadence fixe, tout en mémoire. Purs, donc testables.
 */
export interface VideoSample { data: Uint8Array; /** instant d'affichage, en images */ frame: number; key: boolean }
export interface VideoTrack { width: number; height: number; fps: number; samples: readonly VideoSample[] }

const ascii = (text: string): number[] => [...text].map((char) => char.charCodeAt(0));
const u16 = (value: number): number[] => [(value >>> 8) & 255, value & 255];
const u32 = (value: number): number[] => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];

function concat(parts: readonly (Uint8Array | readonly number[])[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

/* ---- MP4 (ISO/IEC 14496-12) ---- */
const box = (type: string, ...content: (Uint8Array | readonly number[])[]): Uint8Array => {
  const body = concat(content);
  return concat([u32(body.length + 8), ascii(type), body]);
};
const full = (type: string, version: number, flags: number, ...content: (Uint8Array | readonly number[])[]): Uint8Array =>
  box(type, [version, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255], ...content);
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);
const TICKS = 512;

/** `config` : l'enregistrement avcC donné par l'encodeur. `moov` vient en tête : la lecture démarre sans tout charger. */
export function writeMp4(track: VideoTrack, config: Uint8Array): Uint8Array<ArrayBuffer> {
  const { width, height, fps, samples } = track, count = samples.length, scale = fps * TICKS, media = count * TICKS, movie = Math.round((count / fps) * 1000);
  const keys = samples.flatMap((sample, i) => sample.key ? [i + 1] : []);
  const offsets = samples.map((sample, i) => (sample.frame - i) * TICKS);
  const shift = Math.max(0, -Math.min(0, ...offsets.slice(0, 64)));
  const entry = box('avc1', [0, 0, 0, 0, 0, 0], u16(1), new Uint8Array(16), u16(width), u16(height), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), [255, 255], box('avcC', config),
    // BT.709, plage limitée : sans cela, des lecteurs supposent d'autres primaires et les couleurs virent.
    box('colr', ascii('nclx'), u16(1), u16(1), u16(1), [0]));
  const moov = (first: number): Uint8Array => box('moov',
    full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(movie), u32(0x10000), u16(0x100), new Uint8Array(10), MATRIX, new Uint8Array(24), u32(2)),
    box('trak',
      full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(movie), new Uint8Array(8), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(width * 0x10000), u32(height * 0x10000)),
      ...(shift === 0 ? [] : [box('edts', full('elst', 0, 0, u32(1), u32(movie), u32(shift), u32(0x10000)))]),
      box('mdia',
        full('mdhd', 0, 0, u32(0), u32(0), u32(scale), u32(media), u16(0x55c4), u16(0)),
        full('hdlr', 0, 0, u32(0), ascii('vide'), new Uint8Array(12), ascii('KronoFrise'), [0]),
        box('minf',
          full('vmhd', 0, 1, new Uint8Array(8)),
          box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl',
            full('stsd', 0, 0, u32(1), entry),
            full('stts', 0, 0, u32(1), u32(count), u32(TICKS)),
            ...(offsets.every((offset) => offset === 0) ? [] : [full('ctts', 0, 0, u32(count), concat(offsets.map((offset) => [...u32(1), ...u32(offset + shift)])))]),
            full('stss', 0, 0, u32(keys.length), concat(keys.map(u32))),
            full('stsc', 0, 0, u32(1), u32(1), u32(count), u32(1)),
            full('stsz', 0, 0, u32(0), u32(count), concat(samples.map((sample) => u32(sample.data.length)))),
            full('stco', 0, 0, u32(1), u32(first)))))));
  const head = box('ftyp', ascii('isom'), u32(0x200), ascii('isomiso2avc1mp41'));
  const first = head.length + moov(0).length + 8;
  return concat([head, moov(first), u32(samples.reduce((sum, sample) => sum + sample.data.length, 8)), ascii('mdat'), ...samples.map((sample) => sample.data)]);
}

/* ---- WebM (EBML) ---- */
const size = (value: number): number[] => {
  let length = 1;
  while (value >= 2 ** (7 * length) - 1) length++;
  const bytes: number[] = [];
  let rest = value;
  for (let i = 0; i < length; i++) { bytes.unshift(rest % 256); rest = Math.floor(rest / 256); }
  bytes[0]! |= 1 << (8 - length);
  return bytes;
};
const element = (id: readonly number[], ...content: (Uint8Array | readonly number[])[]): Uint8Array => {
  const body = concat(content);
  return concat([id, size(body.length), body]);
};
const uint = (value: number): number[] => { const bytes: number[] = []; let rest = value; do { bytes.unshift(rest % 256); rest = Math.floor(rest / 256); } while (rest > 0); return bytes; };
const float = (value: number): Uint8Array => { const bytes = new Uint8Array(8); new DataView(bytes.buffer).setFloat64(0, value); return bytes; };

export function writeWebm(track: VideoTrack, codec: 'V_VP9' | 'V_VP8'): Uint8Array<ArrayBuffer> {
  const { width, height, fps, samples } = track, time = (frame: number): number => Math.round((frame * 1000) / fps);
  const header = element([0x1a, 0x45, 0xdf, 0xa3], element([0x42, 0x86], [1]), element([0x42, 0xf7], [1]), element([0x42, 0xf2], [4]), element([0x42, 0xf3], [8]),
    element([0x42, 0x82], ascii('webm')), element([0x42, 0x87], [4]), element([0x42, 0x85], [2]));
  const info = element([0x15, 0x49, 0xa9, 0x66], element([0x2a, 0xd7, 0xb1], uint(1_000_000)), element([0x44, 0x89], float((samples.length * 1000) / fps)),
    element([0x4d, 0x80], ascii('KronoFrise')), element([0x57, 0x41], ascii('KronoFrise')));
  const tracks = element([0x16, 0x54, 0xae, 0x6b], element([0xae], element([0xd7], [1]), element([0x73, 0xc5], [1]), element([0x83], [1]), element([0x9c], [0]), element([0x86], ascii(codec)),
    element([0x23, 0xe3, 0x83], uint(Math.round(1e9 / fps))), element([0xe0], element([0xb0], uint(width)), element([0xba], uint(height)))));
  // Un groupe par image clé : on peut avancer dans le film sans tout relire.
  const groups: VideoSample[][] = [];
  for (const sample of samples) if (sample.key || groups.length === 0) groups.push([sample]); else groups.at(-1)!.push(sample);
  const clusters = groups.map((group) => {
    const start = time(group[0]!.frame);
    return element([0x1f, 0x43, 0xb6, 0x75], element([0xe7], uint(start)), ...group.map((sample) => element([0xa3], [0x81], u16(time(sample.frame) - start), [sample.key ? 0x80 : 0], sample.data)));
  });
  // La position des groupes dépend de la taille du sommaire, qui dépend d'elles : largeur fixe, donc une passe suffit.
  const cues = (positions: readonly number[]): Uint8Array => element([0x1c, 0x53, 0xbb, 0x6b], ...groups.map((group, i) =>
    element([0xbb], element([0xb3], uint(time(group[0]!.frame))), element([0xb7], element([0xf7], [1]), element([0xf1], u32(positions[i]!))))));
  let at = info.length + tracks.length + cues(groups.map(() => 0)).length;
  const positions = clusters.map((cluster) => { const position = at; at += cluster.length; return position; });
  return concat([header, element([0x18, 0x53, 0x80, 0x67], info, tracks, cues(positions), ...clusters)]);
}
