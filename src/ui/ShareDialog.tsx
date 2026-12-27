/**
 * Partager par un lien — PLAN-v2.md §5.5. Tout se calcule ici : la frise tient
 * dans l'adresse, et le code QR n'est que cette adresse dessinée.
 */
import { useEffect, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { platform } from '../platform';
import { qrMatrix, qrPath } from '../shared/qr';
import { editorStore } from '../store/editor';
import { encodeShare, imageCount, LONG_LINK_LENGTH, MAX_LINK_LENGTH, type ShareStart } from '../store/shareLink';
import { Choices } from './fields';
import { Modal } from './Modal';
import { EDITOR, SHARE } from './strings';
import editorStyles from './Editor.module.css';
import styles from './Modal.module.css';

/** Au-delà (version 29 environ), les modules sont trop fins pour le fond de la classe. */
const MAX_QR_LENGTH = 1600;

export function ShareDialog({ onClose, onCopied }: { onClose: () => void; onCopied: (message: string) => void }): JSX.Element {
  const doc = useStore(editorStore, (state) => state.document);
  const [start, setStart] = useState<ShareStart>('view');
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void encodeShare(doc, start).then((hash) => { if (!cancelled) setLink(platform().appUrl() + hash); });
    return () => { cancelled = true; };
  }, [doc, start]);
  const images = imageCount(doc);
  const tooLong = link !== null && link.length > MAX_LINK_LENGTH;
  const copy = async (): Promise<void> => {
    if (link === null) return;
    if (await platform().copyText(link)) { onCopied(SHARE.copied); onClose(); } else setError(SHARE.copyFailed);
  };

  return <Modal title={SHARE.title} onClose={onClose}>
    <p className={styles.intro}>{SHARE.intro}</p>
    <Choices label={SHARE.startAs} value={start} onChange={setStart} options={[
      { value: 'view' as const, label: SHARE.startView, text: SHARE.startView },
      { value: 'quiz' as const, label: SHARE.startQuiz, text: SHARE.startQuiz },
    ]} />
    {tooLong ? <p className={styles.error} role="alert">{SHARE.tooLong}</p> : <>
      <div className={styles.linkRow}>
        <input readOnly aria-label={SHARE.link} value={link ?? SHARE.working} onFocus={(event) => event.target.select()} />
        <button className={editorStyles.primary} autoFocus disabled={link === null} onClick={() => { void copy(); }}>{SHARE.copy}</button>
      </div>
      {error !== null && <p className={styles.error} role="alert">{error}</p>}
      {images > 0 && <p className={styles.note}>{SHARE.images(images)}</p>}
      {link !== null && link.length > LONG_LINK_LENGTH && <p className={styles.note}>{SHARE.long}</p>}
      <p className={styles.note}>{SHARE.snapshot}</p>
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
