/**
 * Une plateforme en mémoire, pour les tests : un « disque » de fichiers
 * nommés, des réponses de sélecteur préparées à l'avance, et le relevé de
 * tout ce que l'application lui a demandé.
 */
import type { Answer, DocumentFile, ExportRequest, Platform, Question, RawFile, SaveResult, WindowState } from './types';

export interface MemoryPlatform extends Platform {
  /** le contenu de chaque fichier écrit, par nom */
  readonly disk: Map<string, string>;
  /** prochaines réponses du sélecteur d'ouverture ; null = l'utilisateur renonce */
  readonly openAnswers: (RawFile | null)[];
  /** prochaines réponses du sélecteur d'enregistrement : un nom, ou null pour renoncer */
  readonly saveAnswers: (string | null)[];
  readonly prompts: { open: number; save: number };
  readonly exports: { blob: Blob; request: ExportRequest }[];
  readonly windowStates: WindowState[];
  readonly copied: string[];
  /** les questions posées, et les réponses préparées ; sans réponse, la plateforme ne demande rien */
  readonly questions: Question[];
  readonly answers: Answer[];
  /** ce que `lastFile` rendra */
  last: RawFile | null;
  /** simule un fichier ouvert depuis le Finder */
  deliver(files: RawFile[]): void;
}

export function createMemoryPlatform({ saveInPlace = true } = {}): MemoryPlatform {
  const listeners = new Set<(files: RawFile[]) => void>();
  const platform: MemoryPlatform = {
    kind: 'web',
    capabilities: { saveInPlace, nativeMenu: false, menuShortcuts: false, fileAssociations: false, print: false, reveal: false },
    disk: new Map(),
    openAnswers: [],
    saveAnswers: [],
    prompts: { open: 0, save: 0 },
    exports: [],
    windowStates: [],
    copied: [],
    questions: [],
    answers: [],
    last: null,
    openFile: () => {
      platform.prompts.open++;
      return Promise.resolve(platform.openAnswers.shift() ?? null);
    },
    openFiles: () => {
      platform.prompts.open++;
      return Promise.resolve(platform.openAnswers.splice(0).filter((file) => file !== null));
    },
    saveFile: (text: string, suggestedName: string, target: DocumentFile | null): Promise<SaveResult> => {
      if (target !== null && saveInPlace) {
        platform.disk.set(target.name, text);
        return Promise.resolve({ status: 'saved', file: target });
      }
      platform.prompts.save++;
      const answer = platform.saveAnswers.length ? platform.saveAnswers.shift()! : suggestedName;
      if (answer === null) return Promise.resolve({ status: 'cancelled' });
      platform.disk.set(answer, text);
      return Promise.resolve({ status: 'saved', file: saveInPlace ? { name: answer, handle: answer } : null });
    },
    exportFile: (blob, request) => {
      platform.exports.push({ blob, request });
      return Promise.resolve(true);
    },
    copyText: (text) => { platform.copied.push(text); return Promise.resolve(true); },
    appUrl: () => 'https://kronofrise.test/',
    setWindowState: (state) => { platform.windowStates.push(state); },
    onOpenFiles: (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    lastFile: () => Promise.resolve(platform.last),
    ask: (question) => { platform.questions.push(question); return Promise.resolve(platform.answers.shift() ?? null); },
    onClose: () => () => {},
    printPdf: () => Promise.resolve(),
    revealExport: () => Promise.resolve(),
    updateMenu: () => {},
    onMenuCommand: () => () => {},
    setColorScheme: () => {},
    agents: null,
    updates: null,
    deliver: (files) => { for (const listener of listeners) listener(files); },
  };
  return platform;
}
