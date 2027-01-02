/**
 * La plateforme de bureau — PLAN-v2.md §3.
 *
 * Chargée par `platform/index.ts` dans l'application seulement ; le paquet web
 * ne la contient pas. Elle traduit l'interface `Platform` en appels aux
 * commandes de `src-tauri/`, qui seules touchent au disque et au système.
 */
import { setTheme } from '@tauri-apps/api/app';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { EDITOR, WINDOW } from '../ui/strings';
import { listenForDrops } from './desktop/drop';
import type { System } from './desktop/menu';
import { installMenu, type RecentFile } from './desktop/native';
import type { AgentAccess, Answer, DocumentFile, Platform, Question, RawFile } from './types';

/** Un lien partagé doit s'ouvrir chez celui qui le reçoit : il mène au site. */
const PUBLIC_URL = 'https://kronofrise.vercel.app/';
const EVENT_OPENED = 'krono://opened';
const EVENT_AGENT = 'krono://agent';

interface NativeFile { name: string; text: string; path: string | null }
type Saved = { status: 'cancelled' } | { status: 'conflict' } | { status: 'saved'; file: { name: string; path: string } };

/** Une commande Rust échoue par un code ou un message du système, jamais par une `Error`. */
async function call<T>(command: string, args?: Record<string, unknown> | Uint8Array): Promise<T> {
  try { return await invoke<T>(command, args); }
  catch (cause) { throw new Error(cause === 'too-large' ? EDITOR.fileTooLarge : EDITOR.fileError, { cause }); }
}

const ANSWERS: readonly Answer[] = ['yes', 'no', 'cancel'];
async function ask({ title, text, yes, no, cancel }: Question): Promise<Answer> {
  return ANSWERS[await call<number>('ask', { title, text, buttons: [yes, no, cancel] })] ?? 'cancel';
}

function toRaw({ name, text, path }: NativeFile): RawFile {
  return { name, text, file: path === null ? null : { name, handle: path } };
}
const pathOf = (file: DocumentFile | null): string | null => file === null ? null : file.handle as string;

/** Un ensemble d'abonnés ; `waiting` garde ce qui arrive avant le premier. */
function channel<T>() {
  const listeners = new Set<(value: T) => void>();
  let waiting: T[] = [];
  return {
    send(value: T): void { if (listeners.size === 0) waiting.push(value); else for (const listener of listeners) listener(value); },
    listen(listener: (value: T) => void): () => void {
      listeners.add(listener);
      const late = waiting; waiting = [];
      // Après le tour en cours : l'abonné finit d'abord de se mettre en place.
      queueMicrotask(() => late.forEach((value) => (listeners.has(listener) ? listener(value) : waiting.push(value))));
      return () => { listeners.delete(listener); };
    },
  };
}

export async function startDesktop(system: System): Promise<Platform> {
  const appWindow = getCurrentWindow();
  const opened = channel<RawFile[]>(), commands = channel<string>();
  let canClose: () => Promise<boolean> = () => Promise.resolve(true);
  const fail = (cause: unknown): void => { console.error(cause); };

  // Fermer et quitter posent la même question, une seule fois à la fois.
  let closing = false;
  const close = async (): Promise<void> => {
    if (closing) return;
    closing = true;
    try { if (await canClose()) await appWindow.destroy(); } finally { closing = false; }
  };
  await appWindow.onCloseRequested((event) => { event.preventDefault(); void close().catch(fail); });

  const open = async (command: string, args?: Record<string, unknown>): Promise<void> => {
    const files = await call<NativeFile | NativeFile[]>(command, args);
    const list = Array.isArray(files) ? files : [files];
    if (list.length > 0) opened.send(list.map(toRaw));
    await refreshRecents();
  };
  const canUpdate = await call<boolean>('updates_enabled').catch(() => false);
  const menu = await installMenu(system, canUpdate, {
    command: (id) => commands.send(id),
    quit: () => { void close().catch(fail); },
    openRecent: (path) => { void open('open_recent', { path }).catch(fail); },
    clearRecents: () => { void call('clear_recents').then(refreshRecents).catch(fail); },
  });
  async function refreshRecents(): Promise<void> { await menu.setRecents(await call<RecentFile[]>('recent_documents')); }

  // `lastFile` se lit avant les fichiers en attente, qui deviendraient « le dernier ».
  const last = await call<NativeFile | null>('last_document').catch(() => null);
  await listen(EVENT_OPENED, () => { void open('take_opened').catch(fail); });
  void open('take_opened').catch(fail);
  void listenForDrops(system, (index) => { void open('dropped_document', { index }).catch(fail); }, fail);

  // La barre d'outils sert de barre de titre sous macOS : elle laisse la place
  // des trois boutons, sauf en plein écran où ils disparaissent.
  const root = document.documentElement;
  root.dataset.shell = system;
  const measure = async (): Promise<void> => { root.dataset.fullscreen = String(await appWindow.isFullscreen()); };
  if (system === 'darwin') { await measure(); await appWindow.onResized(() => { void measure(); }); }

  // Un lien externe s'ouvre dans le navigateur, pas à la place de l'application.
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="https://"]') : null;
    if (link === null) return;
    event.preventDefault();
    void call('open_external', { url: link.href }).catch(fail);
  });

  return {
    kind: 'desktop',
    capabilities: { saveInPlace: true, nativeMenu: true, menuShortcuts: system === 'darwin', fileAssociations: true, print: true, reveal: true },
    openFile: async () => {
      const [file] = await call<NativeFile[]>('open_documents', { label: EDITOR.importTypes, multiple: false });
      if (file === undefined) return null;
      void refreshRecents().catch(fail);
      return toRaw(file);
    },
    openFiles: async () => (await call<NativeFile[]>('open_documents', { label: EDITOR.importTypes, multiple: true })).map(toRaw),
    saveFile: async (text, suggested, target) => {
      const write = (path: string | null, overwrite = false) => call<Saved>('save_document', { text, label: EDITOR.fileType, suggested, path, overwrite });
      let result = await write(pathOf(target));
      if (result.status === 'conflict') {
        const name = target?.name ?? suggested;
        const answer = await ask({ title: WINDOW.conflictTitle(name), text: WINDOW.conflictText, yes: WINDOW.replace, no: WINDOW.saveElsewhere, cancel: WINDOW.cancel });
        if (answer === 'cancel') return { status: 'cancelled' };
        result = await write(answer === 'yes' ? pathOf(target) : null, true);
      }
      if (result.status !== 'saved') return { status: 'cancelled' };
      void refreshRecents().catch(fail);
      return { status: 'saved', file: { name: result.file.name, handle: result.file.path } };
    },
    exportFile: async (blob, { filename, description, extension }) => {
      if (!await call<boolean>('choose_export', { suggested: filename, label: description, extension: extension.slice(1) })) return false;
      await call('write_export', new Uint8Array(await blob.arrayBuffer()));
      return true;
    },
    copyText: (text) => call('copy_text', { text }).then(() => true, () => false),
    appUrl: () => PUBLIC_URL,
    setWindowState: ({ title, edited, file }) => {
      // macOS marque lui-même le bouton rouge ; ailleurs, c'est le titre qui le dit.
      void call('set_document', { title: WINDOW.title(title, edited && system !== 'darwin'), edited, path: pathOf(file) }).catch(fail);
    },
    onOpenFiles: (listener) => opened.listen(listener),
    lastFile: () => Promise.resolve(last === null ? null : toRaw(last)),
    ask,
    onClose: (guard) => { canClose = guard; return () => { canClose = () => Promise.resolve(true); }; },
    printPdf: (pdf) => call('print_pdf', pdf),
    revealExport: () => call('reveal_export'),
    updateMenu: (items) => menu.update(items),
    onMenuCommand: (listener) => commands.listen(listener),
    setColorScheme: (scheme) => { void setTheme(scheme).catch(fail); },
    updates: canUpdate ? {
      check: () => call<string | null>('updates_check'),
      download: () => call('updates_download'),
      install: () => call('updates_install'),
    } : null,
    agents: {
      open: () => call<AgentAccess>('agents_start'),
      close: () => call('agents_stop'),
      renew: () => call<AgentAccess>('agents_renew'),
      serve: (handler) => {
        const stop = listen<{ id: number; body: string }>(EVENT_AGENT, ({ payload: { id, body } }) => { void call('agent_reply', { id, body: handler(body) }).catch(fail); });
        return () => { void stop.then((unlisten) => unlisten()).catch(fail); };
      },
    },
  };
}
