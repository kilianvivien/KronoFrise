/** Les marques de `shared/marks.ts`, en PDF vectoriel. L'écran a son pendant : `renderer/Marks.tsx`. */
import { appendBezierCurve, clip, closePath, degrees, endPath, lineTo, moveTo, popGraphicsState, pushGraphicsState, type PDFOperator } from 'pdf-lib';
import { imageAnchor, imageOutline, rectPath, type ImageMark, type Mark, type PathTextMark, type TextMark } from '../shared/marks';
import { PRINT_EDGE, PRINT_WHITE } from '../shared/palette';
import { imageKey } from '../shared/tint';
import { color, drawCircle, drawPath, toPdfText, type PdfContext } from './pdfScene';

export function drawMarks(context: PdfContext, marks: readonly Mark[]): void {
  for (const mark of marks) {
    if (mark.kind === 'path') drawPath(context, mark.d, {
      ...(mark.fill === undefined ? {} : { fill: mark.fill }), ...(mark.stroke === undefined ? {} : { stroke: mark.stroke }),
      ...(mark.width === undefined ? {} : { lineWidth: mark.width }), ...(mark.dash ? { dash: mark.dash } : {}),
      ...(mark.opacity === undefined ? {} : { opacity: mark.opacity }),
      ...(mark.round === true ? { round: true } : {}),
    });
    else if (mark.kind === 'circle') drawCircle(context, mark.x, mark.y, mark.r, {
      ...(mark.fill === undefined ? {} : { fill: mark.fill }), ...(mark.stroke === undefined ? {} : { stroke: mark.stroke, lineWidth: mark.width ?? 1 }),
      ...(mark.opacity === undefined ? {} : { opacity: mark.opacity }),
    });
    else if (mark.kind === 'text') drawTextMark(context, mark);
    else if (mark.kind === 'pathText') drawPathText(context, mark);
    else drawImageMark(context, mark);
  }
}

function place(context: PdfContext, text: string, px: number, py: number, angle: number, mark: { size: number; color: string; bold?: boolean; title?: boolean; opacity?: number }): void {
  const { frame } = context;
  context.page.drawText(text, {
    x: frame.originX + px * frame.scale, y: frame.originY - py * frame.scale,
    size: mark.size * frame.scale, font: fontOf(context, mark), color: color(mark.color),
    // Le PDF tourne dans l'autre sens que le SVG.
    rotate: degrees((-angle * 180) / Math.PI), ...(mark.opacity === undefined ? {} : { opacity: mark.opacity }),
  });
}

function fontOf(context: PdfContext, mark: { bold?: boolean; title?: boolean }): PdfContext['font'] {
  return mark.title ? context.title : mark.bold ? context.bold : context.font;
}

function widthOf(context: PdfContext, text: string, mark: { size: number; bold?: boolean; title?: boolean }): number {
  return fontOf(context, mark).widthOfTextAtSize(text, mark.size);
}

function drawTextMark(context: PdfContext, mark: TextMark): void {
  const text = toPdfText(mark.text), angle = ((mark.rotate ?? 0) * Math.PI) / 180;
  const width = widthOf(context, text, mark);
  const shift = mark.anchor === 'middle' ? width / 2 : mark.anchor === 'end' ? width : 0;
  place(context, text, mark.x - Math.cos(angle) * shift, mark.y - Math.sin(angle) * shift, angle, mark);
}

/** Lettre à lettre : le PDF n'a pas de texte sur un chemin. Les lettres restent dans l'ordre du mot. */
function drawPathText(context: PdfContext, mark: PathTextMark): void {
  const { points } = mark;
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]));
  const total = lengths.at(-1) ?? 0;
  if (total === 0) return;
  const at = (s: number): { x: number; y: number; angle: number } => {
    let i = 1;
    while (i < points.length - 1 && lengths[i]! < s) i++;
    const from = points[i - 1]!, to = points[i]!, share = (s - lengths[i - 1]!) / Math.max(lengths[i]! - lengths[i - 1]!, 1e-6);
    return { x: from[0] + (to[0] - from[0]) * share, y: from[1] + (to[1] - from[1]) * share, angle: Math.atan2(to[1] - from[1], to[0] - from[0]) };
  };
  const letters = [...toPdfText(mark.text)], widths = letters.map((letter) => widthOf(context, letter, mark));
  let s = (total - widths.reduce((sum, width) => sum + width, 0)) / 2;
  letters.forEach((letter, index) => {
    // Chaque lettre est tangente en son milieu, puis reculée de sa demi-chasse.
    const half = widths[index]! / 2, { x, y, angle } = at(s + half);
    place(context, letter, x - Math.cos(angle) * half, y - Math.sin(angle) * half, angle, mark);
    s += half * 2;
  });
}

function drawImageMark(context: PdfContext, mark: ImageMark): void {
  if (mark.mat !== undefined) drawPath(context, rectPath(mark.mat.x, mark.mat.y, mark.mat.width, mark.mat.height, 1.5), { fill: PRINT_WHITE, stroke: PRINT_EDGE, lineWidth: 0.75 });
  const image = context.images.get(imageKey(mark));
  if (image === undefined) return;
  const { frame, page } = context;
  const x = frame.originX + mark.x * frame.scale, top = frame.originY - mark.y * frame.scale;
  const width = mark.width * frame.scale, height = mark.height * frame.scale;
  // Comme à l'écran : l'image couvre son cadre qui la rogne, ou y tient entière.
  const ratio = Math[mark.fit === 'contain' ? 'min' : 'max'](width / image.width, height / image.height), anchor = imageAnchor(mark.focus);
  const w = image.width * ratio, h = image.height * ratio;
  const bottom = top - height;
  page.pushOperators(pushGraphicsState(), ...outlineOperators(imageOutline(mark), (px, py) => [frame.originX + px * frame.scale, frame.originY - py * frame.scale]), clip(), endPath());
  page.drawImage(image, { x: x + (width - w) * anchor.x, y: bottom + (height - h) * (1 - anchor.y), width: w, height: h, ...(mark.opacity === undefined ? {} : { opacity: mark.opacity }) });
  page.pushOperators(popGraphicsState());
  if (mark.stroke !== undefined) drawPath(context, imageOutline(mark), { stroke: mark.stroke, lineWidth: 1.5 });
}

/**
 * pdf-lib sait remplir un tracé SVG, pas s'en servir pour découper. Nos
 * contours n'emploient que M, L, H, V, Z et des arcs droits : on les traduit,
 * un arc devenant une courbe par quart de tour.
 */
function outlineOperators(d: string, at: (x: number, y: number) => [number, number]): PDFOperator[] {
  const out: PDFOperator[] = [];
  let x = 0, y = 0;
  const go = (nx: number, ny: number, pen = lineTo): void => { x = nx; y = ny; out.push(pen(...at(x, y))); };
  for (const [, letter, rest] of d.matchAll(/([MLHVAZ])([^MLHVAZ]*)/g)) {
    const v = (rest!.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    if (letter === 'M') go(v[0]!, v[1]!, moveTo);
    else if (letter === 'L') go(v[0]!, v[1]!);
    else if (letter === 'H') go(v[0]!, y);
    else if (letter === 'V') go(x, v[0]!);
    else if (letter === 'Z') out.push(closePath());
    else {
      const [rx0, ry0, , large, sweep, ex, ey] = v as [number, number, number, number, number, number, number];
      if (rx0 === 0 || ry0 === 0 || (ex === x && ey === y)) { go(ex, ey); continue; }
      // Dans le repère où l'ellipse est un cercle de rayon 1.
      const hx = (x - ex) / 2 / rx0, hy = (y - ey) / 2 / ry0, half = Math.hypot(hx, hy), grow = Math.max(1, half);
      const rx = rx0 * grow, ry = ry0 * grow, lift = Math.sqrt(Math.max(0, 1 / (half / grow) ** 2 - 1)) * (large === sweep ? -1 : 1);
      const ux = hx / grow, uy = hy / grow, cx = lift * uy, cy = -lift * ux;
      const from = Math.atan2(uy - cy, ux - cx), mx = (x + ex) / 2 + cx * rx, my = (y + ey) / 2 + cy * ry;
      let turn = Math.atan2(-uy - cy, -ux - cx) - from;
      if (sweep === 1 && turn < 0) turn += Math.PI * 2; else if (sweep === 0 && turn > 0) turn -= Math.PI * 2;
      const parts = Math.max(1, Math.ceil(Math.abs(turn) / (Math.PI / 2) - 1e-6)), step = turn / parts, k = (4 / 3) * Math.tan(step / 4);
      for (let i = 0; i < parts; i++) {
        const a = from + step * i, b = a + step;
        const p = (px: number, py: number): [number, number] => at(mx + px * rx, my + py * ry);
        out.push(appendBezierCurve(
          ...p(Math.cos(a) - k * Math.sin(a), Math.sin(a) + k * Math.cos(a)),
          ...p(Math.cos(b) + k * Math.sin(b), Math.sin(b) - k * Math.cos(b)), ...p(Math.cos(b), Math.sin(b))));
      }
      x = ex; y = ey;
    }
  }
  return out;
}
