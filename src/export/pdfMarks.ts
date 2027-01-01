/** Les marques de `shared/marks.ts`, en PDF vectoriel. L'écran a son pendant : `renderer/Marks.tsx`. */
import { appendBezierCurve, clip, closePath, degrees, endPath, lineTo, moveTo, popGraphicsState, pushGraphicsState } from 'pdf-lib';
import { imageAnchor, rectPath, type ImageMark, type Mark, type PathTextMark, type TextMark } from '../shared/marks';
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
  const image = context.images.get(mark.src);
  if (image === undefined) return;
  const { frame, page } = context;
  const x = frame.originX + mark.x * frame.scale, top = frame.originY - mark.y * frame.scale;
  const width = mark.width * frame.scale, height = mark.height * frame.scale;
  // Comme à l'écran : l'image couvre son cadre qui la rogne, ou y tient entière.
  const ratio = Math[mark.fit === 'contain' ? 'min' : 'max'](width / image.width, height / image.height), anchor = imageAnchor(mark.focus);
  const w = image.width * ratio, h = image.height * ratio;
  const r = Math.min((mark.radius ?? 0) * frame.scale, width / 2, height / 2), k = r * 0.4477, bottom = top - height, right = x + width;
  page.pushOperators(
    pushGraphicsState(), moveTo(x + r, top), lineTo(right - r, top), appendBezierCurve(right - k, top, right, top - k, right, top - r),
    lineTo(right, bottom + r), appendBezierCurve(right, bottom + k, right - k, bottom, right - r, bottom),
    lineTo(x + r, bottom), appendBezierCurve(x + k, bottom, x, bottom + k, x, bottom + r),
    lineTo(x, top - r), appendBezierCurve(x, top - k, x + k, top, x + r, top), closePath(), clip(), endPath(),
  );
  page.drawImage(image, { x: x + (width - w) * anchor.x, y: bottom + (height - h) * (1 - anchor.y), width: w, height: h, ...(mark.opacity === undefined ? {} : { opacity: mark.opacity }) });
  page.pushOperators(popGraphicsState());
  if (mark.stroke !== undefined) drawPath(context, rectPath(mark.x, mark.y, mark.width, mark.height, mark.radius), { stroke: mark.stroke, lineWidth: 1.5 });
}
