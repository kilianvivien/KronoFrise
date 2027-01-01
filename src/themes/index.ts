import { THEME_NAMES } from '../shared/strings';
import type { BackdropId, Colorway, ImageTint, Marker } from '../core/types';
import { DEFAULT_FACE, type FaceId } from '../shared/faces';
/**
 * Thèmes — données pures (PLAN.md §3.4). Un thème décrit l'apparence du
 * *document*, jamais celle du chrome. Les valeurs sont des références aux
 * jetons de `ui/tokens.css` : aucun hexadécimal ici (DESIGN.md §1.2), et le
 * papier reste clair même quand l'interface passe en sombre (DESIGN.md §1.8).
 */

/**
 * Comment une couleur d'élément devient un remplissage sur ce papier. Des
 * proportions, pas des cas particuliers : ajouter un thème n'ajoute aucun
 * code au rendu (`renderer/themeColors.ts`).
 */
export interface ThemePaint {
  /** part d'encre dans le contour et la pastille, de 0 à 1 */
  base: number;
  /** part de papier dans le remplissage, de 0 à 1 */
  fill: number;
  /** encre assombrie jusqu'au contraste AA, noir ou blanc, ou encre du thème */
  text: 'readable' | 'contrast' | 'ink';
}
/** Le trait du thème : épaisseurs et rayons, en pixels. */
export interface ThemeShape { chip: number; card: number; bar: number; stroke: number; axis: number }
const DEFAULT_SHAPE: ThemeShape = { chip: 5, card: 8, bar: 4, stroke: 1, axis: 1.5 };

export interface Theme {
  id: string;
  /** nom affiché dans le sélecteur de thème */
  name: string;
  /** fond du canevas */
  paper: string;
  /** séparateurs de bandes, repères au repos */
  paperLine: string;
  /** ligne de base et graduations majeures */
  axisInk: string;
  /** libellés de la règle */
  rulerInk: string;
  /** graduations mineures */
  rulerInkMinor: string;
  /** nom des bandes */
  laneInk: string;
  /**
   * Typographie du document (PLAN.md M4, ajout 2). Elle entre dans la mise en
   * page — pas seulement dans le rendu —, puisqu'elle décide de la largeur des
   * libellés. Absente, c'est la fonte d'interface.
   */
  face: FaceId;
  /** absent : la teinte légère de DESIGN.md §4, sur papier blanc */
  paint?: ThemePaint;
  /** tout au trait, sans couleur : pour la photocopieuse */
  monochrome?: boolean;
  shape: ThemeShape;
  /** motif du papier (themes/backdrop.ts) */
  backdrop?: BackdropId;
  /** couleur propre au motif */
  ornament?: string;
  /** absent : les couleurs de la palette telles quelles */
  colorway?: Colorway;
  /** repère d'un événement ; absent : la pastille */
  marker?: Marker;
  /** grossissement du repère ; absent : 1 */
  markerScale?: number;
  /** motif du papier appuyé */
  strongPattern?: boolean;
  /** image derrière la frise, déjà pâlie */
  photo?: { src: string; opacity: number; tint?: ImageTint; inks?: readonly [string, string] };
  /** ombre portée franche, décalée, dans l'encre de l'axe */
  shadow?: boolean;
  /** fonte du titre ; absente : celle du document */
  titleFace?: FaceId;
  /** réglages personnels (themes/style.ts) : le papier n'est plus celui que le thème connaissait */
  custom?: boolean;
}

export const MANUEL_SCOLAIRE: Theme = {
  id: 'manuel-scolaire',
  face: DEFAULT_FACE,
  name: THEME_NAMES.manuel,
  paper: 'var(--paper)',
  paperLine: 'var(--paper-line)',
  axisInk: 'var(--ink)',
  rulerInk: 'var(--ink-muted)',
  rulerInkMinor: 'var(--ink-faint)',
  laneInk: 'var(--ink-faint)',
  shape: DEFAULT_SHAPE,
};

export const CRAIE: Theme = { ...MANUEL_SCOLAIRE, id: 'craie', name: THEME_NAMES.craie, face: 'craie', paint: { base: .65, fill: .8, text: 'ink' }, paper: 'var(--chalk-paper)', paperLine: 'var(--chalk-line)', axisInk: 'var(--chalk-ink)', rulerInk: 'var(--chalk-ink)', rulerInkMinor: 'var(--chalk-muted)', laneInk: 'var(--chalk-muted)' };
export const PARCHEMIN: Theme = { ...MANUEL_SCOLAIRE, id: 'parchemin', name: THEME_NAMES.parchemin, face: 'garamond', paint: { base: 0, fill: .88, text: 'readable' }, paper: 'var(--parchment-paper)', paperLine: 'var(--parchment-line)', axisInk: 'var(--parchment-ink)', rulerInk: 'var(--parchment-ink)', rulerInkMinor: 'var(--parchment-muted)', laneInk: 'var(--parchment-muted)' };
export const JOURNAL: Theme = { ...MANUEL_SCOLAIRE, id: 'journal', name: THEME_NAMES.journal, monochrome: true, paper: 'var(--journal-paper)', paperLine: 'var(--journal-line)', axisInk: 'var(--journal-ink)', rulerInk: 'var(--journal-ink)', rulerInkMinor: 'var(--journal-ink)', laneInk: 'var(--journal-ink)' };
/**
 * SPEC? PLAN.md §3.4 nomme cinq thèmes et en demande « 6 à 8 ».
 * « Frise officielle » est spécifié ; « Tableau blanc » complète la série au
 * bas de la fourchette — voir docs/spec-gaps.md §13.5.
 */
export const OFFICIELLE: Theme = { ...MANUEL_SCOLAIRE, id: 'officielle', name: THEME_NAMES.officielle, paint: { base: .2, fill: .3, text: 'contrast' }, paper: 'var(--officielle-paper)', paperLine: 'var(--officielle-line)', axisInk: 'var(--officielle-ink)', rulerInk: 'var(--officielle-ink)', rulerInkMinor: 'var(--officielle-muted)', laneInk: 'var(--officielle-muted)' };
export const TABLEAU_BLANC: Theme = { ...MANUEL_SCOLAIRE, id: 'tableau', name: THEME_NAMES.tableau, paint: { base: .15, fill: .62, text: 'readable' }, paper: 'var(--whiteboard-paper)', paperLine: 'var(--whiteboard-line)', axisInk: 'var(--whiteboard-ink)', rulerInk: 'var(--whiteboard-muted)', rulerInkMinor: 'var(--whiteboard-muted)', laneInk: 'var(--whiteboard-muted)' };

/* ---- décembre 2026 : six thèmes à papier dessiné (DESIGN.md §21) ---- */
function themed(id: string, name: string, token: string, rest: Omit<Partial<Theme>, 'id' | 'name'>): Theme {
  return {
    ...MANUEL_SCOLAIRE, id, name,
    paper: `var(--${token}-paper)`, paperLine: `var(--${token}-line)`, axisInk: `var(--${token}-ink)`,
    rulerInk: `var(--${token}-ink)`, rulerInkMinor: `var(--${token}-muted)`, laneInk: `var(--${token}-muted)`,
    ornament: `var(--${token}-ornament)`, ...rest,
  };
}
export const CAHIER = themed('cahier', THEME_NAMES.cahier, 'cahier', { face: 'craie', backdrop: 'seyes', paint: { base: .1, fill: .84, text: 'readable' }, shape: { chip: 6, card: 8, bar: 6, stroke: 1.25, axis: 2 } });
export const NUIT = themed('nuit', THEME_NAMES.nuit, 'nuit', { backdrop: 'stars', paint: { base: .4, fill: .62, text: 'ink' }, shape: { chip: 11, card: 11, bar: 12, stroke: 1, axis: 1.5 } });
export const VASE = themed('vase', THEME_NAMES.vase, 'vase', { face: 'garamond', backdrop: 'meander', paint: { base: .75, fill: .06, text: 'contrast' }, shape: { chip: 2, card: 2, bar: 2, stroke: 1.5, axis: 2.5 } });
export const KRAFT = themed('kraft', THEME_NAMES.kraft, 'kraft', { backdrop: 'fibres', paint: { base: .35, fill: .05, text: 'contrast' }, shape: { chip: 9, card: 10, bar: 9, stroke: 1.25, axis: 2.5 } });
export const AFFICHE = themed('affiche', THEME_NAMES.affiche, 'affiche', { backdrop: 'blocks', paint: { base: 0, fill: 0, text: 'contrast' }, shape: { chip: 0, card: 0, bar: 0, stroke: 1, axis: 5 } });
export const ATLAS = themed('atlas', THEME_NAMES.atlas, 'atlas', { face: 'garamond', backdrop: 'graticule', paint: { base: .15, fill: .74, text: 'readable' }, shape: { chip: 3, card: 4, bar: 3, stroke: 1, axis: 1.5 } });

export const THEMES: readonly Theme[] = [MANUEL_SCOLAIRE, OFFICIELLE, CAHIER, CRAIE, TABLEAU_BLANC, AFFICHE, KRAFT, PARCHEMIN, VASE, ATLAS, NUIT, JOURNAL];

export function themeById(id: string): Theme {
  return THEMES.find((theme) => theme.id === id) ?? MANUEL_SCOLAIRE;
}
