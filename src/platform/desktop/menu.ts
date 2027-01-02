/**
 * La barre de menus, décrite en données — PLAN-v2.md, phase 2.3.
 *
 * Noms et raccourcis viennent du registre des commandes : le menu ne peut pas
 * annoncer autre chose que l'infobulle. `native.ts` traduit ce plan en menus
 * du système.
 */
import { menuKey, type CommandId } from '../../ui/commands';
import { MENU } from '../../ui/strings';

export type System = 'darwin' | 'windows' | 'linux';
/** Articles que le système fournit et gère lui-même. */
export type NativeItem = 'about' | 'services' | 'hide' | 'hideOthers' | 'showAll' | 'cut' | 'copy' | 'paste' | 'closeWindow' | 'minimize' | 'zoom' | 'fullscreen';
export type MenuEntry =
  | { readonly kind: 'command'; readonly id: CommandId }
  | { readonly kind: 'native'; readonly item: NativeItem }
  | { readonly kind: 'quit' } | { readonly kind: 'recent' } | { readonly kind: 'separator' };
export interface MenuPlan { readonly title: string; readonly role?: 'window' | 'help'; readonly entries: readonly MenuEntry[] }

const separator: MenuEntry = { kind: 'separator' };
const commands = (...ids: CommandId[]): MenuEntry[] => ids.map((id) => ({ kind: 'command', id }));
const native = (...items: NativeItem[]): MenuEntry[] => items.map((item) => ({ kind: 'native', item }));

/** `updates` : l'application sait se mettre à jour. Sinon, l'article n'existe pas. */
export function menuPlan(system: System, updates = false): MenuPlan[] {
  const mac = system === 'darwin', update = updates ? commands('help.updates') : [];
  return [
    ...(mac ? [{ title: 'KronoFrise', entries: [
      ...native('about'), ...update, separator, ...native('services'), separator,
      ...native('hide', 'hideOthers', 'showAll'), separator, { kind: 'quit' } as const,
    ] }] : []),
    { title: MENU.file, entries: [
      ...commands('file.new', 'file.library', 'file.open'), { kind: 'recent' }, separator,
      ...(mac ? native('closeWindow') : []), ...commands('file.save', 'file.saveAs', 'file.merge'), separator,
      ...commands('file.share', 'file.film', 'file.export', 'file.print'),
      ...(mac ? [] : [separator, { kind: 'quit' } as const]),
    ] },
    { title: MENU.edit, entries: [
      ...commands('edit.undo', 'edit.redo'), separator, ...native('cut', 'copy', 'paste'),
      ...commands('edit.duplicate', 'edit.delete', 'edit.selectAll'), separator, ...commands('edit.find'),
    ] },
    { title: MENU.insert, entries: commands('tool.event', 'tool.period', 'insert.wikidata') },
    { title: MENU.view, entries: [
      ...commands('mode.edit', 'mode.present', 'mode.worksheet', 'mode.quiz'), separator,
      ...commands('view.palette', 'view.review', 'view.sidebar', 'view.inspector'), separator,
      ...commands('view.zoomIn', 'view.zoomOut', 'view.zoomFit'),
      ...(mac ? [separator, ...native('fullscreen')] : []),
    ] },
    ...(mac ? [{ title: MENU.window, role: 'window' as const, entries: native('minimize', 'zoom') }] : []),
    { title: MENU.help, role: 'help', entries: [
      ...commands('help.guides', 'help.tutorial'), ...(mac ? [] : [separator, ...update, ...native('about')]),
    ] },
  ];
}

/** « CmdOrCtrl+Shift+S », la forme qu'attend Tauri. */
export function accelerator(id: CommandId): string | undefined {
  const combo = menuKey(id);
  return combo && `CmdOrCtrl+${combo.shift === true ? 'Shift+' : ''}${combo.key.toUpperCase()}`;
}
