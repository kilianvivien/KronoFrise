/**
 * Mises à jour de l'application de bureau — DESIGN.md §31 : une invite discrète
 * quand une version est trouvée, et une boîte pour chercher soi-même.
 */
import { useEffect, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { checkForUpdates, downloadUpdate, installUpdate, setAutomaticUpdates, updateStore, type UpdateState } from '../store/updates';
import { Check } from './fields';
import { Modal } from './Modal';
import { EDITOR, UPDATES } from './strings';
import editorStyles from './Editor.module.css';
import modalStyles from './Modal.module.css';
import styles from './PwaPrompts.module.css';

type Save = () => Promise<boolean>;

function statusText({ status, version }: UpdateState): string {
  switch (status) {
    case 'idle': return UPDATES.idle;
    case 'checking': return UPDATES.checking;
    case 'current': return UPDATES.current;
    case 'available': return UPDATES.available(version ?? '');
    case 'downloading': return UPDATES.downloading;
    case 'ready': return UPDATES.ready(version ?? '');
    case 'installing': return UPDATES.installing;
  }
}

/** Le seul pas possible à cet instant. */
function NextStep({ state, save, className }: { state: UpdateState; save: Save; className: string | undefined }): JSX.Element | null {
  switch (state.status) {
    case 'available': case 'downloading':
      return <button className={className} disabled={state.status === 'downloading'} onClick={() => { void downloadUpdate(); }}>{UPDATES.download}</button>;
    case 'ready': case 'installing':
      return <button className={className} disabled={state.status === 'installing'} onClick={() => { void installUpdate(save); }}>{UPDATES.restart}</button>;
    default: return null;
  }
}

/** L'invite. Elle ne s'ouvre que sur une version trouvée, et jamais par-dessus un cours. */
export function UpdateBanner({ hidden, save }: { hidden: boolean; save: Save }): JSX.Element | null {
  const state = useStore(updateStore);
  if (hidden || state.dismissed || state.version === null) return null;
  // Une touche nue (⌫, E) n'atteint pas la frise depuis l'invite ; ⌘S et ⌘K, si : on travaille pendant le téléchargement.
  return <section className={styles.card} aria-label={UPDATES.title} onKeyDown={(event) => { if (!event.metaKey && !event.ctrlKey) event.stopPropagation(); }}>
    <div role="status"><h2>{UPDATES.title}</h2><p>{statusText(state)}</p></div>
    {state.error !== null && <p className={styles.error} role="alert">{state.error}</p>}
    <div className={styles.actions}>
      {state.status !== 'installing' && <button onClick={() => updateStore.setState({ dismissed: true, error: null })}>{state.status === 'downloading' ? UPDATES.hide : UPDATES.later}</button>}
      <NextStep state={state} save={save} className={styles.primary} />
    </div>
  </section>;
}

export function UpdateDialog({ save, onClose }: { save: Save; onClose: () => void }): JSX.Element {
  const state = useStore(updateStore);
  // Ouvrir cette boîte, c'est demander.
  const [asked] = useState(() => checkForUpdates);
  useEffect(() => { void asked(); }, [asked]);
  return <Modal title={UPDATES.dialogTitle} onClose={onClose}>
    <p className={modalStyles.intro} role="status">{statusText(state)}</p>
    {state.error !== null && <p className={modalStyles.error} role="alert">{state.error}</p>}
    <Check wide label={UPDATES.automatic} value={state.automatic} onChange={setAutomaticUpdates} />
    <p className={modalStyles.note}>{UPDATES.privacy}</p>
    <div className={editorStyles.dialogActions}>
      <button className={editorStyles.button} onClick={onClose}>{EDITOR.close}</button>
      <NextStep state={state} save={save} className={editorStyles.primary} />
    </div>
  </Modal>;
}
