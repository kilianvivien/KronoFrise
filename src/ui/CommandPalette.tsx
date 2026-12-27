/**
 * Palette de commandes (⌘K) et recherche d'un élément (⌘F) — PLAN-v2.md §5.8.
 *
 * Elle ne connaît aucune commande : elle lit le registre (`ui/commands.ts`) et
 * les gestionnaires de l'éditeur, comme la barre d'outils. Une commande
 * indisponible n'y paraît pas.
 */
import { useEffect, useId, useRef, useState, type JSX } from 'react';
import { findItems, itemDatesText, matchScore } from '../core/search';
import type { Item, KronoDocument } from '../core/types';
import { COMMAND_IDS, isEnabled, shortcutLabel, spec, type CommandHandlers, type CommandId } from './commands';
import { Icon } from './icons';
import { Modal } from './Modal';
import { resolveBase } from './palette';
import { PALETTE_UI } from './strings';
import styles from './Modal.module.css';

/** Au-delà, on affine la recherche plutôt que de faire défiler. */
const MAX_ITEMS = 50;
/** Sans objet dans une liste : la palette elle-même, et ce que fait déjà Échap. */
const HIDDEN: readonly CommandId[] = ['view.palette', 'edit.deselect'];

type Option = { key: string; run: () => void } & ({ command: CommandId } | { item: Item });

export function CommandPalette({ find, doc, handlers, hasSelection, onItem, onClose }: {
  /** ⌘F : les éléments seulement */
  find: boolean; doc: KronoDocument; handlers: CommandHandlers; hasSelection: boolean;
  onItem: (item: Item) => void; onClose: () => void;
}): JSX.Element {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();

  const commands: Option[] = find ? [] : COMMAND_IDS
    .filter((command) => !HIDDEN.includes(command) && isEnabled(handlers, command) && (spec(command).group !== 'selection' || hasSelection))
    .map((command) => ({ command, score: matchScore(query, spec(command).label) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ command }) => ({ key: command, command, run: () => { onClose(); handlers[command].run(); } }));
  // Sans requête, ⌘K montre les commandes : la frise entière noierait la liste.
  const items: Option[] = !find && query.trim() === '' ? [] : findItems(doc, query).slice(0, MAX_ITEMS)
    .map((item) => ({ key: item.id, item, run: () => { onClose(); onItem(item); } }));
  const options = [...commands, ...items];
  const current = Math.min(active, options.length - 1);
  const optionId = (index: number): string => `${id}-${index}`;

  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [current, query]);

  const row = (option: Option, index: number): JSX.Element =>
    // Le clavier passe par le champ (aria-activedescendant) : la ligne n'a pas de focus.
    <div key={option.key} id={optionId(index)} role="option" aria-selected={index === current} className={styles.option}
      onPointerMove={() => { if (index !== current) setActive(index); }}
      onPointerDown={(event) => event.preventDefault()} onClick={option.run}>
      {'command' in option ? <CommandRow id={option.command} checked={handlers[option.command].checked === true} /> : <>
        <i data-kind={option.item.kind} style={{ background: resolveBase(option.item.color) }} />
        <span>{option.item.label}</span><small>{itemDatesText(option.item)}</small>
      </>}
    </div>;

  return <Modal title={spec(find ? 'edit.find' : 'view.palette').label} hideTitle className={styles.palette} onClose={onClose}>
    <div className={styles.searchRow}>
      <Icon name="search" />
      <input autoFocus role="combobox" aria-expanded aria-controls={`${id}-list`} aria-label={PALETTE_UI.label} aria-autocomplete="list"
        {...(options.length > 0 ? { 'aria-activedescendant': optionId(current) } : {})}
        placeholder={find ? PALETTE_UI.findPlaceholder : PALETTE_UI.placeholder}
        value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
          if (step !== undefined && options.length > 0) { event.preventDefault(); setActive((current + step + options.length) % options.length); }
          else if (event.key === 'Enter') { event.preventDefault(); options[current]?.run(); }
          else if ((event.metaKey || event.ctrlKey) && ['k', 'f'].includes(event.key.toLowerCase())) { event.preventDefault(); onClose(); }
        }} />
    </div>
    <div ref={list} id={`${id}-list`} role="listbox" aria-label={PALETTE_UI.label} className={styles.options}>
      {commands.length > 0 && <div role="group" aria-label={PALETTE_UI.actions}><h3 aria-hidden="true">{PALETTE_UI.actions}</h3>{commands.map(row)}</div>}
      {items.length > 0 && <div role="group" aria-label={PALETTE_UI.items}><h3 aria-hidden="true">{PALETTE_UI.items}</h3>{items.map((option, index) => row(option, commands.length + index))}</div>}
    </div>
    {options.length === 0 && <p className={styles.empty} role="status">{find && doc.items.length === 0 ? PALETTE_UI.emptyDocument : PALETTE_UI.empty}</p>}
  </Modal>;
}

function CommandRow({ id, checked }: { id: CommandId; checked: boolean }): JSX.Element {
  const { icon, label } = spec(id);
  return <><Icon name={checked ? 'check' : icon ?? 'navigate'} /><span>{label}</span><small>{shortcutLabel(id)}</small></>;
}
