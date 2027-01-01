/**
 * Polices incorporées aux exports — PLAN.md M4 (ajout 2), validé par Kilian
 * le 31 août 2026 avec l'ajout de `@pdf-lib/fontkit` à la liste fermée de
 * §8.4.
 *
 * Pourquoi : les 14 polices standard d'un PDF sont encodées en WinAnsi, qui
 * ne contient pas « ᵉ » (U+1D49). « XVIIᵉ siècle » s'imprimait « XVIIe »
 * (docs/spec-gaps.md §8). Une police réellement incorporée règle la question.
 *
 * Le fichier est un **sous-ensemble** d'Inter (SIL OFL 1.1, voir
 * `assets/fonts/Inter-OFL.txt`) réduit au répertoire dont l'application a
 * besoin : français complet, ordinaux, ponctuation, espaces insécables —
 * 49 Ko par graisse au lieu de 300. `pdf-lib` le réduit encore à l'embarquer,
 * puisqu'il n'y met que les glyphes réellement employés.
 *
 * Inter, et pas une autre : ses chasses tiennent dans les boîtes que
 * `layout/measure.ts` a réservées avec les métriques de SF Pro Text
 * (`fonts.test.ts` le vérifie sur les quatre fixtures). Une police plus large
 * ferait déborder les libellés à l'impression sans rien changer à l'écran —
 * le défaut de docs/spec-gaps.md §12.7, mais visible seulement sur papier.
 */
import { faceById, type FaceId } from '../shared/faces';

interface FaceFiles { regular: string; bold: string; family: string }

/**
 * Chaque fonte vit dans son propre morceau, chargé à la demande : exporter
 * une frise du thème Manuel ne télécharge ni Garamond ni Caveat. Les trois
 * pesaient ensemble un demi-mégaoctet dans un seul morceau.
 */
const FILES: Record<FaceId, () => Promise<{ default: FaceFiles }>> = {
  ui: () => import('./fontFiles/ui'),
  garamond: () => import('./fontFiles/garamond'),
  craie: () => import('./fontFiles/craie'),
  affiche: () => import('./fontFiles/affiche'),
  ronde: () => import('./fontFiles/ronde'),
  machine: () => import('./fontFiles/machine'),
  gothique: () => import('./fontFiles/gothique'),
};

function decode(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Les fichiers d'une fonte, en octets (pour le PDF) et en data URL (pour le
 * SVG).
 *
 * La fonte d'interface n'a pas de fichier à l'écran — c'est celle du système.
 * Inter la remplace **à l'impression seulement**, parce que ses chasses
 * tiennent dans les boîtes mesurées avec les métriques de SF Pro
 * (`fonts.test.ts`). Les fontes de thème, elles, sont les mêmes à l'écran et
 * sur le papier : la table de `layout/faceMetrics.ts` est relevée dans ces
 * fichiers.
 */
export interface EmbeddedFace {
  family: string;
  /** graisse 400/500 — libellés, dates, graduations */
  regular: Uint8Array;
  /** graisse 600 — libellés de période, en-têtes */
  semibold: Uint8Array;
  regularUrl: string;
  semiboldUrl: string;
}

export async function loadFace(face: FaceId = 'ui'): Promise<EmbeddedFace> {
  const { default: files } = await FILES[face]();
  return {
    family: files.family,
    regular: decode(files.regular),
    semibold: decode(files.bold),
    regularUrl: files.regular,
    semiboldUrl: files.bold,
  };
}

/**
 * Règle `@font-face` autonome pour un SVG exporté : la police y voyage en
 * data URL, si bien que le fichier s'ouvre correctement sur une machine qui ne
 * l'a pas. Rien n'est incorporé pour la fonte d'interface — le SVG doit alors
 * suivre la police du système, comme à l'écran, et rien n'est chargé.
 */
/** Les règles des fontes qu'un thème emploie : celle de la frise, et celle du titre s'il en a une. */
export async function themeFontRules(theme: { face: FaceId; titleFace?: FaceId }): Promise<string> {
  const faces = new Set([theme.face, theme.titleFace ?? theme.face]);
  return (await Promise.all([...faces].map(faceFontRule))).join('');
}

export async function faceFontRule(face: FaceId): Promise<string> {
  if (faceById(face).table === undefined) return '';
  const { default: files } = await FILES[face]();
  return [400, 600].map((weight) => `@font-face{font-family:'${files.family}';font-style:normal;`
    + `font-weight:${weight === 400 ? '400 500' : '600 700'};`
    + `src:url(${weight === 400 ? files.regular : files.bold}) format('truetype');}`).join('');
}
