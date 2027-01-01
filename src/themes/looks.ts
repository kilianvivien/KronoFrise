/**
 * Styles prêts à l'emploi — DESIGN.md §25. Un clic pose un thème et des
 * réglages ; chacun reste ensuite modifiable. Les couleurs viennent de
 * `shared/palette.ts` ; `looks.test.ts` vérifie que tout s'y lit.
 */
import type { DocumentStyle } from '../core/types';
import { LOOK_COLORS } from '../shared/palette';
import { LOOK_NAMES } from '../shared/strings';

export type LookId = keyof typeof LOOK_COLORS;
export interface Look { id: LookId; name: string; themeId: string; style: DocumentStyle }

function look(id: LookId, style: DocumentStyle, themeId = 'manuel-scolaire'): Look {
  const [paper, ink, accent] = LOOK_COLORS[id];
  return { id, name: LOOK_NAMES[id], themeId, style: { paper, ink, accent, ...style } };
}

export const LOOKS: readonly Look[] = [
  look('pop', { backdrop: 'dots', pattern: 'strong', colorway: 'pop', intensity: 'full', face: 'affiche', titleSize: 'poster', corners: 'square', stroke: 'bold', shadow: 'hard', marker: 'star', markerSize: 'large' }),
  look('neon', { backdrop: 'grid', pattern: 'strong', colorway: 'neon', intensity: 'full', face: 'ui', titleFace: 'affiche', titleSize: 'poster', corners: 'pill', stroke: 'none', marker: 'ring', markerSize: 'large' }),
  look('disco', { backdrop: 'rays', pattern: 'strong', colorway: 'retro', intensity: 'full', face: 'ronde', titleSize: 'poster', corners: 'pill', stroke: 'none', marker: 'dot', markerSize: 'large' }),
  look('blueprint', { backdrop: 'grid', pattern: 'strong', colorway: 'pastel', intensity: 'light', face: 'machine', titleSize: 'large', corners: 'square', stroke: 'regular', marker: 'cross', markerSize: 'large' }),
  look('illumination', { backdrop: 'meander', pattern: 'strong', colorway: 'jewel', intensity: 'full', face: 'garamond', titleFace: 'gothique', titleSize: 'poster', corners: 'soft', stroke: 'bold', marker: 'diamond', markerSize: 'large' }, 'parchemin'),
  look('candy', { backdrop: 'confetti', pattern: 'strong', colorway: 'candy', intensity: 'full', face: 'ronde', titleSize: 'poster', corners: 'pill', stroke: 'none', marker: 'star', markerSize: 'large' }),
  look('sea', { backdrop: 'waves', pattern: 'strong', colorway: 'ocean', intensity: 'full', face: 'ronde', titleSize: 'large', corners: 'round', stroke: 'none', marker: 'drop', markerSize: 'large' }),
  look('riso', { backdrop: 'blocks', pattern: 'strong', colorway: 'duo', intensity: 'full', face: 'affiche', titleSize: 'poster', corners: 'square', stroke: 'none', marker: 'square', markerSize: 'large' }, 'affiche'),
  look('typewriter', { backdrop: 'fibres', pattern: 'strong', colorway: 'muted', intensity: 'light', face: 'machine', titleSize: 'large', corners: 'square', stroke: 'regular', shadow: 'hard', marker: 'cross' }, 'kraft'),
  look('dusk', { backdrop: 'dusk', pattern: 'strong', colorway: 'sunset', intensity: 'full', face: 'garamond', titleSize: 'poster', corners: 'pill', stroke: 'none', marker: 'ring', markerSize: 'large' }),
  look('manifesto', { backdrop: 'rays', pattern: 'strong', colorway: 'press', intensity: 'full', face: 'affiche', titleSize: 'poster', corners: 'square', stroke: 'none', shadow: 'hard', marker: 'star', markerSize: 'large' }, 'affiche'),
  look('arcade', { backdrop: 'checker', pattern: 'strong', colorway: 'neon', intensity: 'full', face: 'machine', titleFace: 'affiche', titleSize: 'poster', corners: 'square', stroke: 'none', shadow: 'hard', marker: 'square', markerSize: 'large' }),
  look('deco', { backdrop: 'rays', pattern: 'strong', colorway: 'jewel', intensity: 'full', face: 'garamond', titleFace: 'affiche', titleSize: 'poster', corners: 'square', stroke: 'fine', marker: 'diamond', markerSize: 'large' }),
  look('woodblock', { backdrop: 'scales', pattern: 'strong', colorway: 'jewel', intensity: 'medium', face: 'garamond', titleSize: 'poster', corners: 'soft', stroke: 'regular', marker: 'dot', markerSize: 'large' }),
  look('azulejo', { backdrop: 'mosaic', pattern: 'strong', colorway: 'ocean', intensity: 'full', face: 'garamond', titleSize: 'large', corners: 'soft', stroke: 'none', marker: 'diamond', markerSize: 'large' }),
  look('terrazzo', { backdrop: 'terrazzo', pattern: 'strong', colorway: 'retro', intensity: 'medium', face: 'ronde', titleSize: 'large', corners: 'round', stroke: 'none', marker: 'dot', markerSize: 'large' }),
  look('expedition', { backdrop: 'contours', pattern: 'strong', colorway: 'muted', intensity: 'full', face: 'machine', titleFace: 'affiche', titleSize: 'large', corners: 'soft', stroke: 'none', marker: 'drop', markerSize: 'large' }),
  look('street', { backdrop: 'bricks', pattern: 'strong', colorway: 'pop', intensity: 'full', face: 'affiche', titleSize: 'poster', corners: 'soft', stroke: 'none', shadow: 'hard', marker: 'star', markerSize: 'large' }),
  look('circus', { backdrop: 'stripes', pattern: 'strong', colorway: 'pop', intensity: 'full', face: 'ronde', titleFace: 'affiche', titleSize: 'poster', corners: 'round', stroke: 'bold', marker: 'star', markerSize: 'large' }),
  look('herbarium', { backdrop: 'fibres', pattern: 'strong', colorway: 'muted', intensity: 'light', face: 'garamond', titleSize: 'large', corners: 'soft', stroke: 'fine', marker: 'ring' }),
];

/** Deux styles disent la même chose, quel que soit l'ordre de leurs champs. */
export function sameStyle(a: DocumentStyle | undefined, b: DocumentStyle | undefined): boolean {
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]) as Set<keyof DocumentStyle>;
  return [...keys].every((key) => a?.[key] === b?.[key]);
}

const pick = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)]!;
/**
 * « Surprends-moi » : on croise les styles prêts à l'emploi plutôt que de
 * tirer des couleurs au sort. Papier, encre et motif viennent ensemble d'un
 * même style, donc le résultat reste lisible et voulu.
 */
export function shuffleLook(random: () => number = Math.random): { themeId: string; style: DocumentStyle } {
  const ground = pick(LOOKS, random), shape = pick(LOOKS, random).style, type = pick(LOOKS, random).style;
  const { paper, ink, accent, pattern } = ground.style;
  return {
    themeId: ground.themeId,
    style: {
      paper: paper!, ink: ink!, accent: accent!, pattern: pattern!, backdrop: pick(LOOKS, random).style.backdrop!,
      colorway: pick(LOOKS, random).style.colorway!, intensity: shape.intensity!, corners: shape.corners!, stroke: shape.stroke!,
      ...(shape.shadow === undefined ? {} : { shadow: shape.shadow }), marker: pick(LOOKS, random).style.marker!, markerSize: 'large',
      face: type.face!, ...(type.titleFace === undefined ? {} : { titleFace: type.titleFace }), titleSize: type.titleSize!,
    },
  };
}
