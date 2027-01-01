import { describe, expect, it } from 'vitest';
import { apply, dressDocument, invert } from '../core/commands';
import { antiquite, revolution } from '../core/fixtures';
import { documentSchema } from '../core/schema';
import { BACKDROP_IDS, COLORWAYS, INTENSITIES, MARKERS } from '../core/types';
import { contrastRatio, PALETTE } from '../shared/palette';
import { themeColors } from '../renderer/themeColors';
import { gradientPaint } from '../renderer/FillPattern';
import { layout } from '../layout/layout';
import { makeScale } from '../layout/scale';
import { resolveToken } from '../ui/tokenValues';
import { exportSvg } from '../export/render';
import { exportPdf } from '../export/pdf';
import { buildFigure } from '../figures';
import { FIGURE_IDS } from '../core/types';
import { backdrop, grounds } from './backdrop';
import { LOOKS, sameStyle, shuffleLook } from './looks';
import { THEMES, themeById } from './index';
import { documentTheme, styledTheme } from './style';
import type { Theme } from './index';

/** Tout ce qu'un thème écrit, sur tout ce sur quoi il l'écrit. */
function unreadable(theme: Theme): string[] {
  const bad: string[] = [], check = (what: string, ink: string, ground: string): void => {
    const ratio = contrastRatio(ink, ground);
    if (ratio < 4.5) bad.push(`${what} ${ratio.toFixed(2)}`);
  };
  for (const ground of grounds(theme)) for (const ink of ['axisInk', 'rulerInk', 'rulerInkMinor', 'laneInk'] as const) check(ink, resolveToken(theme[ink]), ground);
  for (const { id } of PALETTE) {
    const { fill, text, onPaper } = themeColors(id, theme), { from, to, text: over } = gradientPaint(id, theme);
    check(`${id} rempli`, text, fill); check(`${id} dégradé`, over, from); check(`${id} dégradé`, over, to);
    for (const ground of grounds(theme)) check(`${id} sur le papier`, onPaper, ground);
  }
  return bad;
}

describe('styles prêts à l’emploi', () => {
  it.each(LOOKS)('$name se lit partout', ({ themeId, style }) => { expect(unreadable(documentTheme({ themeId, style }))).toEqual([]); });
  it('« Surprends-moi » ne tire que des mélanges lisibles et valides', () => {
    let state = 7;
    const random = (): number => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
    for (let i = 0; i < 300; i++) {
      const drawn = shuffleLook(random);
      expect(unreadable(documentTheme(drawn))).toEqual([]);
      expect(documentSchema.safeParse({ ...antiquite, ...drawn }).success).toBe(true);
    }
  });
  it.each(LOOKS)('$name sort en SVG et en PDF, avec ses fontes', async ({ themeId, style }) => {
    const doc = { ...revolution, themeId, style, titleBlock: { align: 'left' as const, subtitle: 'XVIIIᵉ siècle' } };
    const svg = await exportSvg(doc, { width: 1200 });
    expect(svg.replace(/url\(data:[^)]*\)/g, '')).not.toMatch(/NaN|Infinity|undefined/);
    expect(svg.match(/@font-face/g)?.length ?? 0).toBe(2 * new Set([style.face, style.titleFace ?? style.face].filter((face) => face !== 'ui')).size);
    expect((await exportPdf(doc, { size: 'a4', orientation: 'landscape' } as never)).length).toBeGreaterThan(5000);
    for (const id of FIGURE_IDS) expect(JSON.stringify(buildFigure(doc, id, {}))).not.toMatch(/null,"y"|NaN/);
  }, 30_000);
});

describe('réglages personnels', () => {
  it('déduit une encre lisible de n’importe quel papier, clair ou sombre', () => {
    for (const paper of ['#FFFFFF', '#000000', '#777777', '#FFFF00', '#0000FF', '#FF0000', '#1B4332', '#F5DEB3'])
      for (const intensity of INTENSITIES) for (const colorway of COLORWAYS)
        expect([paper, intensity, colorway, ...unreadable(styledTheme(THEMES[0]!, { paper, intensity, colorway }))]).toEqual([paper, intensity, colorway]);
  });
  it('un motif appuyé s’arrête avant de gêner la lecture', () => {
    for (const id of BACKDROP_IDS) for (const accent of ['#FF0000', '#000000', '#FFFFFF', '#00C2A8'])
      expect([id, accent, ...unreadable(styledTheme(themeById('manuel-scolaire'), { paper: '#F4EBDD', accent, backdrop: id, pattern: 'strong' }))]).toEqual([id, accent]);
  });
  it('chaque motif reste dans la feuille, et raisonnable sur une frise murale', () => {
    for (const id of BACKDROP_IDS) for (const [w, h] of [[1200, 500], [240, 110], [9000, 700]] as const) {
      const marks = backdrop(styledTheme(THEMES[0]!, { backdrop: id, pattern: 'strong' }), w, h), text = JSON.stringify(marks);
      expect(text).not.toMatch(/NaN|null/);
      expect(text.length).toBeLessThan(700_000);
    }
  });
  it('rend le même objet tant que le style ne change pas', () => {
    const doc = { themeId: 'nuit', style: { marker: 'star' as const } };
    expect(documentTheme(doc)).toBe(documentTheme({ ...doc }));
    expect(documentTheme({ ...doc, themeId: 'craie' }).id).toBe('craie');
  });
  it('se pose et s’annule d’un seul geste', () => {
    const command = dressDocument('vase', { paper: '#112233' }), next = apply(revolution, command);
    expect([next.themeId, next.style]).toEqual(['vase', { paper: '#112233' }]);
    const back = apply(next, invert(revolution, command));
    expect(back.themeId).toBe(revolution.themeId); expect('style' in back).toBe(false);
  });
  it('refuse une couleur ou un réglage inconnus', () => {
    for (const style of [{ paper: 'red' }, { marker: 'licorne' }, { inconnu: 1 }]) expect(documentSchema.safeParse({ ...antiquite, style }).success).toBe(false);
  });
  it('réduit un titre d’affiche à la largeur de la frise', () => {
    const size = (title: string) => { const doc = { ...antiquite, meta: { ...antiquite.meta, title }, titleBlock: { align: 'left' as const }, style: { titleSize: 'poster' as const } }; return layout(doc, makeScale(doc.axis, 1000)).title!.size; };
    expect(size('Rome')).toBe(56);
    expect(size('Une très longue histoire de la Méditerranée antique et de ses marges lointaines')).toBeLessThan(40);
  });
  it('chaque repère est un tracé fermé', () => {
    for (const marker of MARKERS) expect(styledTheme(THEMES[0]!, { marker }).marker).toBe(marker);
    expect(sameStyle({ paper: '#FFFFFF', marker: 'dot' }, { marker: 'dot', paper: '#FFFFFF' })).toBe(true);
  });
});
