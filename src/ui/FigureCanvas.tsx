/**
 * Le canevas des figures — DESIGN.md §22. Le dessin entier est posé, puis
 * regardé à travers une fenêtre : zoomer grossit, sans redisposer. On y
 * sélectionne, renomme, crée et déplace comme sur la frise à bandes ; les
 * réglages fins restent dans l'inspecteur.
 */
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type JSX, type PointerEvent } from 'react';
import { useStore } from 'zustand';
import { addItems, setLabel, type Command } from '../core/commands';
import { compareDates, formatDate, fromFractionalYear, toFractionalYear, type DatePrecision } from '../core/dates';
import { itemEnd } from '../core/document';
import { newId } from '../core/ids';
import type { FigureId, Item } from '../core/types';
import { buildFigure, type Box } from '../figures';
import { clampView, overviewOf } from '../figures/view';
import { FigureView } from '../renderer/FigureView';
import { Marks } from '../renderer/Marks';
import { editorStore } from '../store/editor';
import { documentTheme } from '../themes/style';
import { backdrop } from '../themes/backdrop';
import { CanvasPointers } from './canvasPointers';
import { dateAtTime, datePrecision, moveSelection, selectedStart } from './canvasMath';
import type { Tool } from './gesturePolicy';
import { canvasMeasurer } from './measureText';
import type { CanvasSpot } from './contextMenus';
import type { Renaming } from './EditorCanvas';
import { isMac } from './keys';
import type { Camera } from './presentationCamera';
import { CANVAS, EDITOR } from './strings';
import { createFromImages, imageFiles, setItemImage } from './images';
import { resolveToken } from './tokenValues';
import styles from './Editor.module.css';

export const FIGURE_ZOOM_MAX = 8;
/** En deçà, l'ensemble serait illisible : la figure tient alors en largeur et se fait défiler. */
const READABLE = 0.45;

interface Props {
  figureId: FigureId; tool: Tool; setTool: (tool: Tool) => void;
  zoom: number; setZoom: (zoom: number) => void; glide: (to: Camera, width: number) => void;
  onWidth: (width: number) => void; focusItem: { id: string; serial: number } | null;
  worksheet?: boolean; readOnly?: boolean;
  onMenu?: (spot: CanvasSpot) => void; renaming?: Renaming | null;
}
interface Gesture { id: number; kind: 'pan' | 'move' | 'create'; x: number; y: number; centre: { x: number; y: number }; time: number | null; itemId?: string; ids: readonly string[]; moved: boolean; command: Command | null; created?: Item }

export function FigureCanvas({ figureId, tool, setTool, zoom, setZoom, glide, onWidth, focusItem, worksheet = false, readOnly = false, onMenu, renaming = null }: Props): JSX.Element {
  const state = useStore(editorStore), doc = state.preview ?? state.document, theme = documentTheme(doc);
  const host = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const pointers = useRef(new CanvasPointers()), gesture = useRef<Gesture | null>(null), pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [centre, setCentre] = useState<{ x: number; y: number } | null>(null);
  const [editing, setEditing] = useState<{ id: string; value: string; created?: Item } | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const figure = useMemo(() => buildFigure(doc, figureId, { measurer: canvasMeasurer, worksheet }), [doc, figureId, worksheet]);
  const paper = useMemo(() => backdrop(theme, size.width, size.height), [theme, size]);

  const aspect = Math.max(0.2, size.width / Math.max(size.height, 1));
  const whole = overviewOf(figure, aspect, 8), fits = size.width / whole.width >= READABLE || figure.width / figure.height > aspect;
  const base = fits ? whole.width : figure.width + 16;
  const shown = useCallback((at: { x: number; y: number } | null, level: number): Box => {
    const width = base / level, height = width / aspect;
    const { x, y } = at ?? { x: figure.width / 2, y: fits ? figure.height / 2 : 0 };
    return clampView({ x: x - width / 2, y: y - height / 2, width, height }, figure);
  }, [aspect, base, figure, fits]);
  const view = shown(centre, zoom), unit = view.width / size.width;
  const middle = (box: Box): { x: number; y: number } => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

  useEffect(() => {
    if (!host.current) return;
    const observer = new ResizeObserver(([entry]) => { if (entry) { setSize({ width: entry.contentRect.width, height: entry.contentRect.height }); onWidth(entry.contentRect.width); } });
    observer.observe(host.current); return () => observer.disconnect();
  }, [onWidth]);
  const focus = useEffectEvent((id: string) => {
    const box = figure.items.find((item) => item.id === id)?.box;
    if (!box) return;
    setCentre(middle(box)); if (zoom < 1.6) glide({ zoom: 1.6, pan: 0 }, size.width);
  });
  useEffect(() => {
    if (!focusItem) return;
    const frame = requestAnimationFrame(() => focus(focusItem.id));
    return () => cancelAnimationFrame(frame);
  }, [focusItem]);
  useLayoutEffect(() => { if (editing) { input.current?.focus(); input.current?.select(); } }, [editing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /** pixels de la fenêtre → coordonnées du dessin */
  const at = (event: { clientX: number; clientY: number }): { x: number; y: number } => {
    const rect = host.current!.getBoundingClientRect();
    return { x: view.x + (event.clientX - rect.left) * unit, y: view.y + (event.clientY - rect.top) * unit };
  };
  const zoomAt = (next: number, point: { x: number; y: number }): void => {
    const level = Math.max(1, Math.min(FIGURE_ZOOM_MAX, next)), ratio = zoom / level, now = middle(view);
    setZoom(level); setCentre(middle(shown({ x: point.x + (now.x - point.x) * ratio, y: point.y + (now.y - point.y) * ratio }, level)));
  };
  const wheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    if (editing || gesture.current) return;
    if (event.ctrlKey || event.metaKey) zoomAt(zoom * Math.exp(-event.deltaY / 180), at(event));
    else { const now = middle(view); setCentre(middle(shown({ x: now.x + (event.shiftKey ? event.deltaY : event.deltaX) * unit, y: now.y + (event.shiftKey ? 0 : event.deltaY) * unit }, zoom))); }
  });
  useEffect(() => {
    const element = host.current, listener = (event: WheelEvent): void => wheel(event);
    element?.addEventListener('wheel', listener, { passive: false });
    return () => element?.removeEventListener('wheel', listener);
  }, []);
  const cancel = useCallback(() => {
    pointers.current.clear(); gesture.current = null; pinch.current = null;
    editorStore.getState().previewCommand(null); setDragging(false); setTooltip(null); setEditing(null);
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent): void => { if (event.key === 'Escape') { cancel(); setTool('auto'); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [cancel, setTool]);

  const span = toFractionalYear(doc.axis.end) - toFractionalYear(doc.axis.start);
  const precision: DatePrecision = span < 3 ? 'day' : span < 30 ? 'month' : 'year';
  const timeAt = (point: { x: number; y: number }): number => {
    if (figure.timeAt) return Math.max(toFractionalYear(doc.axis.start), Math.min(toFractionalYear(doc.axis.end), figure.timeAt(point.x, point.y)));
    // Sans échelle (les vignettes), un élément neuf suit le dernier ; sa date s'ajuste dans l'inspecteur.
    const last = state.document.items.at(-1);
    return last ? toFractionalYear(itemEnd(last)) : toFractionalYear(doc.axis.start);
  };
  const idAt = (target: EventTarget | null): string | undefined => (target instanceof Element ? target.closest('[data-item-id]')?.getAttribute('data-item-id') : undefined) ?? undefined;
  const color = state.document.items.at(-1)?.color ?? 'brique', laneId = doc.lanes[0]!.id;

  const onDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (editing || (event.ctrlKey && isMac) || (event.button !== 0 && event.button !== 1)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const intent = pointers.current.down({ id: event.pointerId, type: event.pointerType, x: event.clientX - rect.left, y: event.clientY - rect.top });
    if (intent === 'ignore') return;
    event.currentTarget.setPointerCapture(event.pointerId); event.preventDefault(); event.currentTarget.focus();
    const pair = pointers.current.pair();
    if (pair) { gesture.current = null; state.previewCommand(null); setDragging(false); setTooltip(null); pinch.current = { distance: pair.distance, zoom }; return; }
    const id = idAt(event.target);
    let ids = state.selection;
    if (id !== undefined && event.button === 0) {
      ids = event.shiftKey ? (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]) : ids.includes(id) ? ids : [id];
      state.select(ids);
    } else if (id === undefined) state.select([]);
    const kind = event.button === 1 || readOnly ? 'pan' : id !== undefined ? (figure.timeAt ? 'move' : 'pan') : tool === 'auto' ? 'pan' : 'create';
    gesture.current = { id: event.pointerId, kind, x: event.clientX, y: event.clientY, centre: middle(view), time: timeAt(at(event)), ids, moved: false, command: null, ...(id === undefined ? {} : { itemId: id }) };
  };
  const onMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!pointers.current.has(event.pointerId)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointers.current.move({ id: event.pointerId, type: event.pointerType, x: event.clientX - rect.left, y: event.clientY - rect.top });
    const pair = pointers.current.pair();
    if (pair && pinch.current) { zoomAt(pinch.current.zoom * pair.distance / Math.max(1, pinch.current.distance), { x: view.x + pair.x * unit, y: view.y + pair.y * unit }); return; }
    const active = gesture.current;
    if (!active || active.id !== event.pointerId) return;
    const dx = event.clientX - active.x, dy = event.clientY - active.y;
    if (!active.moved && Math.hypot(dx, dy) < 4) return;
    active.moved = true; setDragging(true);
    if (active.kind === 'pan') { setCentre(middle(shown({ x: active.centre.x - dx * unit, y: active.centre.y - dy * unit }, zoom))); return; }
    const time = timeAt(at(event));
    let text: string | null = null;
    if (active.kind === 'move') {
      const date = active.itemId === undefined ? undefined : selectedStart(state.document, active.itemId);
      if (!date || active.time === null) return;
      active.command = moveSelection(state.document, active.ids, time - active.time, datePrecision(date));
      state.previewCommand(active.command);
      const moved = selectedStart(editorStore.getState().preview ?? state.document, active.itemId!);
      text = moved ? formatDate(moved) : null;
    } else if (tool === 'period' && active.time !== null) {
      const [start, end] = [dateAtTime(Math.min(time, active.time), precision), dateAtTime(Math.max(time, active.time), precision)];
      if (compareDates(start, end) >= 0) return;
      active.created = { id: active.created?.id ?? newId(), kind: 'period', start, end, label: EDITOR.period, laneId, color, shape: 'bar' };
      active.command = addItems(state.document, [active.created]); state.previewCommand(active.command);
      text = EDITOR.range(formatDate(start), formatDate(end));
    }
    if (text !== null) setTooltip({ x: event.clientX - rect.left, y: event.clientY - rect.top, text });
  };
  const onUp = (event: PointerEvent<HTMLDivElement>): void => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.up(event.pointerId);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (pinch.current) { pinch.current = null; return; }
    const active = gesture.current;
    if (!active || active.id !== event.pointerId) return;
    gesture.current = null; setDragging(false); setTooltip(null);
    if (active.kind === 'create') {
      let item = active.created;
      if (!item && tool === 'event' && !active.moved && active.time !== null) item = { id: newId(), kind: 'event', date: dateAtTime(active.time, precision), label: EDITOR.event, laneId, color };
      if (item) { state.previewCommand(addItems(state.document, [item])); state.select([item.id]); setEditing({ id: item.id, value: item.label, created: item }); }
    } else if (active.moved && active.command) state.dispatch(active.command);
  };
  const finish = (keep: boolean): void => {
    if (!editing) return;
    const { created, id } = editing, label = editing.value.trim() || (created?.kind === 'period' ? EDITOR.period : EDITOR.event);
    state.previewCommand(null); setEditing(null);
    if (keep && created) { state.dispatch(addItems(state.document, [{ ...created, label }])); state.select([id]); setTool('auto'); }
    else if (keep && state.document.items.find((item) => item.id === id)?.label !== label) state.dispatch(setLabel(id, label));
    else if (!keep && created) state.select([]);
    host.current?.focus();
  };
  const rename = (id: string | undefined): void => {
    const item = readOnly ? undefined : state.document.items.find((candidate) => candidate.id === id);
    if (item) { state.select([item.id]); setEditing({ id: item.id, value: item.label }); }
  };
  const startNaming = useEffectEvent(({ id, created }: Renaming) => {
    if (!created) { rename(id); return; }
    state.previewCommand(addItems(state.document, [created])); state.select([id]); setEditing({ id, value: created.label, created });
  });
  // Avant la prochaine touche, comme dans EditorCanvas.
  useLayoutEffect(() => { if (renaming) startNaming(renaming); }, [renaming]); // eslint-disable-line react-hooks/set-state-in-effect -- le second rendu, immédiat, est voulu
  const boxes = figure.items.filter((item) => state.selection.includes(item.id)).map((item) => item.box);
  const editBox = editing ? figure.items.find((item) => item.id === editing.id)?.box : undefined;

  return <div ref={host} className={`${styles.canvas} ${styles.figureCanvas}`} style={{ '--paper': resolveToken(theme.paper) } as CSSProperties} tabIndex={0} role="region" aria-label={EDITOR.canvas}
    data-tool={tool === 'auto' ? 'pan' : tool} data-dragging={dragging}
    onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); }}
    onDrop={(event) => {
      event.preventDefault();
      const files = imageFiles(event.dataTransfer), id = idAt(event.target);
      if (readOnly || files.length === 0) return;
      if (id !== undefined) void setItemImage(id, files[0]!);
      else void createFromImages(files, fromFractionalYear(timeAt(at(event)), precision), laneId);
    }}
    onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={cancel}
    onFocus={(event) => { const id = idAt(event.target); if (id !== undefined && !state.selection.includes(id)) state.select([id]); }}
    onContextMenu={(event) => {
      if (readOnly || editing) return;
      event.preventDefault(); cancel();
      const point = at(event);
      onMenu?.({ x: event.clientX, y: event.clientY, itemId: idAt(event.target) ?? null, laneId: null, date: dateAtTime(timeAt(point), precision), axis: false });
    }}
    onDoubleClick={(event) => rename(idAt(event.target))}
    onKeyDown={(event) => { const id = idAt(event.target); if (id !== undefined && (event.key === 'Enter' || event.key === 'F2')) { event.preventDefault(); event.stopPropagation(); rename(id); } }}>
    {paper.length > 0 && <svg className={styles.figurePaper} aria-hidden="true" width={size.width} height={size.height}><Marks id="sheet" marks={paper} /></svg>}
    <FigureView figure={figure} title={doc.meta.title} theme={theme} transparent view={view} style={{ width: '100%', height: '100%', position: 'relative' }}>
      {boxes.map((box, index) => <rect key={index} className={styles.selection} x={box.x - 3} y={box.y - 3} width={box.width + 6} height={box.height + 6} rx={6} style={{ strokeWidth: 2 * unit }} />)}
    </FigureView>
    {doc.items.length === 0 && <div className={styles.empty} style={{ color: resolveToken(theme.rulerInk) }}>
      <p className={styles.emptyTitle} style={{ color: resolveToken(theme.axisInk) }}>{tool === 'event' ? CANVAS.placeEvent : tool === 'period' ? CANVAS.placePeriod : CANVAS.emptyTitle}</p><p>{CANVAS.emptyHint}</p>
    </div>}
    {editing && editBox && <input ref={input} className={styles.inline} aria-label={EDITOR.label} value={editing.value}
      style={{ left: Math.max(4, Math.min(size.width - 244, (editBox.x - view.x) / unit)), top: Math.max(4, Math.min(size.height - 36, (editBox.y - view.y) / unit)), width: 240 }}
      onChange={(event) => setEditing({ ...editing, value: event.target.value })} onPointerDown={(event) => event.stopPropagation()} onBlur={() => finish(true)}
      onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); finish(event.key === 'Enter'); } }} />}
    {tooltip && <div className={styles.tooltip} style={{ left: Math.min(size.width - 180, tooltip.x + 16), top: tooltip.y - 36 }}>{tooltip.text}</div>}
  </div>;
}
