/**
 * Teintes d'une image — DESIGN.md §26. Une teinte est une matrice de couleurs :
 * le SVG la confie à `feColorMatrix`, le PDF l'applique aux pixels avant de les
 * incorporer. La même matrice des deux côtés, donc la même image.
 */
import type { ImageTint } from '../core/types';
import type { ImageMark } from './marks';
import { channels } from './palette';

const LIGHT = [0.2126, 0.7152, 0.0722] as const;
const SEPIA = [[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]] as const;

/** Trois lignes (rouge, vert, bleu) de quatre nombres : trois poids et un décalage, de 0 à 1. */
export function tintMatrix(tint: ImageTint, inks: readonly [string, string]): number[][] {
  if (tint === 'gray') return [0, 1, 2].map(() => [...LIGHT, 0]);
  if (tint === 'sepia') return SEPIA.map((row) => [...row, 0]);
  // Deux encres : l'ombre prend la plus sombre, la lumière la plus claire.
  const tones = inks.map(channels), weight = (tone: readonly number[]): number => LIGHT.reduce((sum, share, i) => sum + share * tone[i]!, 0);
  const [dark, light] = weight(tones[0]!) <= weight(tones[1]!) ? [tones[0]!, tones[1]!] : [tones[1]!, tones[0]!];
  // Une couleur d'élément est à mi-chemin du blanc : assombrie, elle rend les ombres.
  const deep = dark.map((value) => value * 0.55);
  return [0, 1, 2].map((i) => [...LIGHT.map((share) => round(share * (light[i]! - deep[i]!))), round(deep[i]!)]);
}
const round = (value: number): number => Math.round(value * 1e4) / 1e4;

/** Les vingt nombres qu'attend `feColorMatrix`. */
export function svgMatrix(rows: readonly (readonly number[])[]): string {
  return [...rows.map(([r, g, b, shift]) => `${r} ${g} ${b} 0 ${shift}`), '0 0 0 1 0'].join(' ');
}

/** Nom d'une image une fois teintée : deux éléments de même teinte partagent la même. */
export function imageKey({ src, tint, inks }: Pick<ImageMark, 'src' | 'tint' | 'inks'>): string {
  return tint === undefined ? src : `${tint}|${tint === 'duo' ? (inks ?? []).join() : ''}|${src}`;
}
