/**
 * Insérer depuis Wikidata — PLAN-v2.md §5.1.
 *
 * La boîte reste ouverte après une insertion : une leçon demande plusieurs
 * acteurs. Rien ne part sur le réseau avant la première recherche.
 */
import { useEffect, useRef, useState, type JSX } from 'react';
import { axisCovering } from '../core/axis';
import { addItems } from '../core/commands';
import type { ItemImage } from '../core/types';
import {
  downloadPortrait, entityItem, readEntity, readPortrait, searchEntities, spanText,
  type Candidate, type Entity, type Portrait, type Span,
} from '../services/wikidata';
import { editorStore } from '../store/editor';
import { Check, commit } from './fields';
import { Icon } from './icons';
import { importImage } from './images';
import { Modal } from './Modal';
import { EDITOR, WIKIDATA } from './strings';
import editorStyles from './Editor.module.css';
import styles from './Modal.module.css';

const DEBOUNCE_MS = 300;

function message(cause: unknown): string { return cause instanceof Error ? cause.message : WIKIDATA.unavailable; }

export function WikidataDialog({ onClose }: { onClose: () => void }): JSX.Element {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Candidate[] | null>(null);
  const [chosen, setChosen] = useState<Candidate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setBusy(true); setError(null);
      searchEntities(text, { signal: controller.signal })
        .then((found) => { if (!controller.signal.aborted) setResults(found); })
        .catch((cause: unknown) => { if (!controller.signal.aborted) { setResults(null); setError(message(cause)); } })
        .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  return <Modal title={WIKIDATA.title} onClose={onClose}>
    <p className={styles.note}>{WIKIDATA.privacy}</p>
    <div className={`${styles.searchRow} ${styles.field}`}>
      <Icon name="search" />
      <input type="search" autoFocus aria-label={WIKIDATA.search} placeholder={WIKIDATA.search} value={query}
        onChange={(event) => { setQuery(event.target.value); setChosen(null); if (event.target.value.trim().length < 2) { setResults(null); setBusy(false); } }} />
    </div>
    <div className={styles.results}>
      {chosen !== null ? <EntityCard key={chosen.id} candidate={chosen} onBack={() => setChosen(null)} /> : <>
        {error !== null && <p className={styles.error} role="alert">{error}</p>}
        <p className={styles.note} role="status">{busy ? WIKIDATA.searching : results?.length === 0 ? WIKIDATA.none : ''}</p>
        {results !== null && results.length > 0 && <div role="group" aria-label={WIKIDATA.results}>
          {results.map((result) => <button key={result.id} type="button" className={styles.result} onClick={() => setChosen(result)}>
            <b>{result.label}</b><small>{result.description}</small>
          </button>)}
        </div>}
      </>}
    </div>
    <div className={editorStyles.dialogActions}><button className={editorStyles.button} onClick={onClose}>{EDITOR.close}</button></div>
  </Modal>;
}

function EntityCard({ candidate, onBack }: { candidate: Candidate; onBack: () => void }): JSX.Element {
  const [entity, setEntity] = useState<Entity | null>(null);
  const [portrait, setPortrait] = useState<Portrait | null>(null);
  const [withPortrait, setWithPortrait] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inserting, setInserting] = useState(false);
  const image = useRef<Promise<ItemImage> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    readEntity(candidate, { signal }).then(async (found) => {
      if (signal.aborted) return;
      setEntity(found);
      // L'image est un plus : son absence n'empêche jamais d'insérer.
      const picture = found.imageFile === undefined ? null : await readPortrait(found.imageFile, { signal }).catch(() => null);
      if (!signal.aborted) setPortrait(picture);
    }).catch((cause: unknown) => { if (!signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [candidate]);

  const insert = async (span: Span): Promise<void> => {
    if (entity === null) return;
    setInserting(true); setError(null); setStatus(null);
    const documentId = editorStore.getState().document.id;
    let picture: ItemImage | undefined, missing = false;
    if (portrait !== null && withPortrait) {
      image.current ??= downloadPortrait(portrait).then(importImage);
      try { picture = await image.current; } catch { missing = true; image.current = null; }
    }
    setInserting(false);
    // Le téléchargement a pris du temps : on repart de l'état présent.
    const { document: doc, selection } = editorStore.getState();
    if (doc.id !== documentId) return;
    const selected = doc.items.find((item) => item.id === selection[0]);
    const item = entityItem(entity, span, {
      laneId: selected?.laneId ?? doc.lanes[0]!.id, color: doc.items.at(-1)?.color ?? 'brique',
      ...(picture && portrait ? { image: picture, credit: portrait.credit } : {}),
    });
    try {
      const axis = axisCovering(doc.axis, [item]), add = addItems(doc, [item]);
      commit(axis === null ? add : { name: 'batch', label: 'insertWikidata', commands: [add, { name: 'setAxis', axis }] });
      editorStore.getState().select([item.id]);
      setStatus(missing ? WIKIDATA.portraitMissing : WIKIDATA.inserted(entity.label));
    } catch (cause) { setError(message(cause)); }
  };

  return <>
    <button type="button" className={editorStyles.button} onClick={onBack}>{WIKIDATA.back}</button>
    {error !== null && <p className={styles.error} role="alert">{error}</p>}
    {entity === null ? error === null && <p className={styles.note} role="status">{WIKIDATA.reading}</p> : <>
      <div className={styles.entity}>
        {portrait !== null && <img src={portrait.url} alt="" referrerPolicy="no-referrer" />}
        <div><h3>{entity.label}</h3><p>{entity.description}</p></div>
      </div>
      {entity.spans.length === 0 && <p>{WIKIDATA.noDates}</p>}
      {entity.spans.map((span) => <div key={`${span.kind}-${span.start.year}`} className={styles.span}>
        <span>{span.kind}<small>{spanText(span)}</small></span>
        <button type="button" className={editorStyles.button} disabled={inserting} aria-label={`${WIKIDATA.insert} : ${span.kind}, ${spanText(span)}`} onClick={() => { void insert(span); }}>{WIKIDATA.insert}</button>
      </div>)}
      <div className={styles.entityFoot}>
        {portrait !== null && <><Check wide label={WIKIDATA.portrait} value={withPortrait} onChange={setWithPortrait} /><p className={styles.note}>{portrait.credit}</p></>}
        <p className={styles.note}>{WIKIDATA.source(entity.id)} {WIKIDATA.verify}</p>
        <p role="status">{status}</p>
      </div>
    </>}
  </>;
}
