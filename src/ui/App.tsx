/**
 * Le choix de la page : l'éditeur, ou une frise reçue par un lien.
 *
 * Une frise partagée se lit dans le fragment de l'adresse. Tant qu'il est là,
 * aucune mesure d'audience n'est chargée : l'adresse contient la frise, et le
 * partage promet qu'elle n'est envoyée nulle part (PLAN-v2.md §5.5).
 */
import { useEffect, useState, type JSX } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { editorStore } from '../store/editor';
import { decodeShare, isShareHash, type ShareAccess } from '../store/shareLink';
import { Editor } from './Editor';
import { SharedView } from './SharedView';
import { SHARE } from './strings';
import editorStyles from './Editor.module.css';
import styles from './SharedView.module.css';

type Page = { name: 'editor' } | { name: 'loading' } | { name: 'shared'; access: ShareAccess } | { name: 'broken'; message: string };

export function App(): JSX.Element {
  const [page, setPage] = useState<Page>(() => isShareHash(window.location.hash) ? { name: 'loading' } : { name: 'editor' });

  useEffect(() => {
    let cancelled = false;
    if (isShareHash(window.location.hash)) {
      decodeShare(window.location.hash).then(({ document, ...access }) => {
        if (cancelled) return;
        editorStore.getState().replace(document);
        setPage({ name: 'shared', access });
      }).catch((cause: unknown) => { if (!cancelled) setPage({ name: 'broken', message: cause instanceof Error ? cause.message : SHARE.broken }); });
    }
    // Un lien collé dans un onglet déjà ouvert ne change que le fragment. On
    // recharge : l'éditeur met alors le travail en cours à l'abri, comme à
    // toute fermeture, avant que la frise reçue prenne la place.
    const changed = (): void => { if (isShareHash(window.location.hash)) window.location.reload(); };
    window.addEventListener('hashchange', changed);
    return () => { cancelled = true; window.removeEventListener('hashchange', changed); };
  }, []);

  /** Quitte l'adresse partagée : la recharger ne doit pas ramener la frise reçue. */
  const openEditor = (): void => {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    editorStore.getState().select([]);
    setPage({ name: 'editor' });
  };

  switch (page.name) {
    case 'editor': return <><Editor />{__DESKTOP__ === false && <Analytics />}</>;
    case 'shared': return <SharedView access={page.access} onEdit={openEditor} />;
    case 'loading': return <main className={styles.notice}><p role="status">{SHARE.loading}</p></main>;
    case 'broken': return <main className={styles.notice}>
      <h1>{SHARE.brokenTitle}</h1><p role="alert">{page.message}</p>
      <button className={editorStyles.primary} onClick={openEditor}>{SHARE.openApp}</button>
    </main>;
  }
}
