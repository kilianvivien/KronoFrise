/**
 * La plateforme du navigateur.
 *
 * File System Access (Chromium) quand il existe : le sélecteur système, et un
 * descripteur gardé pour réécrire le même fichier au ⌘S suivant. Sinon, le
 * repli que Safari et Firefox prennent toujours (PLAN.md §6) : un
 * `<input type=file>` pour ouvrir, un lien de téléchargement pour enregistrer.
 */
import { MAX_FILE_BYTES } from '../store/fileIO';
import { EDITOR, WINDOW } from '../ui/strings';
import type { DocumentFile, ExportRequest, Platform, RawFile, SaveResult, WindowState } from './types';

interface Writable<T> { write(data: T): Promise<void>; close(): Promise<void> }
interface FileHandle {
  readonly name?: string;
  getFile?(): Promise<File>;
  createWritable(): Promise<Writable<string | Blob>>;
}
interface PickerWindow {
  showOpenFilePicker?: (options: object) => Promise<FileHandle[]>;
  showSaveFilePicker?: (options: object) => Promise<FileHandle>;
}

const KRONO_TYPE = { description: EDITOR.fileType, accept: { 'application/json': ['.krono'] } };
/** À l'ouverture, on accepte aussi un export MiCetF et un tableau (format.md §8). */
const OPEN_TYPES = [{ description: EDITOR.importTypes, accept: { 'application/json': ['.krono', '.json'], 'text/csv': ['.csv', '.tsv', '.txt'] } }];
const OPEN_ACCEPT = '.krono,.json,.csv,.tsv,.txt,application/json,text/csv';

function pickers(): PickerWindow {
  return window as PickerWindow;
}
function isCancelled(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

async function readText(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new Error(EDITOR.fileTooLarge);
  return file.text();
}

async function openFile(): Promise<RawFile | null> {
  return (await pick(false))[0] ?? null;
}

async function pick(multiple: boolean): Promise<RawFile[]> {
  const picker = pickers().showOpenFilePicker;
  if (picker) {
    try {
      const handles = await picker({ types: OPEN_TYPES, multiple });
      return await Promise.all(handles.map(async (handle) => {
        const file = await handle.getFile!();
        // Seul un `.krono` se réécrit en place : enregistrer un import MiCetF ou
        // un tableau à sa place écraserait le fichier d'origine dans un autre format.
        const krono = file.name.toLowerCase().endsWith('.krono');
        return { name: file.name, text: await readText(file), file: krono ? { name: file.name, handle } : null };
      }));
    } catch (error) { if (isCancelled(error)) return []; throw error; }
  }
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = OPEN_ACCEPT; input.multiple = multiple;
    input.addEventListener('cancel', () => { input.remove(); resolve([]); }, { once: true });
    input.addEventListener('change', () => {
      const files = [...input.files ?? []]; input.remove();
      void Promise.all(files.map(async (file) => ({ name: file.name, text: await readText(file), file: null }))).then(resolve, reject);
    }, { once: true });
    input.hidden = true; document.body.append(input); input.click();
  });
}

async function write(handle: FileHandle, data: string | Blob): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(data);
  await writable.close();
}

function download(data: Blob, filename: string): void {
  const url = URL.createObjectURL(data);
  const link = document.createElement('a'); link.href = url; link.download = filename;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function saveFile(text: string, suggestedName: string, target: DocumentFile | null): Promise<SaveResult> {
  if (target !== null) {
    await write(target.handle as FileHandle, text);
    return { status: 'saved', file: target };
  }
  const picker = pickers().showSaveFilePicker;
  if (picker) {
    try {
      const handle = await picker({ types: [KRONO_TYPE], suggestedName });
      await write(handle, text);
      return { status: 'saved', file: { name: handle.name ?? suggestedName, handle } };
    } catch (error) { if (isCancelled(error)) return { status: 'cancelled' }; throw error; }
  }
  download(new Blob([text], { type: 'application/json' }), suggestedName);
  return { status: 'saved', file: null };
}

async function exportFile(blob: Blob, { filename, description, mime, extension }: ExportRequest): Promise<boolean> {
  const picker = pickers().showSaveFilePicker;
  if (picker) {
    try {
      await write(await picker({ suggestedName: filename, types: [{ description, accept: { [mime]: [extension] } }] }), blob);
      return true;
    } catch (error) { if (isCancelled(error)) return false; throw error; }
  }
  download(blob, filename);
  return true;
}

function setWindowState({ title, edited }: WindowState): void {
  document.title = WINDOW.title(title, edited);
}

export const webPlatform: Platform = {
  kind: 'web',
  capabilities: {
    // Lu à chaque appel : les tests et les navigateurs qui chargent l'API
    // tardivement ne figent pas une réponse au chargement du module.
    get saveInPlace() { return typeof pickers().showSaveFilePicker === 'function'; },
    nativeMenu: false, menuShortcuts: false,
    fileAssociations: false,
    print: false,
    reveal: false,
  },
  openFile,
  openFiles: () => pick(true),
  saveFile,
  exportFile,
  setWindowState,
  copyText: async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
  },
  appUrl: () => `${window.location.origin}${window.location.pathname}`,
  onOpenFiles: () => () => {},
  // Ce que seul un système d'exploitation sait faire : sans effet ici.
  lastFile: () => Promise.resolve(null),
  ask: () => Promise.resolve(null),
  onClose: () => () => {},
  printPdf: () => Promise.resolve(),
  revealExport: () => Promise.resolve(),
  updateMenu: () => {},
  onMenuCommand: () => () => {},
  setColorScheme: () => {},
  agents: null,
  updates: null,
};
