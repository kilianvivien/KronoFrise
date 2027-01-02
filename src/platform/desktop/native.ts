/** Le plan de `menu.ts`, construit en menus du système et tenu à jour. */
import { CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu, type PredefinedMenuItemOptions } from '@tauri-apps/api/menu';
import { COMMANDS, spec, type CommandId } from '../../ui/commands';
import { MENU } from '../../ui/strings';
import type { MenuItemState } from '../types';
import { accelerator, menuPlan, type NativeItem, type System } from './menu';

/** Les commandes qui sont des bascules : leur article porte une coche. */
const CHECKABLE = new Set<CommandId>(['mode.edit', 'mode.present', 'mode.worksheet', 'mode.quiz', 'view.review', 'view.sidebar', 'view.inspector', 'tool.event', 'tool.period']);

const NATIVE: Record<NativeItem, PredefinedMenuItemOptions> = {
  about: { item: { About: null }, text: MENU.about },
  services: { item: 'Services', text: MENU.services },
  hide: { item: 'Hide', text: MENU.hide }, hideOthers: { item: 'HideOthers', text: MENU.hideOthers }, showAll: { item: 'ShowAll', text: MENU.showAll },
  cut: { item: 'Cut', text: MENU.cut }, copy: { item: 'Copy', text: MENU.copy }, paste: { item: 'Paste', text: MENU.paste },
  closeWindow: { item: 'CloseWindow', text: MENU.closeWindow }, minimize: { item: 'Minimize', text: MENU.minimize },
  zoom: { item: 'Maximize', text: MENU.zoom }, fullscreen: { item: 'Fullscreen', text: MENU.fullscreen },
};

export interface RecentFile { name: string; path: string }
export interface MenuActions { command(id: string): void; quit(): void; openRecent(path: string): void; clearRecents(): void }
export interface NativeMenu {
  update(items: Readonly<Record<string, MenuItemState>>): void;
  setRecents(files: readonly RecentFile[]): Promise<void>;
}

export async function installMenu(system: System, updates: boolean, actions: MenuActions): Promise<NativeMenu> {
  // Hors de macOS la page entend déjà Ctrl + touche : le menu n'en répond pas.
  const keys = (value: string | undefined) => system === 'darwin' && value !== undefined ? { accelerator: value } : {};
  const items = new Map<string, MenuItem | CheckMenuItem>();
  const recent = await Submenu.new({ text: MENU.recent });

  const submenus = await Promise.all(menuPlan(system, updates).map(async ({ title, role, entries }) => {
    const built = await Promise.all(entries.map(async (entry) => {
      switch (entry.kind) {
        case 'separator': return PredefinedMenuItem.new({ item: 'Separator' });
        case 'native': return PredefinedMenuItem.new(NATIVE[entry.item]);
        case 'recent': return recent;
        case 'quit': return MenuItem.new({ text: MENU.quit, action: () => actions.quit(), ...keys('CmdOrCtrl+Q') });
        case 'command': {
          const { id } = entry;
          // Rien n'est disponible tant que l'éditeur ne l'a pas dit.
          const options = { text: spec(id).label, enabled: false, action: () => actions.command(id), ...keys(accelerator(id)) };
          const item = CHECKABLE.has(id) ? await CheckMenuItem.new({ ...options, checked: false }) : await MenuItem.new(options);
          items.set(id, item);
          return item;
        }
      }
    }));
    return { role, submenu: await Submenu.new({ text: title, items: built }) };
  }));

  const menu = await Menu.new({ items: submenus.map(({ submenu }) => submenu) });
  if (system === 'darwin') {
    await menu.setAsAppMenu();
    for (const { role, submenu } of submenus) {
      if (role === 'window') await submenu.setAsWindowsMenuForNSApp();
      if (role === 'help') await submenu.setAsHelpMenuForNSApp();
    }
  } else await menu.setAsWindowMenu();

  const shown = new Map<string, MenuItemState>();
  /** Une commande cochée par le système l'est aussi quand elle n'a rien changé : on réécrit toujours sa coche. */
  const apply = async (id: string, next: MenuItemState): Promise<void> => {
    const item = items.get(id), previous = shown.get(id);
    if (item === undefined) return;
    shown.set(id, next);
    if (previous?.enabled !== next.enabled) await item.setEnabled(next.enabled);
    if (item instanceof CheckMenuItem) await item.setChecked(next.checked === true);
  };

  let pending: Readonly<Record<string, MenuItemState>> | null = null;
  let recents: Promise<void> = Promise.resolve();
  const setRecents = async (files: readonly RecentFile[]): Promise<void> => {
    for (const item of await recent.items()) await recent.remove(item);
    if (files.length === 0) { await recent.append(await MenuItem.new({ text: MENU.noRecent, enabled: false })); return; }
    for (const { name, path } of files) await recent.append(await MenuItem.new({ text: name, action: () => actions.openRecent(path) }));
    await recent.append(await PredefinedMenuItem.new({ item: 'Separator' }));
    await recent.append(await MenuItem.new({ text: MENU.clearRecent, action: () => actions.clearRecents() }));
  };
  return {
    // L'éditeur se redessine à chaque image d'un geste ; le menu attend le calme.
    update: (next) => {
      if (pending === null) setTimeout(() => {
        const state = pending ?? {}; pending = null;
        for (const id of Object.keys(COMMANDS)) if (state[id]) void apply(id, state[id]);
      }, 120);
      pending = next;
    },
    // Une mise à jour à la fois : deux reconstructions mêlées doubleraient la liste.
    setRecents: (files) => { recents = recents.then(() => setRecents(files)).catch(() => {}); return recents; },
  };
}
