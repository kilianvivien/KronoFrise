/**
 * La scène de l'accueil — DESIGN.md §20. Données pures, testables sans DOM.
 *
 * Une seule frise sert à tout l'accueil : elle se construit, s'étire, se
 * projette, se masque puis s'imprime. Chaque chapitre est une suite de temps ;
 * `poseAt` dit où se trouve chaque chose à un temps donné, le CSS fait le
 * mouvement. Le dernier temps d'un chapitre est aussi son image fixe, celle que
 * voit quiconque a demandé moins d'animations.
 */
import type { PaletteId } from '../shared/palette';
import { ONBOARDING } from './strings';

export const STAGE = { width: 760, height: 360, axis: 236 } as const;

export type ChapterId = 'welcome' | 'place' | 'elastic' | 'dress' | 'present' | 'practice' | 'share' | 'start';

/** `beats` : durée de chaque temps, en ms ; le dernier dure. */
export const CHAPTERS: readonly { id: ChapterId; beats: readonly number[] }[] = [
  { id: 'welcome', beats: [250, 700, 800] },
  { id: 'place', beats: [500, 800, 350, 900, 1100] },
  { id: 'elastic', beats: [700, 1700] },
  { id: 'dress', beats: [700, 420, 420, 420, 420, 420] },
  { id: 'present', beats: [700, 1500, 1500] },
  { id: 'practice', beats: [600, 900, 1100, 1100] },
  { id: 'share', beats: [300, 700, 500] },
  { id: 'start', beats: [] },
];
export function lastBeat(chapter: number): number {
  return CHAPTERS[chapter]!.beats.length;
}

export interface StageEvent { id: 'marignan' | 'nantes' | 'bastille'; label: string; date: string; year: number; y: number; width: number; color: PaletteId;
  /** pictogramme, sur la grille 24 de Lucide */
  icon: string;
  /** place et largeur de l'étiquette dans la réserve du quiz */
  tray: number; tag: number }
export const STAGE_EVENTS: readonly StageEvent[] = [
  { id: 'marignan', label: ONBOARDING.stage.marignan, date: '1515', year: 1515, y: 118, width: 118, color: 'brique', tray: 372, tag: 86,
    icon: 'M5 5l11 11M16 19l3-3M15 20l5-5M19 5L8 16M8 19l-3-3M4 15l5 5' },
  { id: 'nantes', label: ONBOARDING.stage.nantes, date: '1598', year: 1598, y: 62, width: 146, color: 'ardoise', tray: 520, tag: 116,
    icon: 'M8 4h11v12a4 4 0 0 1-4 4H8M8 4a3 3 0 0 0-3 3v2h3M8 4v13a3 3 0 0 0 3 3M12 9h4M12 13h4' },
  { id: 'bastille', label: ONBOARDING.stage.bastille, date: '1789', year: 1789, y: 100, width: 176, color: 'foret', tray: 214, tag: 146,
    icon: 'M4 21h16M6 21V10M18 21V10M4 10V4h3v2h3V4h4v2h3V4h3v6zM10 21v-4a2 2 0 0 1 4 0v4' },
];
export const STAGE_PERIODS = [
  { id: 'renaissance', label: ONBOARDING.stage.renaissance, from: 1492, to: 1610, color: 'ocre',
    icon: 'M12 3v4M12 7L6 21M12 7l6 14M8.5 15h7' },
  { id: 'louis', label: ONBOARDING.stage.louis, from: 1643, to: 1715, color: 'prune',
    icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19' },
] as const satisfies readonly { id: string; label: string; from: number; to: number; color: PaletteId; icon: string }[];
export const PREHISTORY_ICON = 'M12 3c4 4 6 8 5 12-.8 4-3 6-5 6s-4.2-2-5-6c-1-4 1-8 5-12zM12 3l-1 8 3 4-2 6';

type AxisShape = 'linear' | 'squeezed' | 'elastic';
const LEFT = 50, RIGHT = 710, FIRST = 1480, LAST = 1830;
/** Abscisse de la coupure de l'axe élastique. */
export const BREAK_X = 250;

export function yearToX(year: number, shape: AxisShape): number {
  const from = shape === 'elastic' ? BREAK_X + 20 : LEFT;
  // Trois millions d'années à l'échelle : cinq siècles tiennent dans un pixel.
  const first = shape === 'squeezed' ? -3_000_000 : FIRST;
  return from + (year - first) / (LAST - first) * (RIGHT - from);
}

export interface Pose {
  axis: AxisShape;
  axisDrawn: boolean;
  periods: boolean;
  /** événements présents, et ce que chacun montre */
  events: Record<StageEvent['id'], { x: number; shown: boolean; blank: boolean; named: boolean; dim: boolean }>;
  camera: { scale: number; x: number; y: number };
  cursor: { x: number; y: number; down: boolean } | null;
  /** étiquettes du quiz : en attente dans la réserve, posées, ou absentes */
  tray: Record<StageEvent['id'], 'hidden' | 'waiting' | 'placed'>;
  /** « 2 / 5 » des commandes de présentation, ou absentes */
  slide: number | null;
  /** nombre de sorties visibles autour de la feuille */
  outputs: number;
  sheet: boolean;
  /** représentations déjà posées sur la table ; la frise s'efface à la première */
  looks: number;
  /** centre de la fenêtre étroite du téléphone, qui suit l'action */
  look: number;
}

/** Largeur de la scène visible sur un téléphone. */
export const COMPACT_WIDTH = 440;

/** Cadrage sur un point, sans jamais découvrir le bord du papier. */
function focus(x: number, y: number, scale: number): Pose['camera'] {
  const clamp = (value: number, size: number): number => Math.max(size / 2 / scale, Math.min(size - size / 2 / scale, value));
  return { scale, x: STAGE.width / 2 - clamp(x, STAGE.width) * scale, y: STAGE.height / 2 - clamp(y, STAGE.height) * scale };
}

export function poseAt(chapter: ChapterId, beat: number): Pose {
  const axis: AxisShape = chapter !== 'elastic' || beat === 0 ? 'linear' : beat === 1 ? 'squeezed' : 'elastic';
  const pose: Pose = {
    axis, axisDrawn: true, periods: true,
    events: {} as Pose['events'],
    // La réserve du quiz occupe le bas ; ailleurs, la frise descend un peu.
    camera: { scale: 1, x: 0, y: chapter === 'practice' ? 0 : 26 }, cursor: null,
    tray: { marignan: 'hidden', nantes: 'hidden', bastille: 'hidden' },
    slide: null, outputs: 0, sheet: false, looks: 0, look: 236,
  };
  for (const { id, year } of STAGE_EVENTS) pose.events[id] = { x: yearToX(year, axis), shown: true, blank: false, named: true, dim: false };

  if (chapter === 'welcome') {
    pose.axisDrawn = beat >= 1;
    pose.periods = beat >= 2;
    for (const event of Object.values(pose.events)) event.shown = beat >= 3;
  } else if (chapter === 'place') {
    const { bastille } = pose.events;
    const end = bastille.x, y = 132;
    bastille.shown = beat >= 2;
    bastille.named = beat >= 3;
    if (beat < 4) bastille.x = yearToX(1725, 'linear');
    pose.look = 540;
    if (beat === 0) pose.cursor = { x: 690, y: 320, down: false };
    // Le pointeur s'écarte du texte dès que l'événement est posé.
    else if (beat < 5) pose.cursor = { x: (beat === 4 ? end : bastille.x) + (beat >= 2 ? 52 : 0), y: beat >= 2 ? y + 12 : y, down: beat === 2 || beat === 4 };
  } else if (chapter === 'elastic') {
    pose.look = beat === 0 ? 236 : beat === 1 ? 540 : 270;
  } else if (chapter === 'dress') {
    pose.looks = beat;
    if (beat > 0) pose.camera = { scale: 0.9, x: 38, y: 32 };
  } else if (chapter === 'present') {
    const target = ([null, 'marignan', 'nantes', 'bastille'] as const)[beat] ?? null;
    pose.slide = beat;
    pose.camera = { scale: 1, x: 0, y: 0 };
    if (target !== null) {
      pose.camera = focus(pose.events[target].x, 165, 1.5);
      pose.look = pose.camera.x + pose.events[target].x * pose.camera.scale;
      for (const { id } of STAGE_EVENTS) pose.events[id].dim = id !== target;
    }
  } else if (chapter === 'practice') {
    const order = ['marignan', 'nantes', 'bastille'] as const;
    order.forEach((id, index) => {
      const placed = beat >= index + 2;
      pose.events[id].blank = beat >= 1 && !placed;
      pose.tray[id] = beat === 0 ? 'hidden' : placed ? 'placed' : 'waiting';
    });
    const moving = order[beat - 2];
    pose.look = beat <= 1 ? 340 : 540;
    if (moving !== undefined) {
      const event = STAGE_EVENTS.find(({ id }) => id === moving)!;
      pose.cursor = { x: pose.events[moving].x + 20, y: event.y + 24, down: true };
      pose.look = pose.events[moving].x;
    } else if (beat === 1) pose.cursor = { x: 392, y: 318, down: false };
  } else if (chapter === 'share') {
    pose.sheet = true;
    pose.outputs = beat;
    pose.look = beat <= 1 ? 240 : 540;
    pose.camera = { scale: 0.52, x: 44, y: 84 };
  }
  // Au repos, plus de pointeur : l'image finale montre un résultat.
  if (beat >= lastBeat(CHAPTERS.findIndex(({ id }) => id === chapter))) pose.cursor = null;
  return pose;
}
