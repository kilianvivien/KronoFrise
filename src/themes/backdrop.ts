/**
 * Fonds de thème — DESIGN.md §21. Données pures : un fond est une liste de
 * marques vectorielles, donc il s'imprime comme il s'affiche. Il reste assez
 * discret pour que les libellés posés directement sur le papier se lisent.
 */
import type { BackdropId } from '../core/types';
import { markerPath, n, rectPath, type Mark } from '../shared/marks';
import { contrastRatio, mix, photoGrounds } from '../shared/palette';
import { resolveToken } from '../ui/tokenValues';
import type { Theme } from './index';

const DRAW: Record<BackdropId, (theme: Theme, width: number, height: number) => Mark[]> = {
  seyes, stars, meander, fibres, blocks, graticule, grid, dots, waves, rays, confetti, checker, dusk, stripes, scales, bricks, terrazzo, contours, mosaic,
};

export function backdrop(theme: Theme, width: number, height: number): Mark[] {
  const photo: Mark[] = theme.photo === undefined ? [] : [{ kind: 'image', x: 0, y: 0, width: n(width), height: n(height), ...theme.photo }];
  if (theme.backdrop === undefined) return photo;
  const marks = DRAW[theme.backdrop](theme, width, height);
  return [...photo, ...(theme.custom === true ? marks.map((mark) => press(theme, mark)) : marks)];
}

/** Aplats sur lesquels un libellé peut tomber, avec leur part d'encre. */
const AREAS: Partial<Record<BackdropId, number>> = { blocks: 0.16, waves: 0.16, rays: 0.16, checker: 0.12, dusk: 0.3, stripes: 0.14, terrazzo: 0.2, mosaic: 0.14 };
const STRONG = 2.4;

/**
 * Opacité d'un motif : elle monte jusqu'à ce qu'on a demandé, tant que l'encre
 * la plus pâle du papier s'y lit encore. Les thèmes d'origine, réglés à la
 * main, gardent la leur.
 */
function reach(theme: Theme, color: string, opacity: number): number {
  if (theme.custom !== true) return opacity;
  const papers = bare(theme), tone = resolveToken(color);
  // Une encre déjà trop proche du papier : ce n'est pas au motif de la sauver.
  const inks = [theme.axisInk, theme.rulerInkMinor].map(resolveToken).filter((ink) => papers.every((paper) => contrastRatio(ink, paper) >= 4.5));
  if (inks.length === 0) return opacity;
  const reads = (share: number): boolean => inks.every((ink) => papers.every((paper) => contrastRatio(ink, mix(paper, tone, share)) >= 4.5));
  const wanted = theme.strongPattern === true ? Math.min(opacity * STRONG, 0.9) : opacity;
  let best = 0;
  for (let share = 0; share <= wanted + 1e-9; share += wanted / 24) { if (!reads(share)) break; best = share; }
  // Arrondi vers le bas : un centième de trop suffirait à passer sous le seuil.
  return Math.floor(best * 100) / 100;
}
function press(theme: Theme, mark: Mark): Mark {
  if (mark.kind !== 'path' && mark.kind !== 'circle') return mark;
  const color = mark.fill ?? mark.stroke;
  return color === undefined || mark.opacity === undefined ? mark : { ...mark, opacity: reach(theme, color, mark.opacity) };
}

/** Le papier, du plus sombre au plus clair que peut le rendre une image placée derrière. */
function bare(theme: Theme): string[] {
  const paper = resolveToken(theme.paper);
  return theme.photo === undefined ? [paper] : photoGrounds(paper, theme.photo.opacity);
}

/** Les teintes sur lesquelles un texte posé à même le papier doit se lire. */
export function grounds(theme: Theme): string[] {
  const papers = bare(theme), area = theme.backdrop === undefined ? undefined : AREAS[theme.backdrop];
  if (area === undefined) return papers;
  const color = tone(theme), share = reach(theme, color, area);
  return [...papers, ...papers.map((paper) => mix(paper, resolveToken(color), share))];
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
      marks.push({ kind: 'path', d: `M ${n(x)} ${n(y - r)} L ${n(x + 0.9)} ${n(y - 0.9)} L ${n(x + r)} ${n(y)} L ${n(x + 0.9)} ${n(y + 0.9)} L ${n(x)} ${n(y + r)} L ${n(x - 0.9)} ${n(y + 0.9)} L ${n(x - r)} ${n(y)} L ${n(x - 0.9)} ${n(y - 0.9)} Z`, fill: color, opacity: 0.5 });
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

/* ---- janvier 2027 : motifs francs, pour les styles personnels (DESIGN.md §25) ---- */
const tone = (theme: Theme): string => theme.ornament ?? theme.axisInk;

/** Papier millimétré, ou calque d'architecte : carreaux fins, lignes fortes toutes les cinq. */
function grid(theme: Theme, width: number, height: number): Mark[] {
  let fine = '', strong = '';
  const line = (i: number, d: string): void => { if (i % 5 === 0) strong += d; else fine += d; };
  for (let i = 1; i * 16 < width; i++) line(i, `M ${i * 16} 0 V ${n(height)} `);
  for (let i = 1; i * 16 < height; i++) line(i, `M 0 ${i * 16} H ${n(width)} `);
  return [
    { kind: 'path', d: fine, stroke: tone(theme), width: 0.5, opacity: 0.22 },
    { kind: 'path', d: strong, stroke: tone(theme), width: 1, opacity: 0.32 },
  ].filter((mark) => mark.d !== '') as Mark[];
}

/** Trame d'imprimerie : des points en quinconce, qui grossissent vers le bas de la feuille. */
function dots(theme: Theme, width: number, height: number): Mark[] {
  // Un pas qui suit la feuille : une frise murale ne porte pas vingt mille points.
  const step = Math.max(22, Math.sqrt((width * height) / 1600));
  let d = '';
  for (let row = 0, y = step / 2; y < height; row++, y += step * 0.87) {
    const r = step * (0.06 + 0.2 * (y / height));
    for (let x = row % 2 === 0 ? step / 2 : step; x < width; x += step) d += `${markerPath('dot', x, y, r)} `;
  }
  return d === '' ? [] : [{ kind: 'path', d, fill: tone(theme), opacity: 0.2 }];
}

/** Trois houles pleines au pied de la feuille. */
function waves(theme: Theme, width: number, height: number): Mark[] {
  const swell = (level: number, length: number, lift: number, shift: number): string => {
    const top = height * level, count = Math.max(2, Math.round(width / length)), step = width / count;
    let d = `M 0 ${n(height)} L 0 ${n(top)}`;
    for (let i = 0; i < count; i++) {
      const way = (i + shift) % 2 === 0 ? -lift : lift;
      d += ` Q ${n((i + 0.5) * step)} ${n(top + way)} ${n((i + 1) * step)} ${n(top)}`;
    }
    return `${d} L ${n(width)} ${n(height)} Z`;
  };
  const lift = Math.min(26, height * 0.07);
  // Opacités choisies pour que leur superposition reste sous celle que `grounds` annonce.
  return [swell(0.5, 190, lift, 0), swell(0.66, 150, lift, 1), swell(0.82, 120, lift * 0.8, 0)]
    .map((d): Mark => ({ kind: 'path', d, fill: tone(theme), opacity: 0.055 }));
}

/** Un soleil au ras de la feuille : ses rayons l'occupent tout entière, sans en sortir. */
function rays(theme: Theme, width: number, height: number): Mark[] {
  const cx = width / 2, cy = height, count = 22;
  const edge = (angle: number): string => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const reach = Math.min(Math.abs(c) < 1e-9 ? Infinity : cx / Math.abs(c), s < 1e-9 ? Infinity : height / s);
    return `${n(cx + c * reach)} ${n(cy - s * reach)}`;
  };
  const corners: [number, string][] = [[Math.atan2(height, cx), `${n(width)} 0`], [Math.PI - Math.atan2(height, cx), '0 0']];
  let d = '';
  for (let i = 0; i < count; i += 2) {
    const from = (i * Math.PI) / count, to = ((i + 1) * Math.PI) / count;
    const between = corners.filter(([angle]) => angle > from && angle < to).map(([, point]) => ` L ${point}`).join('');
    d += `M ${n(cx)} ${n(cy)} L ${edge(from)}${between} L ${edge(to)} Z `;
  }
  return [{ kind: 'path', d, fill: tone(theme), opacity: 0.16 }];
}

/** Confettis : ronds, traits et triangles, dans la couleur du motif et dans l'encre. */
function confetti(theme: Theme, width: number, height: number): Mark[] {
  let bright = '', dark = '';
  tiles(width, height, 150, 11, (x, y, k) => {
    const r = 2.5 + k * 3.5, turn = k * Math.PI * 9, sort = Math.floor(k * 97) % 3;
    const point = (angle: number, length: number): string => `${n(x + Math.cos(angle) * length)} ${n(y + Math.sin(angle) * length)}`;
    if (x < 8 || y < 8 || x > width - 8 || y > height - 8) return;
    const d = sort === 0 ? markerPath('dot', x, y, r * 0.7)
      : sort === 1 ? `M ${point(turn, r)} L ${point(turn + 2.1, r)} L ${point(turn + 4.2, r)} Z`
      : `M ${point(turn, r * 1.3)} L ${point(turn + 0.5, r * 1.3)} L ${point(turn + Math.PI, r * 1.3)} L ${point(turn + Math.PI + 0.5, r * 1.3)} Z`;
    if (k > 0.3) bright += `${d} `; else dark += `${d} `;
  });
  return [
    { kind: 'path', d: bright, fill: tone(theme), opacity: 0.32 },
    { kind: 'path', d: dark, fill: theme.axisInk, opacity: 0.12 },
  ].filter((mark) => mark.d !== '') as Mark[];
}

function checker(theme: Theme, width: number, height: number): Mark[] {
  const size = Math.max(32, Math.sqrt((width * height) / 700));
  let d = '';
  for (let row = 0; row * size < height; row++) for (let column = row % 2; column * size < width; column += 2)
    d += `${rectPath(column * size, row * size, Math.min(size, width - column * size), Math.min(size, height - row * size))} `;
  return [{ kind: 'path', d, fill: tone(theme), opacity: 0.12 }];
}

/** Un dégradé par paliers, chaque voile couvrant jusqu'en bas : ni raccord, ni nuancier propre au PDF. */
function dusk(theme: Theme, width: number, height: number): Mark[] {
  const steps = 32, paper = resolveToken(theme.paper), deep = mix(paper, resolveToken(tone(theme)), reach(theme, tone(theme), AREAS.dusk!));
  return Array.from({ length: steps }, (_, i): Mark => {
    const y = ((i + 1) * height) / (steps + 1);
    return { kind: 'path', d: rectPath(0, y, width, height - y), fill: mix(paper, deep, (i + 1) / steps) };
  });
}

/** Un chapiteau : de larges bandes en biais, rognées au bord de la feuille. */
function stripes(theme: Theme, width: number, height: number): Mark[] {
  const step = Math.max(36, Math.sqrt((width * height) / 500));
  let d = '';
  // Une bande est la part de la feuille où x + y tient entre deux bornes.
  const corner = (sum: number): { top: string; side: string } => ({
    top: sum <= width ? `${n(sum)} 0` : `${n(width)} ${n(sum - width)}`,
    side: sum <= height ? `0 ${n(sum)}` : `${n(sum - height)} ${n(height)}`,
  });
  for (let from = 0; from < width + height; from += step * 2) {
    const to = Math.min(from + step, width + height), a = corner(from), b = corner(to);
    const right = from < width && to > width ? ` L ${n(width)} 0` : '', left = from < height && to > height ? ` L 0 ${n(height)}` : '';
    d += `M ${a.side} L ${a.top}${right} L ${b.top} L ${b.side}${left} Z `;
  }
  return [{ kind: 'path', d, fill: tone(theme), opacity: 0.14 }];
}

/** Écailles de vague japonaises : des arcs emboîtés, rangée après rangée. */
function scales(theme: Theme, width: number, height: number): Mark[] {
  const r = Math.max(26, Math.sqrt((width * height) / 900)), rise = r / 2;
  let d = '';
  for (let row = 0, y = height; y > r; row++, y -= rise) {
    for (let x = row % 2 === 0 ? r : r * 2; x + r <= width + 0.5; x += r * 2) for (const share of [1, 0.66, 0.33]) {
      const s = r * share;
      // Chaque écaille ne montre que ce que la rangée de devant laisse voir.
      const c = Math.cos(Math.PI / 6) * s, h = Math.sin(Math.PI / 6) * s;
      d += `M ${n(x - c)} ${n(y - h)} A ${n(s)} ${n(s)} 0 0 1 ${n(x + c)} ${n(y - h)} `;
    }
  }
  return d === '' ? [] : [{ kind: 'path', d, stroke: tone(theme), width: 1.1, opacity: 0.3 }];
}

function bricks(theme: Theme, width: number, height: number): Mark[] {
  const h = Math.max(20, Math.sqrt((width * height) / 1800)), w = h * 2.6;
  let beds = '', joints = '', worn = '';
  for (let row = 0; row * h < height; row++) {
    const y = row * h, bottom = Math.min(height, y + h), random = scatter(row * 7919 + 5);
    if (row > 0) beds += `M 0 ${n(y)} H ${n(width)} `;
    for (let x = row % 2 === 0 ? w : w / 2; x < width; x += w) {
      joints += `M ${n(x)} ${n(y)} V ${n(bottom)} `;
      if (random() > 0.84 && x + w < width) worn += `${rectPath(x + 2, y + 2, w - 4, bottom - y - 4 > 0 ? bottom - y - 4 : 1)} `;
    }
  }
  return [
    { kind: 'path', d: worn, fill: tone(theme), opacity: 0.1 },
    { kind: 'path', d: beds + joints, stroke: tone(theme), width: 1, opacity: 0.28 },
  ].filter((mark) => mark.d !== '') as Mark[];
}

/** Éclats de pierre, taillés au hasard : cinq ou six pans chacun. */
function terrazzo(theme: Theme, width: number, height: number): Mark[] {
  let bright = '', dark = '';
  tiles(width, height, 130, 7, (x, y, k) => {
    const size = 5 + k * 11, sides = 5 + (Math.floor(k * 53) % 2), random = scatter(Math.floor(k * 1e6) + 3);
    if (x < size * 1.3 || y < size * 1.3 || x > width - size * 1.3 || y > height - size * 1.3) return;
    const points = Array.from({ length: sides }, (_, i) => {
      const angle = ((i + random() * 0.6) * Math.PI * 2) / sides, reach = size * (0.6 + random() * 0.6);
      return `${n(x + Math.cos(angle) * reach)} ${n(y + Math.sin(angle) * reach * 0.75)}`;
    });
    const d = `M ${points.join(' L ')} Z `;
    if (k > 0.35) bright += d; else dark += d;
  });
  return [
    { kind: 'path', d: bright, fill: tone(theme), opacity: 0.2 },
    { kind: 'path', d: dark, fill: theme.axisInk, opacity: 0.1 },
  ].filter((mark) => mark.d !== '') as Mark[];
}

/** Courbes de niveau autour de trois sommets, comme sur une carte de randonnée. */
function contours(theme: Theme, width: number, height: number): Mark[] {
  const peaks = [[0.2, 0.3, 0.9], [0.72, 0.62, 1.2], [0.95, 0.1, 0.7]] as const, reach = Math.min(width, height);
  const gap = Math.max(13, reach / 26);
  let fine = '', strong = '';
  peaks.forEach(([px, py, size], peak) => {
    const cx = width * px, cy = height * py, rings = Math.floor((reach * 0.5 * size) / gap);
    for (let ring = 1; ring <= rings; ring++) {
      let d = '', pen = false;
      for (let i = 0; i <= 72; i++) {
        const angle = (i * Math.PI) / 36;
        const wave = 1 + 0.16 * Math.sin(angle * 3 + peak * 2 + ring * 0.12) + 0.09 * Math.sin(angle * 5 - peak + ring * 0.2);
        const x = cx + Math.cos(angle) * ring * gap * wave * 1.35, y = cy + Math.sin(angle) * ring * gap * wave;
        // Le trait se lève au bord de la feuille : le PDF n'y rogne rien.
        const inside = x >= 0 && y >= 0 && x <= width && y <= height;
        if (inside) d += `${pen ? 'L' : 'M'} ${n(x)} ${n(y)} `;
        pen = inside;
      }
      if (ring % 4 === 0) strong += d; else fine += d;
    }
  });
  return [
    { kind: 'path', d: fine, stroke: tone(theme), width: 0.8, opacity: 0.28, round: true },
    { kind: 'path', d: strong, stroke: tone(theme), width: 1.5, opacity: 0.36, round: true },
  ].filter((mark) => mark.d !== '') as Mark[];
}

/** Carreaux de faïence : quatre pétales et un losange par carreau. */
function mosaic(theme: Theme, width: number, height: number): Mark[] {
  const size = Math.max(48, Math.sqrt((width * height) / 330)), columns = Math.ceil(width / size), rows = Math.ceil(height / size);
  // Les carreaux se resserrent un peu pour finir juste au bord.
  const a = width / columns, b = height / rows;
  let petals = '', seams = '';
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const x = column * a, y = row * b, cx = x + a / 2, cy = y + b / 2;
    for (const [ex, ey] of [[x, y], [x + a, y], [x + a, y + b], [x, y + b]] as const) {
      const qx = (cx + ex) / 2, qy = (cy + ey) / 2, dx = (ex - cx) * 0.22, dy = (ey - cy) * 0.22;
      petals += `M ${n(cx + (ex - cx) * 0.14)} ${n(cy + (ey - cy) * 0.14)} Q ${n(qx - dy)} ${n(qy + dx)} ${n(cx + (ex - cx) * 0.86)} ${n(cy + (ey - cy) * 0.86)} Q ${n(qx + dy)} ${n(qy - dx)} ${n(cx + (ex - cx) * 0.14)} ${n(cy + (ey - cy) * 0.14)} Z `;
    }
    for (const [ex, ey] of [[cx, y], [x + a, cy], [cx, y + b], [x, cy]] as const) {
      const ix = ex + (cx - ex) * 0.3, iy = ey + (cy - ey) * 0.3, half = ex === cx ? a * 0.13 : b * 0.13;
      petals += ex === cx ? `M ${n(ex - half)} ${n(ey)} L ${n(ix)} ${n(iy)} L ${n(ex + half)} ${n(ey)} Z ` : `M ${n(ex)} ${n(ey - half)} L ${n(ix)} ${n(iy)} L ${n(ex)} ${n(ey + half)} Z `;
    }
  }
  for (let column = 1; column < columns; column++) seams += `M ${n(column * a)} 0 V ${n(height)} `;
  for (let row = 1; row < rows; row++) seams += `M 0 ${n(row * b)} H ${n(width)} `;
  return [
    { kind: 'path', d: petals, fill: tone(theme), opacity: 0.14 },
    { kind: 'path', d: seams, stroke: tone(theme), width: 0.8, opacity: 0.22 },
  ].filter((mark) => mark.d !== '') as Mark[];
}
