/**
 * Créer un film — DESIGN.md §23. L'aperçu joue le vrai film, peint par le même
 * code que le fichier : ce qui se voit ici est ce qui sera enregistré.
 */
import { useCallback, useEffect, useRef, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { exportFilename } from '../export/render';
import { frameSize, makeFilm, type Film, type FilmShape } from '../film/film';
import { FILM_MIME, recordFilm, supportedFormats, type FilmFormat } from '../film/record';
import { PACES, type FilmStyle, type Pace } from '../film/score';
import { platform } from '../platform';
import { editorStore } from '../store/editor';
import { Check, Choices } from './fields';
import { Icon } from './icons';
import { canvasMeasurer } from './measureText';
import { Modal } from './Modal';
import { FILM } from './strings';
import styles from './Editor.module.css';
import own from './FilmDialog.module.css';

const STYLES: readonly FilmStyle[] = ['tour', 'unveil', 'travel'];
const SIDES = { gif: [360, 480], video: [720, 1080] } as const;
/** L'aperçu n'a pas besoin de plus : la boîte fait 560 px de large. */
const PREVIEW_SIDE = 540;

export function FilmDialog({ onClose, onDone }: { onClose: () => void; onDone: (message: string) => void }): JSX.Element {
  const doc = useStore(editorStore, (state) => state.document);
  const [style, setStyle] = useState<FilmStyle>('tour');
  const [pace, setPace] = useState<Pace>('normal');
  const [shape, setShape] = useState<FilmShape>('wide');
  const [title, setTitle] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [formats, setFormats] = useState<readonly FilmFormat[] | null>(null);
  const [wanted, setFormat] = useState<FilmFormat | null>(null);
  const [sharp, setSharp] = useState(true);
  const [film, setFilm] = useState<Film | null>(null);
  const [recording, setRecording] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string; format: FilmFormat } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const empty = doc.items.length === 0;

  const format = wanted ?? formats?.[0] ?? 'gif', side = SIDES[format === 'gif' ? 'gif' : 'video'][sharp ? 1 : 0];
  const size = frameSize(shape, side);
  useEffect(() => {
    const { width, height } = frameSize(shape, 1080);
    let current = true;
    void supportedFormats(width, height).then((found) => { if (current) setFormats(found); });
    return () => { current = false; };
  }, [shape]);
  useEffect(() => {
    if (empty) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      makeFilm(doc, { style, pace: PACES[pace], title, captions, shape, side: PREVIEW_SIDE }, canvasMeasurer, controller.signal)
        .then((made) => { if (!controller.signal.aborted) setFilm(made); })
        .catch(() => { if (!controller.signal.aborted) setError(FILM.failed); });
    }, 60);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [doc, style, pace, title, captions, shape, empty]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  const create = async (): Promise<void> => {
    const controller = new AbortController();
    abort.current = controller; setError(null); setRecording(0);
    try {
      const made = await makeFilm(doc, { style, pace: PACES[pace], title, captions, shape, side }, canvasMeasurer, controller.signal);
      const blob = await recordFilm(made, format, { onProgress: setRecording, signal: controller.signal });
      setResult({ blob, url: URL.createObjectURL(blob), format });
    } catch { if (!controller.signal.aborted) setError(FILM.failed); }
    finally { setRecording(null); abort.current = null; }
  };
  const save = async (): Promise<void> => {
    if (!result) return;
    try {
      const { blob } = result, extension = result.format;
      if (await platform().exportFile(blob, { filename: exportFilename(doc, extension, 'frise'), description: FILM.formats[extension], mime: FILM_MIME[extension], extension: `.${extension}` })) { onDone(FILM.saved); onClose(); }
    } catch { setError(FILM.failed); }
  };
  const busy = recording !== null;

  return <Modal title={FILM.title} className={own.dialog} sticky={busy} onClose={() => { if (busy) abort.current?.abort(); else onClose(); }}>
    <div className={own.layout}>
      <div className={own.left}>
        {result ? <div className={own.screen} data-shape={shape}>
          {result.format === 'gif' ? <img src={result.url} alt={FILM.preview} /> : <video src={result.url} controls autoPlay muted loop playsInline aria-label={FILM.preview} />}
        </div> : <Player film={film} shape={shape} empty={empty} paused={busy} />}
        {busy && <div className={own.progress}><progress max={1} value={recording} aria-label={FILM.recording} /><span role="status">{FILM.progress(Math.floor(recording * 100))}</span></div>}
        {result && <p className={own.ready} role="status"><Icon name="check" />{FILM.ready(megabytes(result.blob.size))}</p>}
        {!busy && !result && film && <p className={own.facts}>{FILM.facts(film.score.duration, size.width, size.height)}</p>}
      </div>
      <fieldset className={`${own.settings} exportForm`} disabled={busy || result !== null}>
        <legend className="srOnly">{FILM.settings}</legend>
        <div className={own.styles} role="group" aria-label={FILM.style}>
          {STYLES.map((id) => <button key={id} type="button" aria-pressed={style === id} onClick={() => setStyle(id)}>
            <StyleSketch id={id} /><span><b>{FILM.styles[id].name}</b><small>{FILM.styles[id].hint}</small></span>
          </button>)}
        </div>
        <Choices label={FILM.pace} value={pace} onChange={setPace} options={(['slow', 'normal', 'fast'] as const).map((value) => ({ value, label: FILM.paces[value] }))} />
        <Choices label={FILM.shape} value={shape} onChange={setShape} options={(['wide', 'square', 'tall'] as const).map((value) => ({ value, label: FILM.shapes[value], text: FILM.shapeNames[value] }))} />
        <Choices label={FILM.format} value={format} onChange={setFormat} options={(formats ?? ['gif' as const]).map((value) => ({ value, label: FILM.formats[value], text: value.toUpperCase() }))} />
        <Choices label={FILM.quality} value={sharp ? 'high' : 'low'} onChange={(value) => setSharp(value === 'high')}
          options={(['low', 'high'] as const).map((value, i) => { const pixels = SIDES[format === 'gif' ? 'gif' : 'video'][i]!; return { value, label: FILM.side(pixels), text: String(pixels) }; })} />
        <Check wide label={FILM.titleCard} value={title} onChange={setTitle} />
        <Check wide label={FILM.captions} value={captions} onChange={setCaptions} />
        <p className="note"><Icon name={format === 'gif' ? 'image' : 'film'} />{formats !== null && formats.length === 1 ? FILM.onlyGif : FILM.formatHints[format]}</p>
      </fieldset>
    </div>
    {error !== null && <p className="exportError" role="alert">{error}</p>}
    <div className={styles.dialogActions}>
      {result ? <>
        <button className={styles.button} onClick={() => setResult(null)}>{FILM.again}</button>
        <button className={styles.primary} onClick={() => { void save(); }}>{FILM.save}</button>
      </> : <>
        <button className={styles.button} onClick={() => { if (busy) abort.current?.abort(); else onClose(); }}>{busy ? FILM.stop : FILM.cancel}</button>
        <button className={styles.primary} disabled={busy || empty || formats === null} onClick={() => { void create(); }}>{busy ? FILM.recording : FILM.create}</button>
      </>}
    </div>
  </Modal>;
}

function megabytes(bytes: number): string {
  return (bytes / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
}

/** L'aperçu : lecture, pause, et une barre où se déplacer. */
function Player({ film, shape, empty, paused }: { film: Film | null; shape: FilmShape; empty: boolean; paused: boolean }): JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null), time = useRef(0), bar = useRef<HTMLInputElement>(null), label = useRef<HTMLSpanElement>(null);
  // En mouvement réduit, l'aperçu attend qu'on le lance.
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const paint = useCallback((at: number) => {
    const context = canvas.current?.getContext('2d', { alpha: false });
    if (!film || !context) return;
    time.current = Math.max(0, Math.min(film.score.duration, at)); film.paint(context, time.current);
    if (bar.current) { bar.current.value = String(time.current); bar.current.style.setProperty('--share', `${(time.current / film.score.duration) * 100}%`); bar.current.setAttribute('aria-valuetext', FILM.clock(time.current)); }
    if (label.current) label.current.textContent = `${FILM.clock(time.current)} / ${FILM.clock(film.score.duration)}`;
  }, [film]);
  useEffect(() => {
    if (!film) return;
    if (canvas.current) { canvas.current.width = film.width; canvas.current.height = film.height; }
    // Mouvement réduit : une image du milieu dit plus que le carton d'ouverture.
    if (time.current === 0 && window.matchMedia('(prefers-reduced-motion: reduce)').matches) time.current = film.score.duration / 2;
    paint(time.current);
  }, [film, paint]);
  useEffect(() => {
    if (!film || !playing || paused) return;
    let frame = 0, last = performance.now();
    const tick = (now: number): void => {
      const next = time.current + Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
      paint(next >= film.score.duration ? 0 : next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [film, playing, paused, paint]);
  return <>
    <div className={own.screen} data-shape={shape} data-loading={film === null && !empty}>
      {empty ? <p>{FILM.empty}</p> : <canvas ref={canvas} role="img" aria-label={FILM.preview} onClick={() => setPlaying((value) => !value)} />}
      {film === null && !empty && <span className={own.loading} role="status">{FILM.preparing}</span>}
    </div>
    <div className={own.controls}>
      <button type="button" className={styles.icon} disabled={!film || paused} aria-label={playing ? FILM.pause : FILM.play} title={playing ? FILM.pause : FILM.play} onClick={() => setPlaying((value) => !value)}><Icon name={playing ? 'pause' : 'play'} /></button>
      <input ref={bar} type="range" aria-label={FILM.position} min={0} max={film?.score.duration ?? 1} step={0.05} defaultValue={0} disabled={!film || paused}
        onChange={(event) => { setPlaying(false); paint(Number(event.target.value)); }} />
      <span ref={label}>0:00</span>
    </div>
  </>;
}

/** Trois croquis animés : ce que fait la caméra. */
function StyleSketch({ id }: { id: FilmStyle }): JSX.Element {
  return <svg viewBox="0 0 64 40" aria-hidden="true" data-sketch={id}>
    <path d="M6 31H58" stroke="currentColor" opacity={0.5} />
    {[[8, 20], [24, 12], [42, 20]].map(([x, y], i) => <rect key={i} className={own.chip} style={{ animationDelay: `${i * 0.7}s` }} x={x} y={y} width={14} height={7} rx={2} fill="var(--accent)" />)}
    {id !== 'unveil' && <rect className={id === 'tour' ? own.focus : own.pass} x={4} y={7} width={id === 'tour' ? 22 : 26} height={27} rx={3} fill="none" stroke="currentColor" strokeWidth={1.5} />}
  </svg>;
}
