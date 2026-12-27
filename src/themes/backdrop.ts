/**
 * Fonds de thème — DESIGN.md §21. Données pures : un fond est une liste de
 * marques vectorielles, donc il s'imprime comme il s'affiche. Il reste assez
 * discret pour que les libellés posés directement sur le papier se lisent.
 */
import { n, rectPath, type Mark } from '../shared/marks';
import type { Theme } from './index';

export type BackdropId = 'seyes' | 'stars' | 'meander' | 'fibres' | 'blocks' | 'graticule';

export function backdrop(theme: Theme, width: number, height: number): Mark[] {
  switch (theme.backdrop) {
    case undefined: return [];
    case 'seyes': return seyes(theme, width, height);
    case 'stars': return stars(theme, width, height);
    case 'meander': return meander(theme, width, height);
    case 'fibres': return fibres(theme, width, height);
    case 'blocks': return blocks(theme, width, height);
    case 'graticule': return graticule(theme, width, height);
  }
}

/** Réglure Seyès : interlignes fins, ligne forte toutes les quatre, marge rouge. */
function seyes(theme: Theme, width: number, height: number): Mark[] {
  let fine = '', strong = '', columns = '';
  for (let i = 1; i * 8 < height; i++) {
    if (i % 4 === 0) strong += `M 0 ${i * 8} H ${n(width)} `; else fine += `M 0 ${i * 8} H ${n(width)} `;
  }
  for (let x = 32; x < width; x += 32) columns += `M ${x} 0 V ${n(height)} `;
  return [
    { kind: 'path', d: fine, stroke: theme.paperLine, width: 0.5, opacity: 0.45 },
    { kind: 'path', d: columns, stroke: theme.paperLine, width: 0.5, opacity: 0.6 },
    { kind: 'path', d: strong, stroke: theme.paperLine, width: 0.9, opacity: 0.9 },
    { kind: 'path', d: `M 14 0 V ${n(height)}`, stroke: theme.ornament ?? theme.paperLine, width: 1, opacity: 0.8 },
  ].filter((mark) => mark.d !== '') as Mark[];
}

/** Suite pseudo-aléatoire fixe : le même ciel à l'écran, au PDF et en film. */
function scatter(seed: number): () => number {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
}

/** Le motif se répète par carreaux : agrandir la feuille ne déplace pas les étoiles. */
function tiles(width: number, height: number, size: number, perTile: number, draw: (x: number, y: number, k: number) => void): void {
  for (let row = 0; row * size < height; row++) for (let column = 0; column * size < width; column++) {
    const random = scatter(row * 7919 + column * 104729 + 17);
    for (let i = 0; i < perTile; i++) {
      const x = (column + random()) * size, y = (row + random()) * size, k = random();
      if (x < width && y < height) draw(x, y, k);
    }
  }
}

function stars(theme: Theme, width: number, height: number): Mark[] {
  const marks: Mark[] = [];
  const color = theme.ornament ?? theme.axisInk;
  tiles(width, height, 160, 9, (x, y, k) => {
    if (k > 0.94) {
      const r = 4;
      marks.push({ kind: 'path', d: `M ${n(x)} ${n(y - r)} L ${n(x + 0.9)} ${n(y - 0.9)} L ${n(x + r)} ${n(y)} L ${n(x + 0.9)} ${n(y + 0.9)} L ${n(x)} ${n(y + r)} L ${n(x - 0.9)} ${n(y + 0.9)} L ${n(x - r)} ${n(y)} L ${n(x - 0.9)} ${n(y - 0.9)} Z`, fill: color, opacity: 0.7 });
    } else marks.push({ kind: 'circle', x: n(x), y: n(y), r: n(0.5 + k * 0.8), fill: color, opacity: n(0.12 + k * 0.28) });
  });
  return marks;
}

/** Une frise grecque en haut et en bas, comme sur le col d'un vase. */
function meander(theme: Theme, width: number, height: number): Mark[] {
  const step = 16, color = theme.ornament ?? theme.axisInk;
  const count = Math.ceil(width / step);
  const band = (y: number, up: 1 | -1): string => {
    let d = `M 0 ${n(y)}`;
    for (let i = 0; i < count; i++) {
      const x = i * step;
      d += ` H ${x + 2} V ${n(y - 8 * up)} H ${x + 12} V ${n(y - 2.5 * up)} H ${x + 7} V ${n(y - 5 * up)} M ${x + 2} ${n(y)} H ${x + step}`;
    }
    return d;
  };
  return [
    { kind: 'path', d: band(12, 1), stroke: color, width: 1.4, opacity: 0.55 },
    { kind: 'path', d: band(height - 12, -1), stroke: color, width: 1.4, opacity: 0.55 },
  ];
}

/** Les fibres du papier kraft : de courts traits, à peine plus sombres. */
function fibres(theme: Theme, width: number, height: number): Mark[] {
  let dark = '', light = '';
  tiles(width, height, 120, 14, (x, y, k) => {
    const angle = k * Math.PI * 7, length = 3 + k * 6;
    const stroke = `M ${n(x)} ${n(y)} l ${n(Math.cos(angle) * length)} ${n(Math.sin(angle) * length)} `;
    if (k > 0.5) dark += stroke; else light += stroke;
  });
  return [
    { kind: 'path', d: dark, stroke: theme.rulerInkMinor, width: 0.7, opacity: 0.22 },
    { kind: 'path', d: light, stroke: theme.ornament ?? theme.paperLine, width: 0.8, opacity: 0.5 },
  ].filter((mark) => mark.d !== '') as Mark[];
}

/** Affiche moderniste : un disque et une diagonale, tenus loin du texte par leur pâleur. */
function blocks(theme: Theme, width: number, height: number): Mark[] {
  const r = Math.min(width, height) * 0.38, color = theme.ornament ?? theme.paperLine;
  // Tout reste dans la feuille : le PDF n'a pas de bord qui rognerait.
  return [
    { kind: 'circle', x: n(width - r - 18), y: n(r + 18), r: n(r), fill: color, opacity: 0.16 },
    { kind: 'path', d: `M 0 ${n(height)} L 0 ${n(height * 0.62)} L ${n(height * 0.38)} ${n(height)} Z`, fill: theme.axisInk, opacity: 0.07 },
    { kind: 'path', d: rectPath(0, 0, width, 5), fill: theme.axisInk },
  ];
}

/** Parallèles, méridiens, et une rose des vents dans l'angle. */
function graticule(theme: Theme, width: number, height: number): Mark[] {
  let lines = '';
  for (let x = 60; x < width; x += 60) lines += `M ${x} 0 V ${n(height)} `;
  for (let y = 60; y < height; y += 60) lines += `M 0 ${y} H ${n(width)} `;
  const color = theme.ornament ?? theme.axisInk, cx = width - 46, cy = 46, r = 26;
  const petal = (angle: number, length: number, wide: number): string => {
    const p = (a: number, l: number): string => `${n(cx + Math.cos(a) * l)} ${n(cy + Math.sin(a) * l)}`;
    return `M ${p(angle, length)} L ${p(angle + Math.PI / 4, wide)} L ${p(angle, 0)} L ${p(angle - Math.PI / 4, wide)} Z `;
  };
  const marks: Mark[] = [];
  if (lines !== '') marks.push({ kind: 'path', d: lines, stroke: theme.paperLine, width: 0.8, opacity: 0.8 });
  if (width > 240 && height > 160) marks.push(
    { kind: 'circle', x: n(cx), y: n(cy), r: r * 0.62, stroke: color, width: 0.8, opacity: 0.35 },
    { kind: 'path', d: [0, 1, 2, 3].map((i) => petal((i * Math.PI) / 2, r, 6)).join(''), fill: color, opacity: 0.32 },
    { kind: 'path', d: [0, 1, 2, 3].map((i) => petal(Math.PI / 4 + (i * Math.PI) / 2, r * 0.6, 4)).join(''), fill: color, opacity: 0.18 },
  );
  return marks;
}
