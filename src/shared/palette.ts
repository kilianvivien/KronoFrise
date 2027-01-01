/**
 * Palette des éléments — DESIGN.md §6, et dérivation des couleurs §4.
 *
 * Avec tokens.css, ce fichier est le seul endroit du projet où un littéral
 * hexadécimal est autorisé (règle DESIGN.md §1.2).
 *
 * Pas d'import React, pas de DOM : les exporteurs headless utilisent
 * exactement les mêmes fonctions que l'écran.
 */

export interface PaletteEntry {
  /** identifiant stocké dans le document (`item.color`) */
  readonly id: PaletteId;
  /** nom affiché dans le sélecteur, en français */
  readonly name: string;
  /** couleur de base, hex #RRGGBB */
  readonly base: string;
}

export type PaletteId =
  | 'brique' | 'ocre' | 'ble' | 'olive'
  | 'foret' | 'canard' | 'ardoise' | 'encre'
  | 'prune' | 'lie-de-vin' | 'terre' | 'pierre';

/** Ordre = ordre du sélecteur (grille 6×2). */
export const PALETTE: readonly PaletteEntry[] = [
  { id: 'brique',     name: 'Brique',     base: '#B24E33' },
  { id: 'ocre',       name: 'Ocre',       base: '#C4872E' },
  { id: 'ble',        name: 'Blé',        base: '#B5A048' },
  { id: 'olive',      name: 'Olive',      base: '#7C8143' },
  { id: 'foret',      name: 'Forêt',      base: '#4E7A55' },
  { id: 'canard',     name: 'Canard',     base: '#2F7E83' },
  { id: 'ardoise',    name: 'Ardoise',    base: '#4A6D8C' },
  { id: 'encre',      name: 'Encre',      base: '#535A8C' },
  { id: 'prune',      name: 'Prune',      base: '#7A4A6D' },
  { id: 'lie-de-vin', name: 'Lie-de-vin', base: '#96404F' },
  { id: 'terre',      name: 'Terre',      base: '#8A6248' },
  { id: 'pierre',     name: 'Pierre',     base: '#7B776E' },
];

/** Couleur du premier élément créé dans un document neuf (DESIGN.md §6). */
export const DEFAULT_COLOR: PaletteId = 'brique';

/** Préréglage « grandes périodes » — couleurs fixes, hors palette (DESIGN.md §6). */
export const GREAT_PERIOD_COLORS = {
  prehistoire: '#8A6248',
  antiquite: '#C4872E',
  'moyen-age': '#4A6D8C',
  'epoque-moderne': '#4E7A55',
  'epoque-contemporaine': '#B24E33',
} as const;

const WHITE = '#FFFFFF';
const INK_BLACK = '#201B17';

const BY_ID = new Map<string, PaletteEntry>(PALETTE.map((e) => [e.id, e]));

export function isPaletteId(value: string): value is PaletteId {
  return BY_ID.has(value);
}

export function paletteEntry(id: PaletteId): PaletteEntry {
  const entry = BY_ID.get(id);
  if (entry === undefined) throw new Error(`Couleur inconnue : ${id}`);
  return entry;
}

/**
 * Résout la valeur `color` d'un élément : identifiant de palette, ou hex
 * personnalisé préfixé « # » (docs/format.md §4). Toute valeur inconnue
 * retombe sur la couleur par défaut plutôt que d'échouer au rendu.
 */
export function resolveBase(color: string): string {
  if (color.startsWith('#')) return normalizeHex(color);
  return (BY_ID.get(color) ?? paletteEntry(DEFAULT_COLOR)).base;
}

/** Interpolation sRGB par canal — DESIGN.md §4. */
export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = toRgb(a);
  const [br, bg, bb] = toRgb(b);
  return toHex(
    Math.round(ar + (br - ar) * t),
    Math.round(ag + (bg - ag) * t),
    Math.round(ab + (bb - ab) * t),
  );
}

/** Éloigne (k > 1) ou rapproche (k < 1) une couleur du gris de même clarté. */
function saturate(hex: string, k: number): string {
  const [r, g, b] = toRgb(hex);
  const gray = .299 * r + .587 * g + .114 * b;
  return toHex(gray + (r - gray) * k, gray + (g - gray) * k, gray + (b - gray) * k);
}

/** Nuanciers de remplacement, dans l'ordre de `PALETTE` : brique, ocre, blé… pierre. */
const SWATCHES = {
  pop:    ['#E4002B', '#FF8200', '#FFC800', '#7AC143', '#00964B', '#00A7B5', '#0072CE', '#3D2DA8', '#C5299B', '#F0437A', '#8C4A1F', '#3B3B3B'],
  neon:   ['#FF3D6E', '#FF9F1C', '#F9F871', '#B8FF3C', '#2BFF88', '#1DF2E0', '#38B6FF', '#8C7BFF', '#E05CFF', '#FF4FD8', '#FFB199', '#C7CCE8'],
  retro:  ['#C8401E', '#E2831D', '#EDB22F', '#8A8B2C', '#4F7A4B', '#2F7F79', '#3E6480', '#4B4A73', '#85405C', '#A63A3A', '#7A4422', '#9A8568'],
  candy:  ['#FF7A8A', '#FFB05C', '#FFD966', '#BFE37A', '#7FDDA6', '#6FDAD8', '#7DBBFF', '#A99BFF', '#D694FF', '#FF8FCB', '#E6AD91', '#BDB2CC'],
  ocean:  ['#FF6F59', '#F4B860', '#F2DDA4', '#7DB59A', '#2F9C83', '#118AA0', '#1C6DA6', '#1D3F77', '#5B5FA8', '#D9577A', '#A07F5B', '#5F7F8C'],
  sunset: ['#FF5D5D', '#FF8C42', '#FFC15E', '#E7A977', '#B5838D', '#7D6B9E', '#6C63B8', '#4B3F8F', '#9C4FA0', '#E0487F', '#B85C38', '#A59AB5'],
  jewel:  ['#A31621', '#B8801F', '#C9A227', '#5E6B1F', '#0F6B47', '#0B6E75', '#1F4E96', '#2E2F7F', '#6B1F6F', '#8C1C46', '#6E3B1E', '#565264'],
  press:  ['#14100D', '#F2B91D', '#FFF1CF', '#D9A441', '#3A332C', '#F7D774', '#14100D', '#FFF1CF', '#3A332C', '#F2B91D', '#8C7A5B', '#D8CBB0'],
} as const;
const DUO = ['#F2503F', '#2B3FA0'] as const;
const BY_BASE = new Map(PALETTE.map((entry, index) => [entry.base, index]));

/**
 * Un nuancier change toutes les couleurs d'une frise d'un même geste. Le
 * document garde « brique » : revenir au nuancier d'origine ne perd rien. Une
 * couleur choisie hors de la palette résiste aux nuanciers de remplacement :
 * elle a été voulue telle quelle.
 */
export function recolor(base: string, colorway: 'vivid' | 'pastel' | 'muted' | 'gray' | 'duo' | keyof typeof SWATCHES | undefined): string {
  const index = BY_BASE.get(base);
  switch (colorway) {
    case undefined: return base;
    case 'vivid': return saturate(base, 1.6);
    case 'pastel': return mix(saturate(base, 1.3), WHITE, .4);
    case 'muted': return saturate(base, .5);
    case 'gray': return saturate(base, 0);
    // Deux encres : les couleurs chaudes d'un côté, les froides de l'autre,
    // une sur deux éclaircie pour que des voisines se distinguent encore.
    case 'duo': return index === undefined ? base : mix(DUO[index >= 4 && index <= 8 ? 1 : 0], WHITE, index % 2 === 0 ? 0 : .38);
    default: return index === undefined ? base : SWATCHES[colorway][index]!;
  }
}

/**
 * Encre tirée de `base` qui se lit sur **tous** les fonds donnés : elle glisse
 * vers l'encre du document, claire ou sombre, juste autant qu'il le faut.
 */
export function inkOver(base: string, axisInk: string, grounds: readonly string[], target = 4.5): string {
  for (let step = 0; step < 10; step++) {
    const candidate = mix(base, axisInk, step / 10);
    if (grounds.every((ground) => contrastRatio(candidate, ground) >= target)) return candidate;
  }
  return axisInk;
}

/** Le papier d'un tirage photo, et son bord. */
export const PRINT_WHITE = '#FEFDFA';
export const PRINT_EDGE = '#C9C3B8';

/** Rouge, vert et bleu d'une teinte, de 0 à 1. */
export function channels(color: string): number[] {
  return toRgb(color).map((value) => value / 255);
}

/** Un papier sous une image à cette opacité : au pire, du blanc pur ou du noir pur passe dessous. */
export function photoGrounds(paper: string, opacity: number): string[] {
  return [paper, mix(paper, WHITE, opacity), mix(paper, '#000000', opacity)];
}

/** Couleurs des styles prêts à l'emploi (`themes/looks.ts`) : papier, encre, motif. */
export const LOOK_COLORS = {
  neon: ['#0E0B22', '#F4F0FF', '#FF2BD6'],
  pop: ['#FFDE3D', '#15110D', '#FF5A7A'],
  disco: ['#F8E4BE', '#43200F', '#E2711D'],
  blueprint: ['#123B6D', '#EEF5FF', '#8CBCEF'],
  illumination: ['#F3E4C1', '#38190F', '#A27A1F'],
  candy: ['#FFE8F2', '#4A1A4E', '#FF7FBA'],
  sea: ['#DFF4F2', '#08323F', '#22A0B3'],
  riso: ['#F8F2E6', '#1D2871', '#F2503F'],
  typewriter: ['#EFE5CF', '#29231E', '#9C8355'],
  dusk: ['#261745', '#FFF2E2', '#E8566A'],
  manifesto: ['#B9201A', '#FFF5E1', '#6E0D0A'],
  arcade: ['#10161C', '#D6FFE3', '#2E6B57'],
  deco: ['#14130F', '#F3E3B3', '#B98B2F'],
  woodblock: ['#F4E9D2', '#1F2B4D', '#2F5D8C'],
  azulejo: ['#F7FAFD', '#12336B', '#2C62B8'],
  terrazzo: ['#F6F1EA', '#2F2A33', '#E07A5F'],
  expedition: ['#E9EBD6', '#2A3A24', '#6E8B4E'],
  street: ['#8F3B2B', '#FFF4E6', '#5A1F15'],
  circus: ['#FFF3D6', '#4B0F14', '#D8332F'],
  herbarium: ['#F4F1E3', '#26382B', '#8AA07A'],
} as const;

/** Remplissage des puces et des barres. */
export function tint(base: string): string {
  return mix(base, WHITE, 0.85);
}

/** Texte posé sur un `tint(base)`. */
export function ink(base: string): string {
  return mix(base, INK_BLACK, 0.45);
}

function normalizeHex(hex: string): string {
  const body = hex.slice(1);
  if (body.length === 3) {
    const [r, g, b] = [body[0], body[1], body[2]];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return `#${body.slice(0, 6).toUpperCase()}`;
}

function toRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(normalizeHex(hex).slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function toHex(r: number, g: number, b: number): string {
  const c = (v: number) => clampByte(v).toString(16).padStart(2, '0').toUpperCase();
  return `#${c(r)}${c(g)}${c(b)}`;
}

function clampByte(v: number): number {
  return Math.min(255, Math.max(0, Math.round(v)));
}

/** Luminance relative sRGB (WCAG 2.1). */
function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((value) => {
    const channel = value / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return .2126 * r! + .7152 * g! + .0722 * b!;
}

/**
 * Rapport de contraste WCAG entre deux couleurs opaques.
 *
 * DESIGN.md §7 exige que toutes les paires `ink(base)` sur `tint(base)`
 * passent 4,5:1 « et de ne pas ajouter d'entrée à la palette sans le
 * vérifier » : `palette.test.ts` en fait une assertion, pas une intention.
 */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + .05) / (Math.min(la, lb) + .05);
}

/**
 * Encre lisible sur un remplissage donné.
 *
 * `ink(base)` est défini par DESIGN.md §4 pour du texte posé sur `tint(base)`.
 * Dès qu'un thème change le papier, le remplissage change avec lui et l'encre
 * doit suivre : « Blé » sur le papier chaud de *Parchemin* tombait à 4,1:1.
 * On assombrit donc par pas déterministes jusqu'au seuil AA plutôt que de
 * corriger à l'œil — et sur un remplissage déjà conforme, la valeur de §4 est
 * rendue telle quelle.
 */
export function readableInk(base: string, fill: string, target = 4.5): string {
  const start = ink(base);
  if (contrastRatio(start, fill) >= target) return start;
  for (let step = 1; step <= 10; step++) {
    const candidate = mix(start, INK_BLACK, step / 10);
    if (contrastRatio(candidate, fill) >= target) return candidate;
  }
  // Remplissage trop sombre pour toute encre foncée : le blanc contraste mieux.
  return contrastText(fill);
}

/** Contrast-safe text for fully saturated fills (sRGB relative luminance). */
export function contrastText(background: string): string {
  const light = luminance(background);
  return (light + .05) / .05 >= 1.05 / (light + .05) ? '#000000' : WHITE;
}
