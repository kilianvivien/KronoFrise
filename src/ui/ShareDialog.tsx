/**
 * Partager par un lien — PLAN-v2.md §5.5. Tout se calcule ici : la frise tient
 * dans l'adresse, et le code QR n'est que cette adresse dessinée.
 */
import { useEffect, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { quizItems } from '../core/quiz';
import { platform } from '../platform';
import { qrMatrix, qrPath } from '../shared/qr';
import { editorStore } from '../store/editor';
import { encodeShare, imageCount, LONG_LINK_LENGTH, MAX_LINK_LENGTH, quizOnly, SHARE_ALL, shareDocument, type ShareOptions } from '../store/shareLink';
import { Check, Choices } from './fields';
import { Modal } from './Modal';
import { EDITOR, QUIZ, SHARE } from './strings';
import editorStyles from './Editor.module.css';
import styles from './Modal.module.css';

/** Au-delà (version 29 environ), les modules sont trop fins pour le fond de la classe. */
const MAX_QR_LENGTH = 1600;

export function ShareDialog({ worksheet, onClose, onCopied }: { worksheet: boolean; onClose: () => void; onCopied: (message: string) => void }): JSX.Element {
  const doc = useStore(editorStore, (state) => state.document);
  // Un quiz s'envoie d'abord seul : la frise complète en donnerait les réponses.
  const [options, setOptions] = useState<ShareOptions>({ ...SHARE_ALL, kind: worksheet ? 'worksheet' : 'frise', reveal: false });
  const set = (change: Partial<ShareOptions>): void => setOptions((current) => ({ ...current, ...change }));
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void encodeShare(doc, options).then((hash) => { if (!cancelled) setLink(platform().appUrl() + hash); });
    return () => { cancelled = true; };
  }, [doc, options]);
  const images = imageCount(doc);
  const described = shareDocument(doc, { ...options, descriptions: true }).items.filter((item) => (item.description ?? '').trim() !== '').length;
  const masks = doc.pedagogy.maskedItems;
  const maskedLabels = masks.filter((mask) => mask.hide !== 'date').length;
  const collapsed = doc.lanes.some((lane) => lane.collapsed === true && doc.items.some((item) => item.laneId === lane.id));
  const author = doc.meta.author?.trim() ?? '';
  const tooLong = link !== null && link.length > MAX_LINK_LENGTH;
  const copy = async (): Promise<void> => {
    if (link === null) return;
    if (await platform().copyText(link)) { onCopied(SHARE.copied); onClose(); } else setError(SHARE.copyFailed);
  };

  return <Modal title={SHARE.title} onClose={onClose}>
    <p className={styles.intro}>{SHARE.intro}</p>
    <Choices label={SHARE.what} value={options.kind} onChange={(kind) => set({ kind })} options={[
      { value: 'frise' as const, label: SHARE.kindFrise },
      { value: 'worksheet' as const, label: SHARE.kindWorksheet },
      { value: 'quiz' as const, label: SHARE.kindQuiz },
    ]} />
    {options.kind === 'worksheet' && <>
      {masks.length === 0 ? <p className={styles.note}>{SHARE.worksheetAll}</p> : maskedLabels > 0 && <p className={styles.note}>{SHARE.worksheetMasked(maskedLabels)}</p>}
      {masks.some((mask) => mask.hide !== 'label') && <p className={styles.note}>{SHARE.worksheetDates}</p>}
    </>}
    {options.kind === 'quiz' && <p className={styles.note}>{quizItems(doc).length === 0 ? QUIZ.empty : SHARE.quizAnswers}</p>}
    <div className={styles.shareOptions}>
      {options.kind === 'quiz' && <Check wide label={SHARE.reveal} value={options.reveal} onChange={(reveal) => set({ reveal })} />}
      {described > 0 && <Check wide label={SHARE.descriptions(described)} value={options.descriptions} onChange={(descriptions) => set({ descriptions })} />}
      {author !== '' && <Check wide label={SHARE.author(author)} value={options.author} onChange={(value) => set({ author: value })} />}
      {!quizOnly(options) && <Check wide label={SHARE.allowCopy} value={options.copy} onChange={(copy) => set({ copy })} />}
    </div>
    <section className={styles.before} aria-label={SHARE.before}>
      <h3>{SHARE.before}</h3>
      <ul>
        <li><b>{SHARE.foreverTitle}</b> {SHARE.forever}</li>
        <li><b>{SHARE.readersTitle}</b> {SHARE.readers}</li>
        <li><b>{SHARE.privateTitle}</b> {SHARE.private}</li>
      </ul>
    </section>
    {tooLong ? <p className={styles.error} role="alert">{SHARE.tooLong}</p> : <>
      <div className={styles.linkRow}>
        <input readOnly aria-label={SHARE.link} value={link ?? SHARE.working} onFocus={(event) => event.target.select()} />
        <button className={editorStyles.primary} autoFocus disabled={link === null} onClick={() => { void copy(); }}>{SHARE.copy}</button>
      </div>
      {error !== null && <p className={styles.error} role="alert">{error}</p>}
      {images > 0 && <p className={styles.note}>{SHARE.images(images)}</p>}
      {link !== null && link.length > LONG_LINK_LENGTH && <p className={styles.note}>{SHARE.long}</p>}
      {collapsed && <p className={styles.note}>{SHARE.collapsed}</p>}
      {link !== null && <QrCode link={link} />}
    </>}
    <div className={editorStyles.dialogActions}><button className={editorStyles.button} onClick={onClose}>{EDITOR.close}</button></div>
  </Modal>;
}

function QrCode({ link }: { link: string }): JSX.Element {
  const matrix = link.length > MAX_QR_LENGTH ? null : qrMatrix(link);
  if (matrix === null) return <p className={styles.note}>{SHARE.qrTooLong}</p>;
  const { path, size } = qrPath(matrix);
  // Noir sur blanc quel que soit le thème : c'est une image à lire par un
  // appareil photo, pas un élément d'interface (DESIGN.md §15).
  return <div className={styles.qr}>
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={SHARE.qr} shapeRendering="crispEdges"><rect width={size} height={size} fill="white" /><path d={path} fill="black" /></svg>
    <p className={styles.note}>{SHARE.qrHint}</p>
  </div>;
}
