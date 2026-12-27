/**
 * Le centre d'aide — DESIGN.md §24 : des guides illustrés, chacun avec un
 * bouton qui fait la chose, et la feuille des raccourcis, tirée du registre
 * des commandes pour ne jamais mentir.
 */
import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { adviceStore, setAdviceOff } from '../store/advice';
import { COMMAND_IDS, isEnabled, shortcutLabel, spec, type CommandGroup, type CommandHandlers } from './commands';
import { Check } from './fields';
import { GuideArt } from './GuideArt';
import { GUIDE_LIST, searchGuides, type GuideId, type Spot } from './guides';
import { Icon } from './icons';
import { Modal } from './Modal';
import { GUIDES, TUTORIAL, typeset } from './strings';
import editor from './Editor.module.css';
import modal from './Modal.module.css';
import styles from './Guide.module.css';

type Page = GuideId | 'shortcuts';
const TOPICS = ['build', 'dress', 'teach', 'share', 'fast'] as const;
const GROUPS: readonly CommandGroup[] = ['tools', 'selection', 'edit', 'view', 'file'];

export function GuideDialog({ start, handlers, onSpot, onClose }: { start: Page | null; handlers: CommandHandlers; onSpot: (spot: Spot) => void; onClose: () => void }): JSX.Element {
  const [page, setPage] = useState<Page>(start ?? 'place');
  /** téléphone : la liste, ou l'article */
  const [reading, setReading] = useState(start !== null);
  const [query, setQuery] = useState('');
  const adviceOff = useStore(adviceStore, (value) => value.off);
  const found = useMemo(() => searchGuides(query), [query]), searching = query.trim() !== '';
  const search = useRef<HTMLInputElement>(null), article = useRef<HTMLElement>(null);
  useEffect(() => { search.current?.focus(); }, []);
  const go = (next: Page): void => { setPage(next); setReading(true); article.current?.scrollTo({ top: 0 }); };
  const guide = GUIDE_LIST.find(({ id }) => id === page);
  const index = guide ? GUIDE_LIST.indexOf(guide) : -1, next = index < 0 ? undefined : GUIDE_LIST[index + 1];
  const act = (run: () => void): void => { onClose(); run(); };
  const entry = (id: Page, label: string): JSX.Element => <button key={id} type="button" {...(page === id ? { 'aria-current': 'page' as const } : {})} onClick={() => go(id)}><span>{label}</span><Icon name="chevronRight" /></button>;

  return <Modal title={GUIDES.title} hideTitle className={styles.dialog} onClose={onClose}>
    <div className={styles.layout} data-reading={reading}>
      <div className={styles.side}>
        <h2>{GUIDES.title}</h2>
        <label className={`${modal.searchRow} ${modal.field} ${styles.search}`}><Icon name="search" /><input ref={search} type="search" value={query} aria-label={GUIDES.search} placeholder={GUIDES.search}
          onChange={(event) => { setQuery(event.target.value); const [first] = searchGuides(event.target.value); if (event.target.value.trim() !== '' && first) setPage(first.id); }}
          onKeyDown={(event) => { if (event.key === 'Enter' && found[0]) go(found[0].id); }} /></label>
        <nav className={styles.nav} aria-label={GUIDES.contents}>
          {searching ? found.length === 0 ? <p role="status">{GUIDES.none}</p> : found.map(({ id }) => entry(id, GUIDES.articles[id].title))
            : <>{TOPICS.map((topic) => <section key={topic}><h3>{GUIDES.topics[topic]}</h3>
              {GUIDE_LIST.filter((item) => item.topic === topic).map(({ id }) => entry(id, GUIDES.articles[id].title))}
              {topic === 'fast' && entry('shortcuts', GUIDES.shortcuts)}</section>)}</>}
        </nav>
        <div className={styles.more}>
          <button type="button" onClick={() => act(handlers['help.tutorial'].run)}><Icon name="replay" />{TUTORIAL.restart}</button>
          <Check wide label={GUIDES.advice} value={!adviceOff} onChange={(on) => setAdviceOff(!on)} />
        </div>
      </div>
      <article ref={article} className={styles.article} aria-live="polite">
        <div className={styles.bar}>
          <button type="button" className={`${editor.icon} ${styles.back}`} aria-label={GUIDES.contents} onClick={() => setReading(false)}><Icon name="back" /></button>
          <button type="button" className={editor.icon} aria-label={GUIDES.close} title={GUIDES.close} onClick={onClose}><Icon name="close" /></button>
        </div>
        {guide === undefined ? <Shortcuts /> : <div key={guide.id} className={styles.content}>
          <div className={styles.art}><GuideArt art={guide.art} /></div>
          <h2>{GUIDES.articles[guide.id].title}</h2>
          <ol>{GUIDES.articles[guide.id].steps.map((step) => <li key={step}>{typeset(step)}</li>)}</ol>
          <p className={styles.tip}><Icon name="tip" /><span>{typeset(GUIDES.articles[guide.id].tip)}</span></p>
          <div className={styles.actions}>
            {guide.command !== undefined && <button type="button" className={editor.primary} disabled={!isEnabled(handlers, guide.command)} onClick={() => act(handlers[guide.command!].run)}>{spec(guide.command).label.replace('…', '')}</button>}
            {guide.spot !== undefined && <button type="button" className={editor.primary} onClick={() => act(() => onSpot(guide.spot!))}>{GUIDES.show}</button>}
            {next && <button type="button" className={editor.button} onClick={() => go(next.id)}>{GUIDES.next(GUIDES.articles[next.id].title)}</button>}
          </div>
        </div>}
      </article>
    </div>
  </Modal>;
}

function Shortcuts(): JSX.Element {
  return <div className={styles.content}>
    <h2>{GUIDES.shortcuts}</h2>
    <div className={styles.keys}>
      <section><h3>{GUIDES.gestures}</h3><dl>{GUIDES.gestureList.map(([keys, what]) => <div key={keys}><dt>{keys}</dt><dd>{what}</dd></div>)}</dl></section>
      {GROUPS.map((group) => <section key={group}><h3>{GUIDES.groups[group]}</h3><dl>
        {COMMAND_IDS.filter((id) => spec(id).group === group && shortcutLabel(id) !== undefined).map((id) => <div key={id}><dt><kbd>{shortcutLabel(id)}</kbd></dt><dd>{spec(id).label.replace('…', '')}</dd></div>)}
      </dl></section>)}
    </div>
  </div>;
}
