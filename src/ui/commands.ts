/**
 * Le registre des commandes — PLAN-v2.md, phase 1.4.
 *
 * Chaque action de l'utilisateur y est décrite une seule fois : son nom, son
 * icône, ses raccourcis. La barre d'outils, le clavier et — demain — la barre
 * de menus native, comme la palette de commandes, lisent tous cette même liste :
 * un raccourci ne peut plus être annoncé dans une infobulle et oublié dans le
 * gestionnaire de touches, ou l'inverse.
 *
 * Ce module ne contient que des données et des fonctions pures. Ce que fait
 * chaque commande, et quand elle est disponible, est fourni par l'éditeur
 * (`CommandHandlers`), qui seul connaît l'état de l'interface.
 */
import { isMac, keys } from './keys';
import type { IconName } from './icons';
import { COMMAND_LABELS, CONFIRM, EDITOR, EXPORT, FILM, GUIDES, LIBRARY, M2, TOOLBAR, TUTORIAL } from './strings';

/**
 * Une combinaison de touches. `key` est `KeyboardEvent.key` en minuscules.
 * `mod` (⌘ sur Mac, Ctrl ailleurs) est exigé s'il vaut true et interdit
 * sinon. `shift` est exigé (true), interdit (false) ou indifférent (absent).
 */
export interface KeyCombo {
  readonly key: string;
  readonly mod?: boolean;
  readonly shift?: boolean;
}

export type CommandGroup = 'file' | 'edit' | 'selection' | 'tools' | 'mode' | 'view' | 'help';

export interface CommandSpec {
  readonly label: string;
  readonly group: CommandGroup;
  readonly icon?: IconName;
  readonly keys?: readonly KeyCombo[];
  /**
   * Raccourci de l'application de bureau seulement : un navigateur garde
   * ⌘N et ⌘P pour lui, l'y annoncer serait mentir.
   */
  readonly desktopKey?: KeyCombo;
  /** raccourci affiché quand il ne se déduit pas de `keys` */
  readonly hint?: string;
}

const DELETE_KEYS: readonly KeyCombo[] = [
  { key: 'backspace' }, { key: 'delete' }, { key: 'backspace', mod: true }, { key: 'delete', mod: true },
];

export const COMMANDS = {
  'file.new': { label: COMMAND_LABELS.newDocument, group: 'file', icon: 'plus', desktopKey: { key: 'n', mod: true, shift: false } },
  'file.library': { label: LIBRARY.open, group: 'file', icon: 'library' },
  'file.open': { label: EDITOR.open, group: 'file', icon: 'open', keys: [{ key: 'o', mod: true }] },
  'file.save': { label: EDITOR.save, group: 'file', icon: 'save', keys: [{ key: 's', mod: true, shift: false }] },
  'file.saveAs': { label: EDITOR.saveAs, group: 'file', icon: 'save', keys: [{ key: 's', mod: true, shift: true }] },
  'file.merge': { label: COMMAND_LABELS.merge, group: 'file', icon: 'merge' },
  'file.export': { label: EXPORT.open, group: 'file', icon: 'export', keys: [{ key: 'e', mod: true }] },
  'file.print': { label: COMMAND_LABELS.print, group: 'file', icon: 'print', desktopKey: { key: 'p', mod: true, shift: false } },
  'file.film': { label: FILM.command, group: 'file', icon: 'film' },
  'file.share': { label: COMMAND_LABELS.share, group: 'file', icon: 'share' },

  'edit.undo': { label: TOOLBAR.undo, group: 'edit', icon: 'undo', keys: [{ key: 'z', mod: true, shift: false }] },
  'edit.redo': { label: TOOLBAR.redo, group: 'edit', icon: 'redo', keys: [{ key: 'z', mod: true, shift: true }] },
  'edit.duplicate': { label: EDITOR.duplicate, group: 'edit', icon: 'duplicate', keys: [{ key: 'd', mod: true }] },
  'edit.delete': { label: CONFIRM.delete, group: 'edit', icon: 'trash', keys: DELETE_KEYS },
  'edit.selectAll': { label: EDITOR.selectAll, group: 'edit', keys: [{ key: 'a', mod: true }] },
  'edit.find': { label: COMMAND_LABELS.find, group: 'edit', icon: 'search', keys: [{ key: 'f', mod: true }] },
  'edit.deselect': { label: COMMAND_LABELS.deselect, group: 'edit', keys: [{ key: 'escape' }, { key: 'escape', mod: true }] },

  'selection.earlier': { label: COMMAND_LABELS.earlier, group: 'selection', keys: [{ key: 'arrowleft', shift: false }] },
  'selection.later': { label: COMMAND_LABELS.later, group: 'selection', keys: [{ key: 'arrowright', shift: false }] },
  'selection.earlierFar': { label: COMMAND_LABELS.earlierFar, group: 'selection', keys: [{ key: 'arrowleft', shift: true }] },
  'selection.laterFar': { label: COMMAND_LABELS.laterFar, group: 'selection', keys: [{ key: 'arrowright', shift: true }] },
  'selection.laneUp': { label: COMMAND_LABELS.laneUp, group: 'selection', keys: [{ key: 'arrowup' }] },
  'selection.laneDown': { label: COMMAND_LABELS.laneDown, group: 'selection', keys: [{ key: 'arrowdown' }] },

  'tool.navigate': { label: M2.navigate, group: 'tools', icon: 'navigate', hint: 'Échap' },
  'tool.event': { label: TOOLBAR.addEvent, group: 'tools', icon: 'event', keys: [{ key: 'e' }] },
  'tool.period': { label: TOOLBAR.addPeriod, group: 'tools', icon: 'period', keys: [{ key: 'p' }] },
  'insert.wikidata': { label: COMMAND_LABELS.wikidata, group: 'tools', icon: 'wikidata' },

  'mode.edit': { label: TOOLBAR.modeEdit, group: 'mode', icon: 'edit' },
  'mode.present': { label: TOOLBAR.modePresent, group: 'mode', icon: 'present' },
  'mode.worksheet': { label: TOOLBAR.modeWorksheet, group: 'mode', icon: 'worksheet' },
  'mode.quiz': { label: COMMAND_LABELS.quiz, group: 'mode', icon: 'quiz' },

  'view.palette': { label: COMMAND_LABELS.palette, group: 'view', icon: 'search', keys: [{ key: 'k', mod: true }] },
  'view.review': { label: COMMAND_LABELS.review, group: 'view', icon: 'review' },
  'view.sidebar': { label: EDITOR.sidebarToggle, group: 'view', icon: 'sidebar', keys: [{ key: '1', mod: true }] },
  'view.inspector': { label: EDITOR.inspectorToggle, group: 'view', icon: 'inspector', keys: [{ key: '2', mod: true }] },
  'view.zoomIn': { label: TOOLBAR.zoomIn, group: 'view', icon: 'zoomIn', keys: [{ key: '=', mod: true }, { key: '+', mod: true }] },
  'view.zoomOut': { label: TOOLBAR.zoomOut, group: 'view', icon: 'zoomOut', keys: [{ key: '-', mod: true }] },
  'view.zoomFit': { label: TOOLBAR.zoomFit, group: 'view', keys: [{ key: '0', mod: true }] },

  'help.guides': { label: GUIDES.open, group: 'help', icon: 'help', keys: [{ key: '?' }, { key: 'f1' }] },
  'help.tutorial': { label: TUTORIAL.restart, group: 'help', icon: 'replay' },
  'help.updates': { label: COMMAND_LABELS.updates, group: 'help' },
} as const satisfies Record<string, CommandSpec>;

export type CommandId = keyof typeof COMMANDS;
/** Les commandes qui ont une icône — les seules qu'un bouton peut porter. */
export type IconCommandId = { [K in CommandId]: (typeof COMMANDS)[K] extends { icon: IconName } ? K : never }[CommandId];
export const COMMAND_IDS = Object.keys(COMMANDS) as CommandId[];

export function isCommandId(id: string): id is CommandId {
  return Object.hasOwn(COMMANDS, id);
}

export function spec(id: CommandId): CommandSpec {
  return COMMANDS[id];
}
export function iconOf(id: IconCommandId): IconName {
  return COMMANDS[id].icon;
}

/** Ce qu'une commande fait, et si elle est disponible, dans l'état présent. */
export interface CommandHandler {
  readonly run: () => void;
  /** absent = toujours disponible */
  readonly enabled?: boolean;
  /** pour les bascules et les modes ; absent = pas une bascule */
  readonly checked?: boolean;
}
export type CommandHandlers = Readonly<Record<CommandId, CommandHandler>>;

export function isEnabled(handlers: CommandHandlers, id: CommandId): boolean {
  return handlers[id].enabled !== false;
}

/** Le sous-ensemble de `KeyboardEvent` qu'il faut pour reconnaître un raccourci. */
export interface KeyLike {
  readonly key: string;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
}

export function matches(combo: KeyCombo, event: KeyLike): boolean {
  const mod = event.metaKey || event.ctrlKey;
  return event.key.toLowerCase() === combo.key
    && mod === (combo.mod === true)
    && (combo.shift === undefined || combo.shift === event.shiftKey);
}

/** La commande dont un raccourci correspond à la touche, ou null. */
export function commandForKey(event: KeyLike, desktop = false): CommandId | null {
  for (const id of COMMAND_IDS) {
    const { keys, desktopKey } = spec(id);
    if (keys?.some((combo) => matches(combo, event))) return id;
    if (desktop && desktopKey !== undefined && matches(desktopKey, event)) return id;
  }
  return null;
}

/** La combinaison que la barre de menus affiche ; une touche nue y volerait la saisie. */
export function menuKey(id: CommandId): KeyCombo | undefined {
  const { keys, desktopKey } = spec(id);
  const combo = desktopKey ?? keys?.[0];
  return combo?.mod === true ? combo : undefined;
}

const KEY_GLYPHS: Readonly<Record<string, string>> = {
  backspace: '⌫', delete: '⌦', escape: 'Échap', enter: '↩',
  arrowleft: '←', arrowright: '→', arrowup: '↑', arrowdown: '↓',
  '-': '−', '=': '+',
};

/** Le raccourci tel qu'une infobulle l'écrit : « ⇧⌘Z » sur Mac, « Ctrl+Maj+Z » ailleurs. */
export function shortcutLabel(id: CommandId, mac = isMac): string | undefined {
  const command = spec(id);
  if (command.hint !== undefined) return keys(command.hint, mac);
  const combo = command.keys?.[0];
  if (combo === undefined) return undefined;
  const key = KEY_GLYPHS[combo.key] ?? combo.key.toUpperCase();
  return keys(`${combo.shift === true ? '⇧' : ''}${combo.mod === true ? '⌘' : ''}${key}`, mac);
}
