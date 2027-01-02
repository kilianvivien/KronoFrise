/**
 * Mode quiz — PLAN-v2.md §5.4, DESIGN.md §14.
 *
 * La frise est la fiche élève, dessinée par le rendu partagé ; les étiquettes
 * attendent dans le bac. Glisser n'est jamais le seul geste : choisir une
 * étiquette puis un emplacement marche au doigt, à la souris et au clavier.
 */
import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type JSX, type PointerEvent } from 'react';
import { useStore } from 'zustand';
import { attempt, giveUp, NEW_QUIZ, quizDocument, quizItems, quizScore, slotAt, type QuizState } from '../core/quiz';
import { fitInsets } from '../layout/fit';
import { layout } from '../layout/layout';
import { makeScale } from '../layout/scale';
import { itemBoxes } from '../layout/scene';
import { Frise } from '../renderer/Frise';
import { shuffle } from '../shared/shuffle';
import { editorStore } from '../store/editor';
import { documentTheme } from '../themes/style';
import { Icon } from './icons';
import { canvasMeasurer } from './measureText';
import { EDITOR, PRESENT, QUIZ, TOOLBAR } from './strings';
import { resolveToken } from './tokenValues';
import stage from './Presentation.module.css';
import styles from './Quiz.module.css';

/** DESIGN.md §8 et §14 : l'étiquette refusée revient à la courbe de la caméra. */
const RETURN_MS = 240, RETURN_EASING = 'cubic-bezier(0.2, 0, 0, 1)';
const MAX_ZOOM = 8;

interface Drag { id: string; label: string; pointerId: number; startX: number; startY: number; left: number; top: number; moved: boolean }

/** Sans `onExit`, le quiz est tout ce que le lecteur a reçu : rien à quitter. */
export function Quiz({ onExit }: { onExit?: () => void }): JSX.Element {
  const doc = useStore(editorStore, (state) => state.document);
  const theme = documentTheme(doc);
  const host = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1200, height: 600 });
  const [zoom, setZoom] = useState(1);
  const [state, setState] = useState<QuizState>(NEW_QUIZ);
  const [showDates, setShowDates] = useState(true);
  const [armed, setArmed] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const [message, setMessage] = useState<string>(QUIZ.hint);
  const [target, setTarget] = useState<string | null>(null);
  // L'étiquette en main : ce qu'on en dessine, et le geste qui la porte.
  const [lifted, setLifted] = useState<{ id: string; label: string; left: number; top: number } | null>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  const items = useMemo(() => shuffle(quizItems(doc), doc.id), [doc]);
  const labelOf = (id: string): string => items.find((item) => item.id === id)?.label ?? '';
  const waiting = items.filter((item) => !state.placed.includes(item.id));
  const score = quizScore(doc, state);

  const scene = useMemo(() => {
    const width = size.width * zoom;
    const scale = makeScale(doc.axis, width, 0, 1, fitInsets(doc, width, canvasMeasurer));
    return layout(quizDocument(doc, state, !showDates), scale, { measurer: canvasMeasurer, height: size.height, worksheet: true });
  }, [doc, state, showDates, size, zoom]);
  const slots = useMemo(() => {
    const boxes = itemBoxes(scene);
    return items.flatMap((item) => {
      const box = boxes.get(item.id);
      return box && !state.placed.includes(item.id) ? [{ id: item.id, ...box }] : [];
    });
  }, [scene, items, state]);
  const hovered = slots.find((slot) => slot.id === target);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => { if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height }); });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  /** L'emplacement sous un point de l'écran ; null hors de la partie visible de la frise. */
  const slotUnder = (clientX: number, clientY: number): string | null => {
    const element = host.current;
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    return slotAt(slots, clientX - rect.left + element.scrollLeft, clientY - rect.top + element.scrollTop);
  };
  const place = (labelId: string, slotId: string): boolean => {
    const result = attempt(doc, state, labelId, slotId);
    setState(result.state);
    setArmed(result.correct ? null : armed);
    setWrong(result.correct ? null : labelId);
    setMessage((result.correct ? QUIZ.correct : QUIZ.wrong)(labelOf(labelId)));
    return result.correct;
  };
  const arm = (id: string): void => {
    const next = armed === id ? null : id;
    setArmed(next); setWrong(null);
    setMessage(next === null ? QUIZ.hint : QUIZ.armed(labelOf(id)));
  };
  const reveal = (): void => {
    if (armed === null) return;
    setState(giveUp(state, armed)); setMessage(QUIZ.revealed(labelOf(armed)));
    setArmed(null); setWrong(null);
  };
  const restart = (): void => { setState(NEW_QUIZ); setArmed(null); setWrong(null); setMessage(QUIZ.hint); };

  const onDown = (event: PointerEvent<HTMLButtonElement>, id: string): void => {
    if (event.button !== 0 || drag.current !== null) return;
    // Une étiquette refusée revient encore : on n'attend pas pour saisir la suivante.
    setLifted(null);
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    suppressClick.current = false;
    drag.current = { id, label: labelOf(id), pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, left: box.left, top: box.top, moved: false };
  };
  const onMove = (event: PointerEvent): void => {
    const active = drag.current;
    if (active === null || active.pointerId !== event.pointerId) return;
    const dx = event.clientX - active.startX, dy = event.clientY - active.startY;
    if (!active.moved && Math.hypot(dx, dy) < 4) return;
    active.moved = true;
    setLifted({ id: active.id, label: active.label, left: active.left + dx, top: active.top + dy });
    setTarget(slotUnder(event.clientX, event.clientY));
  };
  const finish = (event: PointerEvent, cancelled: boolean): void => {
    const active = drag.current;
    if (active === null || active.pointerId !== event.pointerId) return;
    drag.current = null; setTarget(null);
    if (!active.moved) return;
    // Le clic qui suit un glissement n'arme rien. Il ne vient pas toujours —
    // l'étiquette bien placée a disparu — et ne doit pas en avaler un autre.
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
    const slot = cancelled ? null : slotUnder(event.clientX, event.clientY);
    if (slot !== null && place(active.id, slot)) { setLifted(null); return; }
    // Refusée ou lâchée à côté : elle retourne à sa place dans le bac.
    const back = ghost.current?.animate([{}, { transform: `translate(${active.startX - event.clientX}px, ${active.startY - event.clientY}px)` }],
      { duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : RETURN_MS, easing: RETURN_EASING });
    const settle = (): void => { if (drag.current === null) setLifted(null); };
    if (back) void back.finished.then(settle, settle); else settle();
  };

  const onKey = useEffectEvent((event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    if (armed !== null) { setArmed(null); setMessage(QUIZ.hint); } else onExit?.();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent): void => onKey(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  return <div className={stage.stage} style={{ '--paper': resolveToken(theme.paper) } as CSSProperties} role="region" aria-label={QUIZ.title}>
    <div ref={host} className={styles.frise} data-armed={armed !== null}
      onClick={(event) => {
        const slot = armed === null ? null : slotUnder(event.clientX, event.clientY);
        if (armed !== null && slot !== null) place(armed, slot);
      }}
      onKeyDown={(event) => {
        if (armed === null || (event.key !== 'Enter' && event.key !== ' ') || !(event.target instanceof Element)) return;
        const id = event.target.closest('[data-item-id]')?.getAttribute('data-item-id');
        if (id !== null && id !== undefined && slots.some((slot) => slot.id === id)) { event.preventDefault(); place(armed, id); }
      }}>
      <Frise scene={scene} title={doc.meta.title} theme={theme}>
        {hovered && <rect className={styles.target} x={hovered.x - 3} y={hovered.y - 3} width={hovered.width + 6} height={hovered.height + 6} rx={7} />}
      </Frise>
    </div>
    <p className={styles.message} role="status">{score.total === 0 ? QUIZ.empty : score.done ? QUIZ.score(score.firstTry, score.total) : message}</p>
    {waiting.length > 0 && <div className={styles.tray} role="group" aria-label={QUIZ.tray}>
      {waiting.map((item) => <button key={item.id} type="button" className={styles.label}
        aria-pressed={armed === item.id} data-wrong={wrong === item.id} data-lifted={lifted?.id === item.id}
        onPointerDown={(event) => onDown(event, item.id)} onPointerMove={onMove}
        onPointerUp={(event) => finish(event, false)} onPointerCancel={(event) => finish(event, true)}
        onClick={() => { if (suppressClick.current) suppressClick.current = false; else arm(item.id); }}>{item.label}</button>)}
    </div>}
    {lifted && <div ref={ghost} className={`${styles.label} ${styles.ghost}`} aria-hidden="true" style={{ left: lifted.left, top: lifted.top }}>{lifted.label}</div>}
    <nav className={`${stage.bar} ${styles.bar}`} aria-label={QUIZ.controls}>
      <span className={stage.counter}>{QUIZ.progress(score.placed, score.total)}</span>
      <button disabled={armed === null} onClick={reveal}><Icon name="check" />{QUIZ.answer}</button>
      <button onClick={restart} disabled={state === NEW_QUIZ}><Icon name="undo" />{QUIZ.restart}</button>
      <button aria-pressed={showDates} onClick={() => setShowDates(!showDates)}><Icon name="mask" />{QUIZ.dates}</button>
      <span className={stage.separator} />
      <button className={stage.icon} aria-label={TOOLBAR.zoomOut} title={TOOLBAR.zoomOut} disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom / 1.5))}><Icon name="zoomOut" /></button>
      <span>{EDITOR.zoomPercent(zoom)}</span>
      <button className={stage.icon} aria-label={TOOLBAR.zoomIn} title={TOOLBAR.zoomIn} disabled={zoom >= MAX_ZOOM} onClick={() => setZoom(Math.min(MAX_ZOOM, zoom * 1.5))}><Icon name="zoomIn" /></button>
      {onExit && <><span className={stage.separator} />
        <button onClick={onExit}><Icon name="close" />{PRESENT.exit}</button></>}
    </nav>
  </div>;
}
