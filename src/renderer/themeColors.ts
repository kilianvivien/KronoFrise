import { contrastText, mix, readableInk, resolveBase, tint } from '../shared/palette';
import { resolveToken } from '../ui/tokenValues';
import type { Theme } from '../themes';

export interface ThemeColors {
  /** contour, pastille, connecteur */
  base: string;
  fill: string;
  /** texte posé sur `fill` */
  text: string;
  /** texte posé à même le papier : accolade, libellé sorti d'une barre étroite */
  onPaper: string;
}

/** La couleur d'un élément, vue par un thème : `theme.paint` dit les proportions. */
export function themeColors(color: string, theme: Theme): ThemeColors {
  const source = resolveBase(color), paper = resolveToken(theme.paper), axisInk = resolveToken(theme.axisInk);
  if (theme.monochrome === true) return { base: axisInk, fill: paper, text: axisInk, onPaper: axisInk };
  if (theme.paint === undefined) {
    const text = readableInk(source, tint(source));
    return { base: source, fill: tint(source), text, onPaper: text };
  }
  const { base, fill: lightness, text: mode } = theme.paint;
  const fill = mix(source, paper, lightness);
  const text = mode === 'ink' ? axisInk : mode === 'contrast' ? contrastText(fill) : readableInk(source, fill);
  // Une encre pensée pour un aplat sombre disparaît sur le papier : hors de la
  // forme, c'est le papier qui compte.
  return { base: mix(source, axisInk, base), fill, text, onPaper: mode === 'contrast' ? readableInk(source, paper) : text };
}
