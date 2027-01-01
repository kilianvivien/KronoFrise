/**
 * L'identité de fichier d'un document — PLAN-v2.md §3.2.
 *
 * L'autosauvegarde garde le travail à l'abri sur l'appareil ; le fichier
 * `.krono`, lui, est ce que l'enseignant range, envoie, rouvre. Le magasin
 * retient donc à quel fichier le document ouvert est lié et à quelle révision
 * il y a été écrit : de là viennent ⌘S qui réécrit en place, « Enregistrer
 * sous… » qui demande un nouvel emplacement, et la marque « modifié ».
 *
 * Le lien porte l'identifiant du document : ouvrir une autre frise le rompt
 * de lui-même, sans qu'aucun chemin de remplacement ait à y penser.
 */
import type { DocumentFile, Platform, RawFile } from '../platform/types';
import type { KronoDocument } from '../core/types';
import type { EditorState, EditorStore } from './editor';
import { decodeAny, decodeFile, kronoFilename, serializeFile } from './fileIO';
import { EDITOR, WINDOW } from '../ui/strings';

export interface LinkedFile {
  documentId: string;
  /** nom affiché et proposé au prochain enregistrement */
  name: string;
  /** de quoi réécrire en place ; null si la plateforme ne le permet pas */
  file: DocumentFile | null;
  /** révision du magasin au moment où le fichier a été lu ou écrit */
  revision: number;
}

type FileState = Pick<EditorState, 'document' | 'revision' | 'savedRevision' | 'file'>;

/** Le fichier lié au document ouvert, s'il y en a un. */
export function linkedFile(state: FileState): LinkedFile | null {
  return state.file !== null && state.file.documentId === state.document.id ? state.file : null;
}

/** Modifié depuis la dernière lecture ou écriture du fichier lié. */
export function isEdited(state: FileState): boolean {
  const linked = linkedFile(state);
  return linked !== null && linked.revision !== state.revision;
}

/**
 * Le travail en cours peut être remplacé sans rien perdre : il est dans
 * l'autosauvegarde, ou tel quel dans son fichier.
 */
export function isPreserved(state: FileState): boolean {
  return state.savedRevision === state.revision || linkedFile(state)?.revision === state.revision;
}

export interface SaveOutcome {
  status: 'saved' | 'cancelled';
  /** le fichier a été réécrit à sa place, sans sélecteur */
  inPlace: boolean;
  /** le prochain ⌘S pourra réécrire ce fichier (faux après un téléchargement) */
  linked: boolean;
  name: string;
}

export async function saveDocument(store: EditorStore, platform: Platform, { as = false } = {}): Promise<SaveOutcome> {
  const state = store.getState();
  const linked = linkedFile(state);
  const target = !as && platform.capabilities.saveInPlace ? linked?.file ?? null : null;
  const name = linked?.name ?? kronoFilename(state.document);
  const result = await platform.saveFile(serializeFile(state.document), as ? kronoFilename(state.document) : name, target);
  if (result.status === 'cancelled') return { status: 'cancelled', inPlace: false, linked: false, name };
  const savedName = result.file?.name ?? name;
  // La révision est celle qui a été sérialisée : une modification faite pendant
  // l'écriture laisse le document marqué « modifié », à juste titre.
  if (store.getState().document.id === state.document.id) {
    store.setState({ file: { documentId: state.document.id, name: savedName, file: result.file, revision: state.revision } });
  }
  return { status: 'saved', inPlace: target !== null, linked: result.file !== null, name: savedName };
}

export interface OpenOutcome {
  document: KronoDocument;
  skipped: number[];
  source: string;
}

/**
 * Interprète un fichier et le charge dans l'éditeur. `canReplace` met le
 * travail en cours à l'abri et peut refuser ; rien n'est alors remplacé.
 */
export async function loadFile(store: EditorStore, raw: RawFile, canReplace: () => Promise<boolean>): Promise<OpenOutcome | null> {
  const opened = decodeAny(raw.text);
  if (!(await canReplace())) return null;
  store.getState().replace(opened.document);
  // Seul un vrai `.krono` devient le fichier du document : un import MiCetF
  // ou un tableau s'enregistrera sous un nouveau nom, jamais par-dessus.
  const krono = opened.source === 'krono';
  store.setState({
    file: krono
      ? { documentId: opened.document.id, name: raw.name, file: raw.file, revision: store.getState().revision }
      : null,
  });
  return opened;
}

export async function openDocument(store: EditorStore, platform: Platform, canReplace: () => Promise<boolean>): Promise<OpenOutcome | null> {
  const raw = await platform.openFile();
  return raw === null ? null : loadFile(store, raw, canReplace);
}

/**
 * Relie à son fichier la frise restaurée au lancement. Sans cela, ⌘S
 * redemanderait où enregistrer un cours rouvert le lendemain. Le contenu est
 * comparé, date d'enregistrement mise à part : ce qui n'avait pas été
 * enregistré la veille reste marqué « modifié ».
 */
export async function relinkFile(store: EditorStore, platform: Platform): Promise<void> {
  const raw = await platform.lastFile();
  if (raw === null || raw.file === null) return;
  let saved: KronoDocument;
  try { saved = decodeFile(raw.text); } catch { return; }
  const state = store.getState();
  if (state.file !== null || saved.id !== state.document.id) return;
  const content = (doc: KronoDocument): string => serializeFile(doc, new Date(0));
  const same = content(saved) === content(state.document);
  store.setState({ file: { documentId: saved.id, name: raw.name, file: raw.file, revision: same ? state.revision : -1 } });
}

/**
 * Propose d'enregistrer un fichier modifié avant de le quitter ; false si
 * l'utilisateur préfère rester. Là où la plateforme ne pose pas la question,
 * l'autosauvegarde suffit.
 */
export async function settleFile(store: EditorStore, platform: Platform): Promise<boolean> {
  const state = store.getState(), linked = linkedFile(state);
  if (linked === null || !isEdited(state)) return true;
  const answer = await platform.ask({ title: WINDOW.saveTitle(linked.name), text: WINDOW.saveText, yes: EDITOR.save, no: WINDOW.dontSave, cancel: WINDOW.cancel });
  if (answer === 'cancel') return false;
  return answer !== 'yes' || (await saveDocument(store, platform)).status === 'saved';
}
