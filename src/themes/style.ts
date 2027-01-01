/**
 * Les réglages personnels d'une frise, posés sur son thème — DESIGN.md §25.
 *
 * Un style ne garde que ce qui s'écarte du thème. Il produit un `Theme`
 * ordinaire : écran, SVG, PDF, représentations et film n'ont rien à savoir de
 * la personnalisation. Données pures, comme les thèmes.
 */
import type { DocumentBackground, DocumentStyle, KronoDocument } from '../core/types';
import { contrastRatio, contrastText, mix, photoGrounds } from '../shared/palette';
import { resolveToken } from '../ui/tokenValues';
import { themeById, type Theme, type ThemePaint, type ThemeShape } from './index';

const CORNERS: Record<NonNullable<DocumentStyle['corners']>, Pick<ThemeShape, 'chip' | 'card' | 'bar'>> = {
  square: { chip: 0, card: 0, bar: 0 },
  soft: { chip: 5, card: 8, bar: 4 },
  round: { chip: 12, card: 12, bar: 12 },
  pill: { chip: 18, card: 18, bar: 12 },
};
const STROKES: Record<NonNullable<DocumentStyle['stroke']>, Pick<ThemeShape, 'stroke' | 'axis'>> = {
  none: { stroke: 0, axis: 1.5 },
  fine: { stroke: 0.75, axis: 1 },
  regular: { stroke: 1.25, axis: 1.75 },
  bold: { stroke: 2.25, axis: 3.5 },
  heavy: { stroke: 3, axis: 7 },
};
const FILLS: Record<NonNullable<DocumentStyle['intensity']>, ThemePaint> = {
  light: { base: 0, fill: 0.85, text: 'readable' },
  medium: { base: 0.1, fill: 0.55, text: 'readable' },
  full: { base: 0.2, fill: 0, text: 'contrast' },
};

/** Adoucit une encre vers son papier, sans passer sous le seuil de lecture. */
function soften(ink: string, paper: string, share: number): string {
  for (let part = share; part > 0.01; part -= 0.03) {
    const candidate = mix(ink, paper, part);
    if (contrastRatio(candidate, paper) >= 4.6) return candidate;
  }
  return ink;
}

export function styledTheme(base: Theme, style: DocumentStyle): Theme {
  const theme: Theme = { ...base, custom: true };
  if (style.paper !== undefined) {
    // Un papier choisi appelle une encre lisible dessus : elle s'en déduit, du
    // sombre au clair, tant que l'utilisateur n'en impose pas une.
    const ink = style.ink ?? soften(contrastText(style.paper), style.paper, 0.1), minor = soften(ink, style.paper, 0.15);
    Object.assign(theme, {
      paper: style.paper, paperLine: mix(style.paper, ink, 0.16), axisInk: ink, rulerInk: ink,
      rulerInkMinor: minor, laneInk: minor,
    });
  } else if (style.ink !== undefined) {
    Object.assign(theme, { axisInk: style.ink, rulerInk: style.ink, rulerInkMinor: style.ink, laneInk: style.ink });
  }
  // « L'encre du thème » et la teinte sur papier blanc supposaient le papier
  // d'origine : l'encre de chaque élément se calcule désormais sur son fond.
  const paint = base.paint ?? FILLS.light;
  theme.paint = paint.text === 'ink' ? { ...paint, text: 'readable' } : paint;
  if (style.intensity !== undefined) theme.paint = FILLS[style.intensity];
  if (style.accent !== undefined) theme.ornament = style.accent;
  if (style.backdrop === 'none') delete theme.backdrop;
  else if (style.backdrop !== undefined) theme.backdrop = style.backdrop;
  if (style.face !== undefined) theme.face = style.face;
  if (style.colorway !== undefined) theme.colorway = style.colorway;
  if (style.marker !== undefined) theme.marker = style.marker;
  if (style.markerSize === 'large') theme.markerScale = 1.8;
  if (style.pattern === 'strong') theme.strongPattern = true;
  if (style.shadow === 'hard') theme.shadow = true;
  if (style.titleFace !== undefined) theme.titleFace = style.titleFace;
  theme.shape = {
    ...base.shape,
    ...(style.corners === undefined ? {} : CORNERS[style.corners]),
    ...(style.stroke === undefined ? {} : STROKES[style.stroke]),
  };
  return theme;
}

const PHOTO = { soft: 0.16, medium: 0.32, strong: 0.5 } as const;
/**
 * L'image de fond. On ignore ce qu'elle montre : elle peut mettre du blanc ou
 * du noir sous n'importe quel mot. On la pâlit donc jusqu'à ce que l'encre se
 * lise sur les deux, et toutes les encres du papier prennent la plus franche.
 */
function withPhoto(theme: Theme, background: DocumentBackground): Theme {
  const ink = resolveToken(theme.axisInk), paper = resolveToken(theme.paper);
  let opacity: number = PHOTO[background.strength ?? 'soft'];
  while (opacity > 0.06 && photoGrounds(paper, opacity).some((ground) => contrastRatio(ink, ground) < 4.5)) opacity -= 0.02;
  return { ...theme, rulerInk: theme.axisInk, rulerInkMinor: theme.axisInk, laneInk: theme.axisInk, photo: { src: background.src, opacity: Math.round(opacity * 100) / 100, ...(background.tint === undefined ? {} : { tint: background.tint, inks: [theme.ornament === undefined ? ink : resolveToken(theme.ornament), paper] as const }) } };
}

/** Les mêmes réglages rendent le même objet : la mise en page et React s'y fient. */
const cache = new WeakMap<object, { theme: Theme; style: DocumentStyle | undefined; background: DocumentBackground | undefined }>();

/** Le thème d'un document, réglages personnels et image de fond compris. */
export function documentTheme(doc: Pick<KronoDocument, 'themeId' | 'style' | 'background'>): Theme {
  const base = themeById(doc.themeId), { style, background } = doc, key = background ?? style;
  if (key === undefined) return base;
  const known = cache.get(key);
  if (known?.theme.id === base.id && known.style === style && known.background === background) return known.theme;
  const styled = styledTheme(base, style ?? {}), theme = background === undefined ? styled : withPhoto(styled, background);
  cache.set(key, { theme, style, background });
  return theme;
}
