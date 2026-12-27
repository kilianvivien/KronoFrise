/**
 * Quiz « replacez les étiquettes » — PLAN-v2.md §5.4.
 *
 * Le quiz n'ajoute rien au document : c'est la fiche élève (docs/format.md §5)
 * dont chaque masque se lève quand la bonne étiquette y est déposée. La frise
 * affichée est donc toujours `layout(quizDocument(…), { worksheet: true })`,
 * par la même chaîne de rendu que tout le reste.
 */
import { isWithinAxis } from './document';
import type { Item, KronoDocument } from './types';

export interface QuizState {
  /** emplacements remplis, dans l'ordre */
  placed: readonly string[];
  /** emplacements dont l'étiquette a été manquée au moins une fois, ou révélée */
  missed: readonly string[];
}
export const NEW_QUIZ: QuizState = { placed: [], missed: [] };

/**
 * Les éléments à replacer. Si l'enseignant a masqué des libellés dans la fiche
 * élève, son choix vaut consigne ; sinon toute la frise est à replacer. Ce
 * qu'on ne voit pas (hors de l'axe, bande repliée) ne peut pas être demandé.
 */
export function quizItems(doc: KronoDocument): Item[] {
  const collapsed = new Set(doc.lanes.filter((lane) => lane.collapsed === true).map((lane) => lane.id));
  const askable = doc.items.filter((item) => item.label.trim() !== '' && !collapsed.has(item.laneId) && isWithinAxis(doc, item));
  const masked = new Set(doc.pedagogy.maskedItems.filter((mask) => mask.hide !== 'date').map((mask) => mask.itemId));
  const chosen = askable.filter((item) => masked.has(item.id));
  return chosen.length > 0 ? chosen : askable;
}

/** Le document à dessiner : masqué partout où l'étiquette manque encore. */
export function quizDocument(doc: KronoDocument, state: QuizState, hideDates = false): KronoDocument {
  const placed = new Set(state.placed);
  return {
    ...doc,
    pedagogy: {
      maskedItems: quizItems(doc).filter((item) => !placed.has(item.id))
        .map((item) => ({ itemId: item.id, hide: hideDates ? 'both' as const : 'label' as const })),
    },
  };
}

/**
 * Dépose l'étiquette de `labelId` sur l'emplacement `slotId`. Deux éléments de
 * même libellé (« Traité de Paris ») sont interchangeables : l'élève ne peut
 * pas savoir laquelle des deux étiquettes identiques est « la bonne ».
 */
export function attempt(doc: KronoDocument, state: QuizState, labelId: string, slotId: string): { state: QuizState; correct: boolean } {
  const items = quizItems(doc);
  const label = items.find((item) => item.id === labelId);
  const slot = items.find((item) => item.id === slotId);
  if (label === undefined || slot === undefined || state.placed.includes(slotId)) return { state, correct: false };
  if (label.label.trim() === slot.label.trim()) return { state: { ...state, placed: [...state.placed, slotId] }, correct: true };
  return { state: miss(state, labelId), correct: false };
}

/** « Donner la réponse » : l'étiquette se place, mais ne compte pas comme réussie. */
export function giveUp(state: QuizState, labelId: string): QuizState {
  if (state.placed.includes(labelId)) return state;
  const missed = miss(state, labelId);
  return { ...missed, placed: [...missed.placed, labelId] };
}

function miss(state: QuizState, id: string): QuizState {
  return state.missed.includes(id) ? state : { ...state, missed: [...state.missed, id] };
}

export interface QuizScore { firstTry: number; placed: number; total: number; done: boolean }

export function quizScore(doc: KronoDocument, state: QuizState): QuizScore {
  const total = quizItems(doc).length;
  return {
    firstTry: state.placed.filter((id) => !state.missed.includes(id)).length,
    placed: state.placed.length, total, done: total > 0 && state.placed.length >= total,
  };
}

export interface Slot { id: string; x: number; y: number; width: number; height: number }

/**
 * L'emplacement visé par un point de la scène. Un doigt cache ce qu'il vise :
 * on accepte donc un écart de `tolerance` pixels, au profit du plus proche.
 */
export function slotAt(slots: readonly Slot[], x: number, y: number, tolerance = 16): string | null {
  let best: string | null = null, nearest = tolerance;
  for (const slot of slots) {
    const dx = Math.max(slot.x - x, 0, x - slot.x - slot.width);
    const dy = Math.max(slot.y - y, 0, y - slot.y - slot.height);
    const distance = Math.hypot(dx, dy);
    if (distance < nearest || (distance === 0 && best === null)) { best = slot.id; nearest = distance; }
  }
  return best;
}
