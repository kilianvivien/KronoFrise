/**
 * L'enregistrement d'un film. Tout se passe sur l'appareil : les images sont
 * peintes sur une toile, puis confiées à l'encodeur du navigateur (WebCodecs).
 * Rien n'est filmé à l'écran, donc un ordinateur lent met plus de temps mais
 * ne perd aucune image.
 */
import type { Film } from './film';
import { writeMp4, writeWebm, type VideoSample } from './containers';
import { GifWriter, Palette } from './gif';

export type FilmFormat = 'mp4' | 'webm' | 'gif';
export const FILM_MIME: Record<FilmFormat, string> = { mp4: 'video/mp4', webm: 'video/webm', gif: 'image/gif' };
export const VIDEO_FPS = 30;
export const GIF_FPS = 12.5;

const CODECS: Record<'mp4' | 'webm', readonly string[]> = {
  mp4: ['avc1.640033', 'avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42e01f'],
  webm: ['vp09.00.41.08', 'vp09.00.40.08', 'vp8'],
};

function configFor(format: 'mp4' | 'webm', codec: string, width: number, height: number): VideoEncoderConfig {
  return { codec, width, height, framerate: VIDEO_FPS, latencyMode: 'quality',
    // Des aplats et du texte : 0,1 bit par pixel suffit, sans jamais descendre sous 2,5 Mbit/s.
    bitrate: Math.max(2_500_000, Math.round(width * height * VIDEO_FPS * 0.1)), ...(format === 'mp4' ? { avc: { format: 'avc' as const } } : {}) };
}

async function pickCodec(format: 'mp4' | 'webm', width: number, height: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  for (const codec of CODECS[format]) {
    const config = configFor(format, codec, width, height);
    try { if ((await VideoEncoder.isConfigSupported(config)).supported === true) return config; } catch { /* codec inconnu de ce navigateur */ }
  }
  return null;
}

/** Les formats que ce navigateur sait écrire à cette taille, le plus compatible d'abord. */
export async function supportedFormats(width: number, height: number): Promise<FilmFormat[]> {
  const [mp4, webm] = await Promise.all([pickCodec('mp4', width, height), pickCodec('webm', width, height)]);
  return [...(mp4 ? ['mp4' as const] : []), ...(webm ? ['webm' as const] : []), 'gif'];
}

/** Rend la main au navigateur sans subir le ralentissement des minuteries d'un onglet masqué. */
function breathe(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => { port1.close(); resolve(); };
    port2.postMessage(null);
  });
}

export async function recordFilm(film: Film, format: FilmFormat, { onProgress, signal }: { onProgress: (share: number) => void; signal: AbortSignal }): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = film.width; canvas.height = film.height;
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: format === 'gif' });
  if (!context) throw new Error('canvas');
  if (format === 'gif') return recordGif(film, context, onProgress, signal);

  const config = await pickCodec(format, film.width, film.height);
  if (!config) throw new Error('codec');
  const samples: VideoSample[] = [], total = Math.ceil(film.score.duration * VIDEO_FPS);
  let description: Uint8Array | null = null, failure: DOMException | null = null;
  const encoder = new VideoEncoder({
    output(chunk, metadata) {
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
      const extra = metadata?.decoderConfig?.description;
      if (extra && !description) description = new Uint8Array(extra instanceof ArrayBuffer ? extra.slice(0) : (extra as ArrayBufferView).buffer.slice((extra as ArrayBufferView).byteOffset, (extra as ArrayBufferView).byteOffset + extra.byteLength) as ArrayBuffer);
      samples.push({ data, frame: Math.round((chunk.timestamp * VIDEO_FPS) / 1e6), key: chunk.type === 'key' });
    },
    error(cause) { failure = cause; },
  });
  try {
    encoder.configure(config);
    for (let i = 0; i < total; i++) {
      signal.throwIfAborted();
      if (failure) throw failure as Error;
      film.paint(context, i / VIDEO_FPS);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / VIDEO_FPS), duration: Math.round(1e6 / VIDEO_FPS) });
      encoder.encode(frame, { keyFrame: i % (VIDEO_FPS * 2) === 0 });
      frame.close();
      // L'encodeur prend son temps : on attend plutôt que d'accumuler les images en mémoire.
      while (encoder.encodeQueueSize > 6 && !failure) { signal.throwIfAborted(); await breathe(); }
      if (i % 4 === 0) { onProgress(i / total); await breathe(); }
    }
    await encoder.flush();
    if (failure) throw failure as Error;
  } finally { if (encoder.state !== 'closed') encoder.close(); }
  onProgress(1);
  const track = { width: film.width, height: film.height, fps: VIDEO_FPS, samples };
  if (format === 'mp4') {
    if (!description) throw new Error('avcC');
    return new Blob([writeMp4(track, description)], { type: FILM_MIME.mp4 });
  }
  return new Blob([writeWebm(track, config.codec === 'vp8' ? 'V_VP8' : 'V_VP9')], { type: FILM_MIME.webm });
}

async function recordGif(film: Film, context: CanvasRenderingContext2D, onProgress: (share: number) => void, signal: AbortSignal): Promise<Blob> {
  const { width, height, score: { duration } } = film, total = Math.ceil(duration * GIF_FPS);
  const read = (time: number): Uint8ClampedArray => { film.paint(context, time); return context.getImageData(0, 0, width, height).data; };
  const samples: Uint8ClampedArray[] = [];
  for (let i = 0; i < 12; i++) { signal.throwIfAborted(); samples.push(read((duration * (i + 0.5)) / 12)); await breathe(); }
  const writer = new GifWriter(width, height, new Palette(samples));
  for (let i = 0; i < total; i++) {
    signal.throwIfAborted();
    writer.add(read(i / GIF_FPS), 8);
    if (i % 2 === 0) { onProgress(i / total); await breathe(); }
  }
  onProgress(1);
  return writer.finish();
}
