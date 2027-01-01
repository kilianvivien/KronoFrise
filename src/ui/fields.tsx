import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { ZodError } from 'zod';
import { apply, type Command } from '../core/commands';
import { parseDateInput } from '../core/dates';
import { parseDocument } from '../core/schema';
import type { DocumentStyle, TitleBlock } from '../core/types';
import { serializeFile } from '../store/fileIO';
import { editorStore } from '../store/editor';
import { EDITOR, M2, STYLE } from './strings';
import { PALETTE, resolveBase } from './palette';
import { morph } from './morph';
import { Segments } from './Segments';
import { Icon, type IconName } from './icons';

/**
 * Une règle du schéma refusée doit se lire comme une phrase.
 *
 * `ZodError.message` est le JSON de toutes les anomalies : régler la fin de
 * l'axe avant son début affichait un tableau d'objets dans le bandeau. On n'en
 * garde que la première, qui est la cause — les suivantes n'en sont que les
 * conséquences (un axe à l'envers désordonne aussi ses segments).
 */
export function reportError(error: unknown): void {
  editorStore.setState({ error: errorMessage(error) });
}
function errorMessage(error: unknown): string {
  if (error instanceof ZodError) {
    const issue = error.issues[0]?.message;
    if (issue !== undefined && issue !== '') return `${issue[0]!.toUpperCase()}${issue.slice(1)}.`;
  }
  return error instanceof Error ? error.message : EDITOR.fileError;
}
export function commit(command: Command): void {
  const state = editorStore.getState();
  if (!state.ready || state.preview) return;
  const next = parseDocument(apply(state.document, command));
  if (command.name === 'setBackground' || (command.name === 'updateItems' && command.patches.some(({ patch }) => patch.image))) serializeFile(next);
  state.dispatch(command);
}
/**
 * Modifie une partie du bloc de titre en repartant de **l'état courant**, pas
 * du document capturé au rendu.
 *
 * Chaque contrôle du bloc écrit l'objet entier ; construit sur une valeur
 * fermée, un réglage validé juste avant peut être écrasé par le suivant — le
 * sous-titre disparaissait alors que son champ le montrait encore. La commande
 * reste une seule étape d'annulation.
 */
export function patchTitleBlock(patch: Partial<TitleBlock>): void {
  const current = editorStore.getState().document.titleBlock;
  if (current === undefined) return;
  const block: TitleBlock = { ...current, ...patch };
  // `undefined` retire la clé plutôt que de la laisser vide dans le fichier.
  for (const key of Object.keys(patch) as (keyof TitleBlock)[]) {
    if (patch[key] === undefined) delete block[key];
  }
  commit({ name: 'setTitleBlock', block });
}

export function dateInput(value: string) {
  const date = parseDateInput(value);
  if (!date) throw new Error(EDITOR.invalidDate);
  return date;
}
/** Modifie les réglages personnels depuis l'état courant ; `undefined` rend la main au thème. */
export function patchStyle(patch: { [K in keyof DocumentStyle]?: DocumentStyle[K] | undefined }): void {
  const style = Object.fromEntries(Object.entries({ ...editorStore.getState().document.style, ...patch }).filter(([, value]) => value !== undefined)) as DocumentStyle;
  morph(() => commit({ name: 'setStyle', style: Object.keys(style).length === 0 ? null : style }));
}

/** Local drafts never enter the undo stack; blur/Enter commit once. */
export function Field({ label, value, onCommit, multiline = false, type = 'text' }: {
  label: string; value: string; onCommit: (value: string) => void; multiline?: boolean; type?: string;
}): JSX.Element {
  const [draft, setDraft] = useState<string | null>(null);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    if (draft !== null && draft !== value) { try { onCommit(draft); } catch (error) { reportError(error); } }
    setDraft(null);
  };
  const props = { 'aria-label': label, value: draft ?? value, onFocus: () => { done.current = false; },
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { done.current = false; setDraft(e.target.value); },
    onBlur: finish, onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') { done.current = true; setDraft(null); (e.target as HTMLElement).blur(); }
      if (e.key === 'Enter' && !multiline) { e.preventDefault(); finish(); (e.target as HTMLElement).blur(); }
    } };
  return <label className="field"><span>{label}</span>{multiline ? <textarea {...props} rows={3} /> : <input {...props} type={type} />}</label>;
}

/** Choix exclusif compact : les trois formes d'une période, une résolution… */
export function Choices<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T | null;
  options: readonly { value: T; label: string; icon?: IconName; text?: string }[];
  onChange: (value: T) => void;
}): JSX.Element {
  return <div className="choiceRow">
    <span>{label}</span>
    <Segments className="choices" label={label}>
      {options.map((option) => <button key={option.value} type="button" aria-label={option.label} data-tip={option.label} title={option.label}
        aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
        {option.icon ? <Icon name={option.icon} /> : option.text ?? option.label}
      </button>)}
    </Segments>
  </div>;
}
export function Colors({ value, onChange, label = M2.color }: { value: string; onChange: (value: string) => void; label?: string }): JSX.Element {
  const doc = useStore(editorStore, (state) => state.document);
  const bases = new Set<string>(PALETTE.map((color) => color.base));
  // Les couleurs déjà employées sur la frise se reprennent d'un clic.
  const own = [...new Set([value, ...doc.items.map((item) => item.color), ...doc.lanes.map((lane) => lane.color ?? '')].filter((color) => color.startsWith('#')).map(resolveBase))]
    .filter((color) => !bases.has(color)).slice(0, 12);
  return <>
    <fieldset className="colors"><legend>{label}</legend>
      {PALETTE.map((color) => <button key={color.id} type="button" aria-label={color.name} title={color.name} aria-pressed={resolveBase(value) === color.base} style={{ background: color.base }} onClick={() => onChange(color.id)} />)}
      {own.map((color) => <button key={color} type="button" aria-label={STYLE.ownColor(color)} title={color} aria-pressed={resolveBase(value) === color} style={{ background: color }} onClick={() => onChange(color)} />)}
    </fieldset>
    <ColorField label={STYLE.otherColor} value={resolveBase(value)} onChange={onChange} />
  </>;
}

/**
 * Une couleur libre : la pipette du système, ou six chiffres. Le sélecteur
 * envoie une valeur à chaque mouvement ; seul l'événement natif `change`, à la
 * fermeture, vaut une étape d'annulation.
 */
export function ColorField({ label, value, onChange, onClear }: { label: string; value: string; onChange: (value: string) => void; onClear?: (() => void) | undefined }): JSX.Element {
  const picker = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const pick = (color: string): void => { if (color.toUpperCase() !== value.toUpperCase()) onChange(color.toUpperCase()); };
  const picked = useEffectEvent(pick);
  useEffect(() => {
    const input = picker.current, listener = (): void => picked(input!.value);
    input?.addEventListener('change', listener);
    return () => input?.removeEventListener('change', listener);
  }, []);
  // Champ non contrôlé : après une annulation, c'est à nous de lui rendre la couleur du document.
  useEffect(() => { if (picker.current) picker.current.value = value.toLowerCase(); }, [value]);
  const finish = (): void => {
    const match = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(draft?.trim() ?? '');
    if (match) pick(resolveBase(`#${match[1]!}`));
    setDraft(null);
  };
  return <div className="field colorField"><span>{label}</span><span>
    <input ref={picker} type="color" aria-label={label} defaultValue={value.toLowerCase()} />
    <input type="text" aria-label={STYLE.hex(label)} spellCheck={false} maxLength={7} value={draft ?? value} onChange={(event) => setDraft(event.target.value)} onBlur={finish}
      onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); finish(); } if (event.key === 'Escape') setDraft(null); }} />
    {onClear && <button type="button" aria-label={STYLE.clear(label)} title={STYLE.clear(label)} onClick={onClear}><Icon name="replay" /></button>}
  </span></div>;
}

/** Une grille de dessins à choisir. */
export function Tiles<T extends string>({ label, value, options, columns = 4, disabled = false, onChange, render }: {
  label: string; value: T; options: readonly { value: T; label: string }[]; columns?: number; disabled?: boolean; onChange: (value: T) => void; render: (value: T) => ReactNode;
}): JSX.Element {
  return <fieldset className="tiles" disabled={disabled} style={{ '--tiles': columns } as CSSProperties}><legend>{label}</legend>
    {options.map((option) => <button key={option.value} type="button" aria-label={option.label} title={option.label} aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{render(option.value)}</button>)}
  </fieldset>;
}

/**
 * Case à cocher. `wide` met la case avant son libellé, pour les options qui se
 * lisent comme une phrase plutôt que comme une propriété.
 */
export function Check({ label, value, onChange, wide = false }: {
  label: string; value: boolean; onChange: (value: boolean) => void; wide?: boolean;
}): JSX.Element {
  return <label className={wide ? 'check wide' : 'check'}>
    {wide ? <><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /><span>{label}</span></>
      : <><span>{label}</span><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /></>}
  </label>;
}

/** Bouton d'action pleine largeur d'un panneau, avec son icône. */
export function PanelButton({ icon, label, onClick, disabled = false, danger = false, title }: {
  icon: IconName; label: string; onClick: () => void; disabled?: boolean; danger?: boolean; title?: string;
}): JSX.Element {
  return <button type="button" className={danger ? 'panelAction panelDanger' : 'panelAction'} disabled={disabled}
    {...(title === undefined ? {} : { title })} onClick={onClick}>
    <Icon name={icon} />{label}
  </button>;
}
