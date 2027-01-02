/**
 * Une frise reçue par un lien — PLAN-v2.md §5.5, DESIGN.md §15.
 *
 * Le même canevas que l'éditeur, en lecture seule. Rien n'est enregistré sur
 * l'appareil tant que le lecteur ne demande pas sa propre copie.
 */
import { Suspense, useEffect, useMemo, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { maskOf } from '../core/document';
import { hides } from '../core/pedagogy';
import { itemDatesText } from '../core/search';
import { fitInsets } from '../layout/fit';
import { platform } from '../platform';
import { quizOnly, type ShareAccess } from '../store/shareLink';
import { editorStore } from '../store/editor';
import { EditorCanvas } from './EditorCanvas';
import { FigureCanvas } from './FigureCanvas';
import { Icon } from './icons';
import { canvasMeasurer } from './measureText';
import { Presentation } from './Presentation';
import { Quiz } from './lazy';
import { EDITOR, SHARE, WORKSHEET } from './strings';
import editorStyles from './Editor.module.css';
import stage from './Presentation.module.css';
import { useCamera } from './useCamera';
import styles from './SharedView.module.css';

const noTool = (): void => {};

export function SharedView({ access, onEdit }: { access: ShareAccess; onEdit: () => void }): JSX.Element {
  const doc = useStore(editorStore, (state) => state.document);
  const selection = useStore(editorStore, (state) => state.selection);
  const [mode, setMode] = useState<'view' | 'present' | 'quiz'>(access.kind === 'quiz' ? 'quiz' : 'view');
  const worksheet = access.kind === 'worksheet';
  const { zoom, pan, setZoom, setPan, glide } = useCamera();
  const [width, setWidth] = useState(800);
  const insets = useMemo(() => fitInsets(doc, width, canvasMeasurer), [doc, width]);
  useEffect(() => { platform().setWindowState({ title: doc.meta.title, edited: false, file: null }); }, [doc.meta.title]);
  const item = selection.length === 1 ? doc.items.find((candidate) => candidate.id === selection[0]) : undefined;
  const mask = worksheet && item ? maskOf(doc, item.id) : undefined;
  const back = (): void => setMode('view');
  const status = worksheet ? SHARE.worksheet : SHARE.readOnly;

  // La frise n'est pas seulement cachée derrière le quiz : elle n'est pas rendue.
  if (quizOnly(access)) return <Suspense><Quiz /></Suspense>;

  return <div className={editorStyles.app}>
    <header className={styles.toolbar}>
      <h1>{doc.meta.title}</h1>
      <span className={styles.readOnly}>{doc.meta.author === undefined ? status : `${doc.meta.author} · ${status}`}</span>
      <span className={editorStyles.spacer} />
      {!worksheet && <>
        <button className={editorStyles.button} onClick={() => setMode('present')}><Icon name="present" />{SHARE.present}</button>
        <button className={editorStyles.button} onClick={() => setMode('quiz')}><Icon name="quiz" />{SHARE.quiz}</button>
      </>}
      {access.copy && <button className={editorStyles.primary} onClick={onEdit}><Icon name="edit" />{worksheet ? SHARE.fill : SHARE.edit}</button>}
    </header>
    <main className={`${editorStyles.main} ${styles.main}`}>
      {doc.figure !== undefined ? <FigureCanvas figureId={doc.figure} readOnly worksheet={worksheet} tool="auto" setTool={noTool} zoom={zoom} setZoom={setZoom} onWidth={setWidth} focusItem={null} glide={glide} />
        : <EditorCanvas readOnly worksheet={worksheet} tool="auto" setTool={noTool} insets={insets} zoom={zoom} setZoom={setZoom} pan={pan} setPan={setPan} onWidth={setWidth} focusItem={null} glide={glide} />}
      {item && <aside className={`${stage.card} ${styles.card}`} aria-live="polite">
        <button className={editorStyles.icon} aria-label={SHARE.cardClose} title={SHARE.cardClose} onClick={() => editorStore.getState().select([])}><Icon name="close" /></button>
        <h2>{hides(mask, 'label') ? WORKSHEET.blank : item.label}</h2>
        <p className={stage.dates}>{hides(mask, 'date') ? WORKSHEET.blank : itemDatesText(item)}</p>
        {item.description !== undefined && item.description !== '' && <p>{item.description}</p>}
      </aside>}
    </main>
    <footer className={editorStyles.footer}><span className={editorStyles.hint}><span className={editorStyles.desktopHint}>{SHARE.hint}</span><span className={editorStyles.touchHint}>{SHARE.touchHint}</span></span>
      <span>{EDITOR.zoomPercent(zoom)}</span></footer>
    {mode === 'present' && <Presentation onExit={back} />}
    {mode === 'quiz' && <Suspense><Quiz onExit={back} /></Suspense>}
  </div>;
}
