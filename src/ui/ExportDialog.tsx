/**
 * Exporter — PLAN.md §3.6 et docs/format.md §9.
 *
 * Le PDF vectoriel est la sortie phare : A4/A3, portrait ou paysage, et la
 * frise murale répartie sur plusieurs feuilles à assembler. SVG et PNG sortent
 * de la même scène. La fiche élève s'exporte telle qu'elle s'affiche.
 */
import { useMemo, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { editorStore } from '../store/editor';
import { exportCsv, exportText } from '../core/exporters';
import { findingCount, reviewDocument } from '../core/review';
import { cardPageCount, type CardsPerSheet } from '../export/cardLayout';
import { platform } from '../platform';
import { exportBounds, exportFilename, exportPng, exportSvg } from '../export/render';
import { paginate, sceneHeightFor, sceneWidthFor, type Orientation, type PageSize } from '../export/paper';
import { canvasMeasurer } from './measureText';
import { Check, Choices } from './fields';
import { Modal } from './Modal';
import { Icon, type IconName } from './icons';
import { EXPORT, FILM, REVIEW } from './strings';
import styles from './Editor.module.css';

type Format = 'pdf' | 'html' | 'svg' | 'png' | 'text' | 'csv';
type PdfContent = 'frise' | 'exercise' | 'cards';

/** Largeur de scène des exports d'image, en pixels CSS (DESIGN.md §3.6). */
const IMAGE_WIDTH = 1600;

const FORMATS: { value: Format; label: string; icon: IconName }[] = [
  { value: 'pdf', label: EXPORT.pdf, icon: 'pdf' },
  { value: 'html', label: EXPORT.html, icon: 'web' },
  { value: 'svg', label: EXPORT.svg, icon: 'vector' },
  { value: 'png', label: EXPORT.png, icon: 'raster' },
  { value: 'text', label: EXPORT.text, icon: 'text' },
  { value: 'csv', label: EXPORT.csv, icon: 'table' },
];

export function ExportDialog({ worksheet, onClose, onDone, onCopied, onReview, onFilm }: {
  worksheet: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
  /** copié, donc sans fichier à montrer */
  onCopied: (message: string) => void;
  onReview: () => void;
  onFilm: () => void;
}): JSX.Element {
  const doc = useStore(editorStore, (state) => state.document);
  const hasGradient = doc.items.some((item) => item.fillStyle === 'gradient');
  const [format, setFormat] = useState<Format>('pdf');
  const [size, setSize] = useState<PageSize>('a4');
  const [orientation, setOrientation] = useState<Orientation>('landscape');
  const [wallWanted, setWall] = useState(false);
  const [pages, setPages] = useState(3);
  const [ratio, setRatio] = useState(2);
  const [transparent, setTransparent] = useState(false);
  const [answerKey, setAnswerKey] = useState(false);
  const [content, setContent] = useState<PdfContent>('frise');
  const [perSheet, setPerSheet] = useState<CardsPerSheet>(8);
  const toCheck = useMemo(() => findingCount(reviewDocument(doc)), [doc]);
  const exercise = content === 'exercise', cards = content === 'cards';
  // Une liste, un tableau ou des cartes de rien n'auraient aucun sens.
  const blank = doc.items.length === 0 && (format === 'text' || format === 'csv' || (format === 'pdf' && cards));
  const [quiz, setQuiz] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Une figure tient sur une feuille ; seul l'axe central s'étire comme la frise. L'exercice à découper reste en bandes.
  const single = doc.figure !== undefined && doc.figure !== 'median' && content === 'frise', wall = wallWanted && !single;
  const paper = { size, orientation, wall };
  const sheet = paginate(
    sceneWidthFor(paper, wall ? pages : 1),
    sceneHeightFor(paper),
    paper,
  );

  const run = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      if (format === 'text' || format === 'csv') {
        const text = format === 'text' ? exportText(doc, { masked: worksheet }) : exportCsv(doc);
        const [mime, extension, description] = format === 'text' ? ['text/plain', 'txt', EXPORT.text] as const : ['text/csv', 'csv', EXPORT.csv] as const;
        if (await platform().exportFile(new Blob([text], { type: mime }), { filename: exportFilename(doc, extension, 'frise'), description, mime, extension: `.${extension}` })) onDone(EXPORT.done);
      } else if (format === 'pdf' && cards) {
        const { exportCards } = await import('../export/cards');
        const blob = new Blob([await exportCards(doc, { perSheet }) as unknown as BlobPart], { type: 'application/pdf' });
        if (await platform().exportFile(blob, { filename: exportFilename(doc, 'pdf', 'frise'), description: EXPORT.pdf, mime: 'application/pdf', extension: '.pdf' })) onDone(EXPORT.done);
      } else if (format === 'pdf') {
        // pdf-lib et le rendu headless ne se chargent qu'à l'export : la
        // première ouverture de l'éditeur n'a pas à les payer.
        const [{ exportPdf }, { exportExercise }] = await Promise.all([import('../export/pdf'), import('../export/exercise')]);
        const settings = { ...paper, pages, worksheet, answerKey, measurer: canvasMeasurer };
        const bytes = exercise ? await exportExercise(doc, settings) : await exportPdf(doc, settings);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        if (await platform().exportFile(blob, { filename: exportFilename(doc, 'pdf', 'frise'), description: EXPORT.pdf, mime: 'application/pdf', extension: '.pdf' })) onDone(EXPORT.done);
      } else if (format === 'html') {
        const [{ exportHtml, VIEWER_WIDTH }, { exportQuizHtml }] = await Promise.all([import('../export/html'), import('../export/quizHtml')]);
        const html = quiz
          ? await exportQuizHtml(doc, { width: VIEWER_WIDTH, measurer: canvasMeasurer })
          : await exportHtml(doc, { width: VIEWER_WIDTH, worksheet, measurer: canvasMeasurer });
        const blob = new Blob([html], { type: 'text/html' });
        if (await platform().exportFile(blob, { filename: exportFilename(doc, 'html', 'frise'), description: EXPORT.html, mime: 'text/html', extension: '.html' })) onDone(EXPORT.done);
      } else if (format === 'svg') {
        const svg = await exportSvg(doc, { width: IMAGE_WIDTH, worksheet, measurer: canvasMeasurer });
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        if (await platform().exportFile(blob, { filename: exportFilename(doc, 'svg', 'frise'), description: EXPORT.svg, mime: 'image/svg+xml', extension: '.svg' })) onDone(EXPORT.done);
      } else {
        const blob = await exportPng(doc, { width: IMAGE_WIDTH, ratio, worksheet, measurer: canvasMeasurer, ...(transparent ? { transparent: true } : {}) });
        if (await platform().exportFile(blob, { filename: exportFilename(doc, 'png', 'frise'), description: EXPORT.png, mime: 'image/png', extension: '.png' })) onDone(EXPORT.done);
      }
      onClose();
    } catch { setError(EXPORT.failed); }
    finally { setBusy(false); }
  };

  const scene = format !== 'svg' && format !== 'png' ? null : exportBounds(doc, { width: IMAGE_WIDTH, worksheet, measurer: canvasMeasurer });

  return <Modal title={EXPORT.title} className={styles.fitted} onClose={onClose}>
    <div className="exportForm">
      <fieldset className="exportFormats">
        <legend className="srOnly">{EXPORT.format}</legend>
        {FORMATS.map(({ value, label, icon }) =>
          <button key={value} type="button" aria-pressed={format === value} onClick={() => setFormat(value)}>
            <Icon name={icon} />{label}
          </button>)}
        <button type="button" className="filmLink" onClick={onFilm}><Icon name="film" /><span><b>{FILM.command}</b><small>{FILM.exportHint}</small></span><Icon name="chevronRight" /></button>
      </fieldset>

      {format === 'pdf' && <Choices label={EXPORT.content} value={content} onChange={setContent}
        options={[{ value: 'frise' as const, label: EXPORT.frise }, { value: 'exercise' as const, label: EXPORT.exercise }, { value: 'cards' as const, label: EXPORT.cards }]} />}
      {format === 'pdf' && cards && <>
        <Choices label={EXPORT.cardsPerSheet} value={String(perSheet)} onChange={(value) => setPerSheet(value === '10' ? 10 : 8)}
          options={['8', '10'].map((value) => ({ value, label: value }))} />
        <p className="note"><Icon name="cards" />{EXPORT.cardsHint}</p>
      </>}
      {format === 'pdf' && !cards && <>
        <Choices label={EXPORT.pageSize} value={size} onChange={setSize}
          options={[{ value: 'a4' as const, label: EXPORT.a4, text: EXPORT.a4 }, { value: 'a3' as const, label: EXPORT.a3, text: EXPORT.a3 }]} />
        <Choices label={EXPORT.orientation} value={orientation} onChange={setOrientation}
          options={[{ value: 'landscape' as const, label: EXPORT.landscape, text: EXPORT.landscape }, { value: 'portrait' as const, label: EXPORT.portrait, text: EXPORT.portrait }]} />
        {single ? <p className="note"><Icon name="figure" />{EXPORT.figureHint}</p> : <Check wide label={EXPORT.wall} value={wall} onChange={setWall} />}
        {wall && <>
          <label className="field"><span>{EXPORT.pages(pages)}</span>
            <input type="range" aria-label={EXPORT.pages(pages)} min={2} max={12} value={pages} onChange={(event) => setPages(Number(event.target.value))} />
          </label>
          <p className="note"><Icon name="wall" />{EXPORT.wallHint}</p>
        </>}
        {exercise && <p className="note"><Icon name="scissors" />{EXPORT.exerciseHint}</p>}
        {worksheet && !exercise && <>
          <Check wide label={EXPORT.answerKey} value={answerKey} onChange={setAnswerKey} />
          {answerKey && <p className="note"><Icon name="check" />{EXPORT.answerKeyHint}</p>}
        </>}
      </>}

      {format === 'png' && <>
        <Choices label={EXPORT.resolution} value={String(ratio)} onChange={(value) => setRatio(Number(value))}
          options={[1, 2, 3].map((value) => ({ value: String(value), label: `${value}×`, text: `${value}×` }))} />
        <Check wide label={EXPORT.transparent} value={transparent} onChange={setTransparent} />
      </>}

      {format === 'html' && <>
        <Check wide label={EXPORT.quiz} value={quiz} onChange={setQuiz} />
        <p className="note"><Icon name={quiz ? 'quiz' : 'web'} />{quiz ? EXPORT.quizHint : EXPORT.htmlHint}</p>
      </>}
      {format === 'text' && <p className="note"><Icon name="text" />{EXPORT.textHint}</p>}
      {format === 'csv' && <p className="note"><Icon name="table" />{worksheet ? EXPORT.csvComplete : EXPORT.csvHint}</p>}
      {/* PLAN.md M4 (ajout 3) : l'écart entre le dégradé de l'écran et les
          bandes du PDF doit être *annoncé*, pas découvert à l'impression. */}
      {format === 'pdf' && !cards && hasGradient && <p className="note"><Icon name="bar" />{EXPORT.gradientHint}</p>}
      {worksheet && !(format === 'html' && quiz) && format !== 'csv' && !(format === 'pdf' && cards) && <p className="note"><Icon name="mask" />{EXPORT.worksheetHint}</p>}
      <p className="summary" role="status">{blank ? EXPORT.empty : format === 'pdf'
        ? cards ? EXPORT.pages(cardPageCount(doc.items.length, perSheet)) : EXPORT.pages(sheet.pages.length * (answerKey && worksheet && !exercise ? 2 : 1) + (exercise ? 1 : 0))
        : scene === null ? '' : EXPORT.size(Math.round(scene.width * (format === 'png' ? ratio : 1)), Math.round(scene.height * (format === 'png' ? ratio : 1)))}</p>
      {toCheck > 0 && <p className="toReview"><Icon name="review" /><span>{REVIEW.before(toCheck)}</span><button type="button" className={styles.button} onClick={onReview}>{REVIEW.show}</button></p>}
      {error !== null && <p className="exportError" role="alert">{error}</p>}
    </div>
    <div className={styles.dialogActions}>
      {format === 'text' && <button className={styles.button} disabled={blank} onClick={() => {
        void platform().copyText(exportText(doc, { masked: worksheet })).then((copied) => { if (copied) { onCopied(EXPORT.copied); onClose(); } else setError(EXPORT.copyFailed); });
      }}>{EXPORT.copyText}</button>}
      <button className={styles.button} onClick={onClose}>{EXPORT.cancel}</button>
      <button className={styles.primary} disabled={busy || blank} onClick={() => { void run(); }}>{busy ? EXPORT.working : EXPORT.action}</button>
    </div>
  </Modal>;
}
