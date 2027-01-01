/**
 * Du document au film : les cellulos, puis le peintre.
 *
 * Comme en animation traditionnelle, chaque élément est peint une seule fois
 * sur sa feuille transparente — par le rendu partagé, le même que l'écran et
 * les exports — puis les feuilles sont recomposées à chaque image. Rien n'est
 * redessiné pour le film : ce qui bouge, c'est la caméra et l'ordre d'arrivée.
 */
import { chronological, itemStart } from '../core/document';
import { formatDate, formatYear, toFractionalYear } from '../core/dates';
import { itemDatesText } from '../core/search';
import type { ItemImage, KronoDocument } from '../core/types';
import { imageAnchor } from '../shared/marks';
import { exportFigure, exportScene, figureWidth, loadImage } from '../export/render';
import { themeFontRules } from '../export/fonts';
import { fitInsets } from '../layout/fit';
import { itemBoxes } from '../layout/scene';
import { makeScale } from '../layout/scale';
import type { Measurer } from '../layout/measure';
import { figureToSvgString, marksToSvgString, renderToSvgString } from '../renderer/renderToSvgString';
import { themeColors } from '../renderer/themeColors';
import { faceById } from '../shared/faces';
import type { Theme } from '../themes';
import { documentTheme } from '../themes/style';
import { backdrop } from '../themes/backdrop';
import { resolveToken } from '../ui/tokenValues';
import type { Box } from '../figures';
import { buildScore, type FilmFrame, type FilmScore, type FilmStyle, type FilmSubject } from './score';

export const SHAPES = { wide: { width: 1920, height: 1080 }, square: { width: 1080, height: 1080 }, tall: { width: 1080, height: 1920 } } as const;
export type FilmShape = keyof typeof SHAPES;
export interface FilmSettings { style: FilmStyle; pace: number; title: boolean; captions: boolean; shape: FilmShape; /** plus petit côté, en pixels */ side: number }

interface Cel { image: CanvasImageSource; box: Box }
interface Actor { id: string; under: Cel | null; over: Cel | null; box: Box; wipe: boolean; round: boolean; color: string; label: string; dates: string; description: string; picture: HTMLImageElement | null; focus: ItemImage['focus'] }
export interface Film { width: number; height: number; score: FilmScore; paint(context: CanvasRenderingContext2D, time: number): void }

/** Côté maximal d'un cellulo : au-delà, des navigateurs rendent une image vide. */
const MAX_SIDE = 8000;
const MAX_AREA = 36_000_000;

/** Taille de l'image, en nombres pairs : les codecs vidéo l'exigent. */
export function frameSize(shape: FilmShape, side: number): { width: number; height: number } {
  const { width, height } = SHAPES[shape], ratio = side / Math.min(width, height);
  return { width: Math.round((width * ratio) / 2) * 2, height: Math.round((height * ratio) / 2) * 2 };
}

/** La frise seule, telle que la partition la connaît. Pure, donc testable. */
export function filmSubject(doc: KronoDocument, shape: FilmShape, measurer?: Measurer) {
  const options = measurer ? { measurer } : {};
  const from = toFractionalYear(doc.axis.start), to = toFractionalYear(doc.axis.end);
  const order = chronological(doc.items);
  const listed = (boxes: ReadonlyMap<string, Box>): FilmSubject['items'] => order.flatMap((item) => {
    const box = boxes.get(item.id);
    return box ? [{ id: item.id, box, time: toFractionalYear(itemStart(item)) }] : [];
  });
  if (doc.figure !== undefined) {
    const figure = exportFigure(doc, doc.figure, { ...options, width: figureWidth(doc.figure, shape !== 'wide') });
    const subject: FilmSubject = { width: figure.width, height: figure.height, items: listed(new Map(figure.items.map((item) => [item.id, item.box]))), from, to, pointAt: (time) => figure.pointAt(time) };
    return { subject, figure, scene: null };
  }
  // Une image haute reçoit une frise plus étroite, donc plus haute : elle remplit mieux le cadre.
  const width = { wide: 1280, square: 900, tall: 660 }[shape], scene = exportScene(doc, { ...options, width }), scale = makeScale(doc.axis, width, 0, 1, fitInsets(doc, width, measurer));
  const subject: FilmSubject = { width, height: scene.height, items: listed(itemBoxes(scene)), from, to, pointAt: (time) => ({ x: scale.timeToX(time), y: scene.baselineY }) };
  return { subject, figure: null, scene };
}

export async function makeFilm(doc: KronoDocument, settings: FilmSettings, measurer: Measurer, signal?: AbortSignal): Promise<Film> {
  const theme = documentTheme(doc), frame = frameSize(settings.shape, settings.side);
  const { subject, figure, scene } = filmSubject(doc, settings.shape, measurer);
  const captionHeight = settings.captions ? Math.round(frame.height * (settings.shape === 'wide' ? 0.17 : 0.16)) : 0;
  const stage = { width: frame.width, height: frame.height - captionHeight };
  const score = buildScore(subject, { style: settings.style, pace: settings.pace, title: settings.title, captions: settings.captions, aspect: stage.width / stage.height });

  // Le cadrage le plus serré décide de la définition des cellulos.
  let tight = Infinity;
  for (let t = 0; t <= score.duration; t += 0.25) tight = Math.min(tight, score.frameAt(t).view.width);
  const sharp = stage.width / tight;

  const font = await themeFontRules(theme);
  const draw = (layer: 'base' | 'under' | 'over', id?: string): string => {
    const only = { layer, ...(id === undefined ? {} : { id }) };
    return figure ? figureToSvgString({ figure, title: '', theme, transparent: true, only }, font) : renderToSvgString({ scene: scene, title: '', theme, transparent: true, only }, font);
  };
  const bounds = measureLayers(figure ? figureToSvgString({ figure, title: '', theme, transparent: true }) : renderToSvgString({ scene: scene, title: '', theme, transparent: true }));
  const cel = async (svg: string, box: Box): Promise<Cel> => {
    const density = Math.min(sharp, MAX_SIDE / box.width, MAX_SIDE / box.height, Math.sqrt(MAX_AREA / (box.width * box.height)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(box.width * density)); canvas.height = Math.max(1, Math.ceil(box.height * density));
    const cropped = svg.replace(/^<svg([^>]*?) width="[^"]*" height="[^"]*" viewBox="[^"]*"/, `<svg$1 width="${canvas.width}" height="${canvas.height}" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" preserveAspectRatio="none"`);
    const image = await svgImage(cropped);
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { image: canvas, box };
  };

  const items = new Map(doc.items.map((item) => [item.id, item])), actors: Actor[] = new Array<Actor>(subject.items.length);
  const base = await cel(draw('base'), { x: 0, y: 0, width: subject.width, height: subject.height });
  // Par petits paquets : le navigateur décode en parallèle sans qu'on empile des centaines d'images.
  for (let i = 0; i < subject.items.length; i += 6) {
    signal?.throwIfAborted();
    await Promise.all(subject.items.slice(i, i + 6).map(async ({ id, box }, offset) => {
      const item = items.get(id)!, under = bounds.under.get(id), over = bounds.over.get(id);
      actors[i + offset] = {
        id, box, wipe: item.kind === 'period' && figure === null, round: item.kind === 'period' && (doc.figure === 'dial' || doc.figure === 'spiral'), color: themeColors(item.color, theme).base,
        under: under ? await cel(draw('under', id), under) : null, over: over ? await cel(draw('over', id), over) : null,
        label: item.label, dates: itemDatesText(item), description: item.description?.trim() ?? '',
        picture: item.image ? await loadImage(item.image.src).catch(() => null) : null, focus: item.image?.focus,
      };
    }));
  }
  // Le papier ne bouge pas : la caméra survole une table.
  const sheet = (theme.backdrop ?? theme.photo) === undefined ? null : await svgImage(paperSvg(theme, frame.width / frame.height));
  const family = resolveToken(faceById(theme.face).family), titleFamily = resolveToken(faceById(theme.titleFace ?? theme.face).family);
  await Promise.all([`400 32px ${family}`, `600 32px ${family}`, `600 32px ${titleFamily}`].map((font) => document.fonts.load(font).catch(() => [])));
  signal?.throwIfAborted();

  const painter = new Painter({ doc, theme, family, titleFamily, frame, stage, captionHeight, base, actors, sheet, captions: settings.captions });
  return { ...frame, score, paint: (context, time) => painter.paint(context, score.frameAt(time), time / score.duration) };
}

function paperSvg(theme: Theme, aspect: number): string {
  const width = aspect >= 1 ? 1280 : 720, height = Math.round(width / aspect);
  return marksToSvgString(backdrop(theme, width, height), width, height);
}

async function svgImage(svg: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try { const image = await loadImage(url); await image.decode().catch(() => {}); return image; } finally { URL.revokeObjectURL(url); }
}

/** L'emprise réelle de chaque élément, mesurée par le navigateur sur le dessin complet. */
function measureLayers(svg: string): { under: Map<string, Box>; over: Map<string, Box> } {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden;pointer-events:none';
  host.setAttribute('aria-hidden', 'true'); host.innerHTML = svg;
  document.body.append(host);
  const read = (attribute: string): Map<string, Box> => new Map([...host.querySelectorAll<SVGGElement>(`[${attribute}]`)].flatMap((group) => {
    const { x, y, width, height } = group.getBBox(), pad = 18;
    return width === 0 && height === 0 ? [] : [[group.getAttribute(attribute)!, { x: x - pad, y: y - pad, width: width + pad * 2, height: height + pad * 2 }] as const];
  }));
  try { return { under: read('data-under'), over: read('data-item-id') }; } finally { host.remove(); }
}

interface PainterInput {
  doc: KronoDocument; theme: Theme; family: string; titleFamily: string; frame: { width: number; height: number }; stage: { width: number; height: number };
  captionHeight: number; base: Cel; actors: Actor[]; sheet: HTMLImageElement | null; captions: boolean;
}

/** Compose une image du film. Ne garde aucun état : on peut sauter à n'importe quel instant. */
class Painter {
  readonly input: PainterInput;
  readonly paper: string; readonly ink: string; readonly muted: string; readonly line: string; readonly accent: string;
  /** unité typographique : un centième du petit côté */
  readonly u: number;
  constructor(input: PainterInput) {
    this.input = input;
    const { theme, frame } = input;
    this.paper = resolveToken(theme.paper); this.ink = resolveToken(theme.axisInk); this.muted = resolveToken(theme.rulerInk); this.line = resolveToken(theme.paperLine);
    this.accent = theme.monochrome === true ? this.ink : resolveToken(theme.ornament ?? 'var(--accent)');
    this.u = Math.min(frame.width, frame.height) / 100;
  }

  paint(context: CanvasRenderingContext2D, frame: FilmFrame, progress: number): void {
    context.setTransform(1, 0, 0, 1, 0, 0); context.globalAlpha = 1;
    context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high';
    this.table(context);
    if (frame.title < 1) this.stage(context, frame);
    if (this.input.captionHeight > 0 && frame.title < 1) this.caption(context, frame, progress);
    if (frame.title > 0) { context.globalAlpha = frame.title; this.table(context); this.card(context, frame.opening); }
    context.globalAlpha = 1;
  }

  private table(context: CanvasRenderingContext2D): void {
    const { frame, sheet } = this.input;
    context.fillStyle = this.paper; context.fillRect(0, 0, frame.width, frame.height);
    if (sheet) context.drawImage(sheet, 0, 0, frame.width, frame.height);
  }

  private stage(context: CanvasRenderingContext2D, { view, appear, caption, point, clock }: FilmFrame): void {
    const { stage, base, actors } = this.input, scale = stage.width / view.width;
    const put = ({ image, box }: Cel): void => context.drawImage(image, (box.x - view.x) * scale, (box.y - view.y) * scale, box.width * scale, box.height * scale);
    context.save();
    context.beginPath(); context.rect(0, 0, stage.width, stage.height); context.clip();
    put(base);
    const enter = (actor: Actor, share: number, draw: () => void): void => {
      if (share >= 1) { draw(); return; }
      context.save();
      const x = (actor.box.x + actor.box.width / 2 - view.x) * scale, y = (actor.box.y + actor.box.height / 2 - view.y) * scale;
      if (actor.wipe) {
        // Une période se trace de son début vers sa fin.
        const left = (actor.box.x - 8 - view.x) * scale, wide = (actor.box.width + 16) * scale;
        const reach = actor.over ? Math.max(wide, (actor.over.box.x + actor.over.box.width - view.x) * scale - left) : wide;
        context.beginPath(); context.rect(left - reach * 0.5, 0, reach * 0.5 + reach * share, stage.height); context.clip();
        context.globalAlpha = Math.min(1, share * 2);
      } else {
        const size = 0.9 + 0.1 * share;
        context.globalAlpha = share; context.translate(x, y + (1 - share) * 14 * scale); context.scale(size, size); context.translate(-x, -y);
      }
      draw(); context.restore();
    };
    for (const actor of actors) { const share = appear.get(actor.id); if (share !== undefined && actor.under) enter(actor, share, () => { context.globalAlpha = Math.min(context.globalAlpha, share); put(actor.under!); }); }
    context.globalAlpha = 1;
    for (const actor of actors) { const share = appear.get(actor.id); if (share !== undefined && actor.over) enter(actor, share, () => put(actor.over!)); }
    const current = caption ? actors[caption.index] : undefined;
    // Un arc n'a pas de cadre à lui : la légende et la caméra suffisent à le désigner.
    if (current && caption && !current.round) {
      const { box } = current, gap = 5;
      context.globalAlpha = caption.opacity * (appear.get(current.id) ?? 0) ** 6; context.strokeStyle = this.accent; context.lineWidth = Math.max(2, this.u * 0.28);
      context.beginPath(); context.roundRect((box.x - gap - view.x) * scale, (box.y - gap - view.y) * scale, (box.width + gap * 2) * scale, (box.height + gap * 2) * scale, 9 * scale); context.stroke();
      context.globalAlpha = 1;
    }
    if (point && clock !== null) {
      const x = (point.x - view.x) * scale, y = (point.y - view.y) * scale;
      context.fillStyle = this.accent; context.globalAlpha = 0.22; context.beginPath(); context.arc(x, y, this.u * 2.2, 0, Math.PI * 2); context.fill();
      context.globalAlpha = 1; context.beginPath(); context.arc(x, y, this.u, 0, Math.PI * 2); context.fill();
      context.strokeStyle = this.paper; context.lineWidth = this.u * 0.3; context.stroke();
      if (!this.input.captions) this.text(context, this.year(clock), this.u * 4, this.u * 9, this.u * 6, true, this.ink);
    }
    context.restore();
  }

  private year(time: number): string {
    const span = toFractionalYear(this.input.doc.axis.end) - toFractionalYear(this.input.doc.axis.start), year = Math.floor(time);
    // Sur une longue durée, une année défilant chiffre par chiffre serait illisible.
    const step = span > 100_000 ? 1000 : span > 5000 ? 100 : span > 1200 ? 10 : 1;
    if (span < 4) return formatDate({ year, month: Math.min(12, Math.floor((time - year) * 12) + 1) });
    return formatYear(Math.round(year / step) * step);
  }

  private font(size: number, bold: boolean | 'title'): string { return `${bold ? 600 : 400} ${size}px ${bold === 'title' ? this.input.titleFamily : this.input.family}`; }
  private text(context: CanvasRenderingContext2D, value: string, x: number, y: number, size: number, bold: boolean | 'title', color: string, align: CanvasTextAlign = 'left'): void {
    context.font = this.font(size, bold); context.fillStyle = color; context.textAlign = align; context.textBaseline = 'alphabetic'; context.fillText(value, x, y);
  }
  private lines(context: CanvasRenderingContext2D, value: string, size: number, bold: boolean | 'title', width: number, count: number): string[] {
    context.font = this.font(size, bold);
    const words = value.split(/\s+/).filter((word) => word !== ''), lines: string[] = [];
    let line = '';
    const cut = (text: string): string => { let end = text.length; while (end > 1 && context.measureText(`${text.slice(0, end)}…`).width > width) end--; return `${text.slice(0, end).trimEnd()}…`; };
    for (let i = 0; i < words.length; i++) {
      const next = line === '' ? words[i]! : `${line} ${words[i]!}`;
      if (context.measureText(next).width <= width) { line = next; continue; }
      if (lines.length === count - 1) return [...lines, cut(`${line} ${words.slice(i).join(' ')}`.trim())];
      if (line !== '') lines.push(line);
      line = context.measureText(words[i]!).width > width ? cut(words[i]!) : words[i]!;
    }
    return line === '' ? lines : [...lines, line].slice(0, count);
  }

  /** Le bandeau du bas : ce que dirait la voix de l'enseignant. */
  private caption(context: CanvasRenderingContext2D, { caption, clock }: FilmFrame, progress: number): void {
    const { stage, captionHeight, actors, frame } = this.input, { u } = this, top = stage.height, pad = u * 5;
    context.globalAlpha = 0.9; context.fillStyle = this.paper; context.fillRect(0, top, frame.width, captionHeight); context.globalAlpha = 1;
    context.fillStyle = this.line; context.fillRect(0, top, frame.width, Math.max(1, u * 0.18));
    context.fillStyle = this.accent; context.fillRect(0, top, frame.width * clamp(progress), Math.max(2, u * 0.32));
    let right = frame.width - pad;
    if (clock !== null) {
      const size = u * 6.4, value = this.year(clock);
      this.text(context, value, right, top + captionHeight / 2 + size * 0.36, size, true, this.ink, 'right');
      right -= context.measureText(value).width + pad * 0.7;
    }
    if (!caption) return;
    const actor = actors[caption.index]!, rise = (1 - caption.opacity) * u * 1.2;
    context.globalAlpha = caption.opacity;
    let left = pad;
    if (actor.picture) {
      const side = captionHeight * 0.68, y = top + (captionHeight - side) / 2 + rise, { naturalWidth: w, naturalHeight: h } = actor.picture, crop = Math.min(w, h), anchor = imageAnchor(actor.focus);
      context.save(); context.beginPath(); context.roundRect(left, y, side, side, u); context.clip();
      context.drawImage(actor.picture, (w - crop) * anchor.x, (h - crop) * anchor.y, crop, crop, left, y, side, side); context.restore();
      left += side + u * 2.6;
    } else { context.fillStyle = actor.color; context.beginPath(); context.roundRect(left, top + captionHeight * 0.22 + rise, u * 0.8, captionHeight * 0.56, u * 0.4); context.fill(); left += u * 2.8; }
    const width = right - left, size = u * 3.7, small = u * 2.35;
    const label = this.lines(context, actor.label, size, true, width, 1), text = this.lines(context, actor.description, small, false, width, 2);
    const block = size + small * 1.45 + text.length * small * 1.35;
    let y = top + (captionHeight - block) / 2 + size * 0.86 + rise;
    this.text(context, label[0] ?? '', left, y, size, true, this.ink);
    y += small * 1.45; this.text(context, actor.dates, left, y, small, false, this.muted);
    for (const line of text) { y += small * 1.35; this.text(context, line, left, y, small, false, this.ink); }
    context.globalAlpha = 1;
  }

  /** Le carton d'ouverture : le titre, et un axe qui se trace. */
  private card(context: CanvasRenderingContext2D, opening: number): void {
    const { doc, frame } = this.input, { u } = this, alpha = context.globalAlpha, width = frame.width * 0.78, cx = frame.width / 2;
    let size = u * 10, lines = this.lines(context, doc.meta.title, size, 'title', width, 3);
    if (lines.length > 2) { size = u * 7.6; lines = this.lines(context, doc.meta.title, size, 'title', width, 3); }
    const under = [doc.titleBlock?.subtitle, doc.meta.author].filter((line): line is string => line !== undefined && line.trim() !== '');
    let y = frame.height / 2 - (lines.length * size * 1.15 + u * 9 + under.length * u * 4.6) / 2 + size;
    context.globalAlpha = alpha * clamp(opening * 2);
    for (const line of lines) { this.text(context, line, cx, y, size, 'title', this.ink, 'center'); y += size * 1.15; }
    y += u * 1.5;
    const reach = (width * 0.62 * opening) / 2, marks = 9;
    context.strokeStyle = this.ink; context.lineCap = 'round'; context.lineWidth = u * 0.4;
    context.beginPath(); context.moveTo(cx - reach, y); context.lineTo(cx + reach, y);
    for (let i = 0; i < marks; i++) { const x = cx + ((i / (marks - 1)) * 2 - 1) * width * 0.31; if (Math.abs(x - cx) <= reach) { context.moveTo(x, y); context.lineTo(x, y + u * (i % 2 === 0 ? 1.6 : 0.9)); } }
    context.stroke();
    context.globalAlpha = alpha * clamp(opening * 2 - 1);
    this.text(context, `${formatDate(doc.axis.start)} – ${formatDate(doc.axis.end)}`, cx, y + u * 6, u * 3, true, this.accent, 'center');
    y += u * 11;
    for (const line of under) { this.text(context, this.lines(context, line, u * 2.9, false, width, 1)[0] ?? '', cx, y, u * 2.9, false, this.muted, 'center'); y += u * 4.4; }
  }
}
const clamp = (value: number): number => Math.max(0, Math.min(1, value));
