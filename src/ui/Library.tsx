/**
 * Navigateur de frises — DESIGN.md §10.
 *
 * Toutes les frises enregistrées sur cet appareil, avec leur vignette : on les
 * ouvre, on les duplique, on les supprime, on en crée une. La vignette vient du
 * même rendu que l'écran (`useThumbnail`), donc la tuile montre la vraie frise.
 */
import { useCallback, useEffect, useRef, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { createDocument } from '../core/document';
import { instantiateTemplate, SCHOOL_LEVELS, templatesForLevel, type SchoolLevel, type Template } from '../core/templates';
import { editorStore } from '../store/editor';
import { readAnyFile } from '../store/fileIO';
import {
  deleteDocument, duplicateDocument, listDocuments, readDocument, readThumbnail,
  type LibraryEntry,
} from '../store/library';
import { relativeTime } from './relativeTime';
import { COMMAND_LABELS, CONFIRM, EDITOR, LIBRARY, START } from './strings';
import { Icon } from './icons';
import { thumbnailSvg } from './useThumbnail';
import styles from './Library.module.css';

/** Plus large qu'une tuile : un modèle se juge à sa forme d'ensemble, pas à ses premières étiquettes. */
const TEMPLATE_PREVIEW_WIDTH = 900;

export function Library({ onClose, onOpen, onImported, onCreated, onMerge }: {
  onClose: () => void;
  /** remplace le document courant, après avoir mis le travail en cours à l'abri */
  onOpen: (open: () => Promise<void>) => void;
  onImported: (message: string) => void;
  /** réunir plusieurs frises dans celle qui est ouverte */
  onMerge: () => void;
  /** une frise vide vient de naître : l'éditeur propose sa mise en route */
  onCreated: () => void;
}): JSX.Element {
  const state = useStore(editorStore);
  const [entries, setEntries] = useState<LibraryEntry[] | null>(null);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<LibraryEntry | null>(null);
  const [dropping, setDropping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState<SchoolLevel | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const upload = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const overlay = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = overlay.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal?.showModal();
    return () => { modal?.close(); previous?.focus(); };
  }, []);
  const urls = useRef<string[]>([]);

  // L'état ne change qu'au retour de la lecture, jamais pendant l'effet qui la
  // lance : `refresh` ne fait que chaîner la promesse.
  const refresh = useCallback(() => listDocuments().then(async (list) => {
    setEntries(list);
    for (const entry of list) {
      const blob = await readThumbnail(entry.id);
      if (blob) {
        const url = URL.createObjectURL(blob);
        urls.current.push(url);
        setThumbnails((current) => ({ ...current, [entry.id]: url }));
      }
    }
  }).catch(() => { setEntries([]); setError(LIBRARY.storageUnavailable); }), []);

  useEffect(() => { void refresh(); return () => { for (const url of urls.current) URL.revokeObjectURL(url); urls.current = []; }; }, [refresh]);
  // Les modèles n'ont pas de vignette enregistrée : on les dessine à l'ouverture,
  // par le même rendu que les autres tuiles.
  useEffect(() => {
    let cancelled = false;
    const made: string[] = [];
    void (async () => {
      for (const template of templatesForLevel(null)) {
        const { svg } = await thumbnailSvg(template.document, TEMPLATE_PREVIEW_WIDTH);
        if (cancelled) return;
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        made.push(url);
        setPreviews((current) => ({ ...current, [template.id]: url }));
      }
    })().catch(() => {});
    return () => { cancelled = true; for (const url of made) URL.revokeObjectURL(url); };
  }, []);
  useEffect(() => { if (deleting) dialog.current?.showModal(); else dialog.current?.close(); }, [deleting]);

  const open = (entry: LibraryEntry): void => {
    if (entry.id === state.document.id) { onClose(); return; }
    onOpen(async () => {
      try {
        const snapshot = await readDocument(entry.id);
        editorStore.getState().replace(snapshot.document, snapshot.history);
        onClose();
      } catch { setError(LIBRARY.unreadable); }
    });
  };
  const create = (): void => onOpen(() => {
    editorStore.getState().replace(createDocument());
    onClose(); onCreated();
    return Promise.resolve();
  });
  const duplicate = (entry: LibraryEntry): void => {
    onOpen(async () => {
      try {
        const snapshot = await readDocument(entry.id);
        editorStore.getState().replace(duplicateDocument(snapshot.document, LIBRARY.copySuffix(snapshot.document.meta.title)));
        onClose();
      } catch { setError(LIBRARY.unreadable); }
    });
  };
  const openTemplate = (template: Template): void => onOpen(() => {
    editorStore.getState().replace(instantiateTemplate(template));
    onClose();
    return Promise.resolve();
  });
  const importFile = (file: File): void => {
    onOpen(async () => {
      try {
        const { document, skipped } = await readAnyFile(file);
        editorStore.getState().replace(document);
        onImported(EDITOR.imported(document.items.length, skipped.length));
        onClose();
      } catch (cause) { setError(cause instanceof Error ? cause.message : LIBRARY.unreadable); }
    });
  };

  return <dialog ref={overlay} className={styles.overlay} aria-labelledby="library-title"
    onCancel={(event) => { event.preventDefault(); if (!deleting) onClose(); }}
    onKeyDown={(event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation();
      if (deleting) setDeleting(null); else onClose();
    }}
    onClick={(event) => {
      if (event.target !== event.currentTarget || deleting) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}
    data-dropping={dropping}
    onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); setDropping(true); } }}
    onDragLeave={() => setDropping(false)}
    onDrop={(event) => {
      event.preventDefault(); setDropping(false);
      const file = event.dataTransfer.files[0];
      if (file) importFile(file);
    }}>
    <header className={styles.header}>
      <div>
        <h1 id="library-title">{LIBRARY.title}</h1>
        <p className={styles.subtitle}>{LIBRARY.subtitle}</p>
      </div>
      <span className={styles.spacer} />
      <button className={styles.secondary} onClick={onMerge}><Icon name="merge" />{COMMAND_LABELS.merge}</button>
      <button className={styles.secondary} onClick={() => upload.current?.click()}><Icon name="open" />{LIBRARY.importFile}</button>
      <button className={styles.close} aria-label={LIBRARY.close} onClick={onClose}><Icon name="close" /></button>
    </header>
    <div className={styles.content}>
    <input hidden type="file" ref={upload} accept=".krono,application/json" onChange={(event) => {
      const file = event.target.files?.[0]; event.target.value = '';
      if (file) importFile(file);
    }} />
    {error !== null && <p className={styles.error} role="alert">{error}</p>}
    <div className={styles.grid}>
      <button className={styles.newTile} onClick={create}>
        <Icon name="plus" />
        {START.newDocument}
      </button>
      {entries === null ? <p className={styles.hint}>{LIBRARY.loading}</p> : entries.map((entry) => <article key={entry.id} className={styles.tile}>
        <button className={styles.preview} aria-label={`${LIBRARY.openDocument} : ${entry.title}`} onClick={() => open(entry)}>
          {thumbnails[entry.id] !== undefined
            ? <img src={thumbnails[entry.id]} alt="" />
            : <span className={styles.noThumbnail}>{LIBRARY.noThumbnail}</span>}
          {entry.id === state.document.id && <span className={styles.badge}>{LIBRARY.current}</span>}
        </button>
        <div className={styles.meta}>
          <h2>{entry.title}</h2>
          <p>{LIBRARY.modified(relativeTime(entry.modifiedAt))} · {LIBRARY.counted(entry.items, entry.lanes)}</p>
        </div>
        <div className={styles.actions}>
          <button onClick={() => duplicate(entry)}><Icon name="duplicate" />{LIBRARY.duplicate}</button>
          <button className={styles.dangerText} disabled={entry.id === state.document.id} onClick={() => setDeleting(entry)}><Icon name="trash" />{LIBRARY.delete}</button>
        </div>
      </article>)}
    </div>
    {entries !== null && entries.length === 0 && <p className={styles.hint}>{START.empty}</p>}

    <section className={styles.templates} aria-labelledby="library-templates">
      <h2 id="library-templates">{LIBRARY.templates}</h2>
      <p>{LIBRARY.templatesHint}</p>
      <div className={styles.levels} role="group" aria-label={LIBRARY.levelFilter}>
        <button aria-pressed={level === null} onClick={() => setLevel(null)}>{LIBRARY.allLevels}</button>
        {SCHOOL_LEVELS.map((entry) => <button key={entry} aria-pressed={level === entry} onClick={() => setLevel(entry)}>{LIBRARY.levels[entry]}</button>)}
      </div>
      <div className={styles.grid}>
        {templatesForLevel(level).map((template) => <article key={template.id} className={styles.tile}>
          <button className={styles.preview} aria-label={`${LIBRARY.useTemplate} : ${template.document.meta.title}`} onClick={() => openTemplate(template)}>
            {previews[template.id] !== undefined
              ? <img src={previews[template.id]} alt="" />
              : <span className={styles.noThumbnail}>{LIBRARY.noThumbnail}</span>}
          </button>
          <div className={styles.meta}>
            <h2 title={template.document.meta.title}>{template.document.meta.title}</h2>
            <p>{template.levels.map((entry) => LIBRARY.levels[entry]).join(', ')} · {LIBRARY.counted(template.document.items.length, template.document.lanes.length)}</p>
          </div>
        </article>)}
      </div>
    </section>

    <p className={styles.dropHint}><Icon name="open" /> {LIBRARY.drop}</p>
    </div>
    <dialog ref={dialog} className={styles.dialog} onCancel={(event) => { event.stopPropagation(); setDeleting(null); }} aria-labelledby="library-delete">
      <h2 id="library-delete">{deleting ? LIBRARY.confirmDelete(deleting.title) : ''}</h2>
      <p>{LIBRARY.confirmHint}</p>
      <div className={styles.dialogActions}>
        <button autoFocus onClick={() => setDeleting(null)}>{CONFIRM.cancel}</button>
        <button className={styles.danger} onClick={() => {
          const target = deleting;
          setDeleting(null);
          if (target) void deleteDocument(target.id).then(refresh).catch(() => setError(LIBRARY.storageUnavailable));
        }}>{CONFIRM.delete}</button>
      </div>
    </dialog>
  </dialog>;
}
