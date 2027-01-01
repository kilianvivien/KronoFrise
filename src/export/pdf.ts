/**
 * Export PDF vectoriel — le produit phare de M3 (PLAN.md §3.6).
 *
 * La chaîne est celle de l'écran : `layout(document)` → `SceneGraph` → dessin.
 * Aucune capture d'image, aucun dessin propre à l'export ; le texte reste du
 * texte. Une frise plus large que la page se découpe en feuilles qui se
 * recouvrent de 10 mm, avec repères de coupe et numéro de page
 * (docs/format.md §9).
 */
import { PDFDocument, rgb, type PDFFont, type PDFImage } from 'pdf-lib';
import { loadFace } from './fonts';
import { layout } from '../layout/layout';
import { fitInsets } from '../layout/fit';
import { makeScale } from '../layout/scale';
import type { Measurer } from '../layout/measure';
import type { FigureId, ImageTint, KronoDocument } from '../core/types';
import type { Figure } from '../figures';
import { exportFigure, figureWidth, loadImage } from './render';
import type { Theme } from '../themes';
import { documentTheme } from '../themes/style';
import { themeColors } from '../renderer/themeColors';
import { imageKey, tintMatrix } from '../shared/tint';
import { FS_CAPTION } from '../renderer/style';
import { resolveToken, toRgb01 } from '../ui/tokenValues';
import { EXPORT } from '../ui/strings';
import { drawScene, toPdfText, type PdfContext } from './pdfScene';
import { drawMarks } from './pdfMarks';
import { backdrop } from '../themes/backdrop';
import { MARGIN, OVERLAP, pageDimensions, paginate, PT_PER_PX, sceneHeightFor, sceneWidthFor, type PaperOptions } from './paper';

export interface PdfOptions extends PaperOptions {
  /** fiche élève : les masques deviennent des lignes à compléter */
  worksheet?: boolean;
  /** ajoute le corrigé (la même frise sans masques) à la suite */
  answerKey?: boolean;
  measurer?: Measurer;
  /** nombre de pages visé en frise murale */
  pages?: number;
}

/** Repères d'assemblage : ciseaux et pointillés dans la zone de recouvrement. */
const CUT_DASH = [3, 3];

export async function exportPdf(doc: KronoDocument, options: PdfOptions): Promise<Uint8Array> {
  if (doc.figure !== undefined && !(options.wall && doc.figure === 'median')) return exportFigurePdf(doc, doc.figure, options);
  const theme = documentTheme(doc);
  const wanted = options.wall ? Math.max(1, Math.round(options.pages ?? 2)) : 1;
  const sceneWidth = sceneWidthFor(options, wanted);
  const sceneHeight = sceneHeightFor(options);

  const insets = fitInsets(doc, sceneWidth, options.measurer);
  const scale = makeScale(doc.axis, sceneWidth, 0, 1, insets);
  const build = (worksheet: boolean) => layout(doc, scale, {
    ...(options.measurer ? { measurer: options.measurer } : {}),
    height: sceneHeight,
    ...(worksheet ? { worksheet: true } : {}),
  });
  const scene = build(options.worksheet === true);
  // Le corrigé, c'est la même scène sans masques (docs/format.md §5) : il suit
  // la fiche dans le même fichier, prêt à imprimer en recto/verso.
  const answerKey = options.answerKey === true && options.worksheet === true ? build(false) : undefined;

  // L'axe central s'étire comme la frise : c'est la seule figure qui se répartit sur plusieurs feuilles.
  const stretch = (worksheet: boolean): Figure | undefined => doc.figure === 'median' ? exportFigure(doc, 'median', { ...options, width: sceneWidth, worksheet }) : undefined;
  const wallFigure = stretch(options.worksheet === true), wallKey = answerKey === undefined ? undefined : stretch(false);
  const sheet = paginate(scene.width, wallFigure?.height ?? scene.height, options);
  const pdf = await newPdf(doc);
  const { font, bold, title } = await embedFace(pdf, theme);
  const images = await embedImages(pdf, imagesOf(doc));

  const scenes: { scene: typeof scene; figure?: Figure | undefined; caption?: string }[] = [
    { scene, figure: wallFigure },
    ...(answerKey === undefined ? [] : [{ scene: answerKey, figure: wallKey, caption: EXPORT.answerKeyPage }]),
  ];
  for (const { scene: current, figure, caption } of scenes) for (const sheetPage of sheet.pages) {
    const page = pdf.addPage([sheet.width, sheet.height]);
    // Le papier du thème couvre toute la page : ce que l'on voyait, imprimé.
    const paper = toRgb01(theme.paper);
    page.drawRectangle({ x: 0, y: 0, width: sheet.width, height: sheet.height, color: rgb(paper.r, paper.g, paper.b) });

    const context: PdfContext = {
      page,
      frame: {
        originX: MARGIN - sheetPage.offsetX,
        originY: sheet.height - MARGIN,
        scale: sheet.scale,
      },
      font, bold, title, theme, images,
    };
    drawMarks(context, backdrop(theme, figure?.width ?? current.width, figure?.height ?? current.height));
    if (figure) drawFigure(context, figure); else drawScene(context, current);
    coverMargins(page, sheet.width, sheet.height, paper);
    if (caption !== undefined) {
      const ink = toRgb01('var(--ink-muted)');
      page.drawText(toPdfText(caption), {
        x: MARGIN, y: MARGIN / 2, size: FS_CAPTION, font: bold, color: rgb(ink.r, ink.g, ink.b),
      });
    }
    if (sheet.pages.length > 1) drawAssembly(page, sheet.width, sheet.height, sheetPage.overlapLeft, sheetPage.overlapRight);
    if (sheet.pages.length > 1) {
      const label = toPdfText(EXPORT.assembly(sheetPage.index + 1, sheet.pages.length));
      const size = FS_CAPTION;
      const ink = toRgb01('var(--ink-faint)');
      page.drawText(label, {
        x: sheet.width - MARGIN - font.widthOfTextAtSize(label, size),
        y: MARGIN / 2,
        size, font, color: rgb(ink.r, ink.g, ink.b),
      });
    }
  }
  return pdf.save();
}

async function newPdf(doc: KronoDocument): Promise<PDFDocument> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(doc.meta.title);
  if (doc.meta.author !== undefined) pdf.setAuthor(doc.meta.author);
  pdf.setCreator('KronoFrise');
  return pdf;
}

async function embedFace(pdf: PDFDocument, theme: Theme): Promise<{ font: PDFFont; bold: PDFFont; title: PDFFont }> {
  // Police réellement incorporée : les 14 polices standard sont en WinAnsi et
  // n'ont pas « ᵉ » (docs/spec-gaps.md §8). `subset` ne garde que les glyphes
  // employés, si bien qu'une frise n'emporte que quelques kilo-octets.
  // fontkit et la fonte se chargent à part, en parallèle : ils ne servent qu'ici.
  // La fonte du thème, la même qu'à l'écran : c'est tout l'objet de la
  // seconde facette de M4 (ajout 2) — un Parchemin imprimé en Garamond.
  const [{ default: fontkit }, face] = await Promise.all([import('@pdf-lib/fontkit'), loadFace(theme.face)]);
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(face.regular, { subset: true });
  const bold = await pdf.embedFont(face.semibold, { subset: true });
  const own = theme.titleFace === undefined || theme.titleFace === theme.face ? undefined : await loadFace(theme.titleFace);
  const title = own === undefined ? bold : await pdf.embedFont(own.semibold, { subset: true });
  return { font, bold, title };
}

/** Les images de la frise, avec la teinte que chacune demande au dessin. */
function imagesOf(doc: KronoDocument): TintedImage[] {
  const theme = documentTheme(doc), paper = resolveToken(theme.paper);
  return [
    ...(theme.photo === undefined ? [] : [theme.photo]),
    ...doc.items.flatMap(({ image, color }) => image === undefined ? [] : [{ src: image.src, tint: image.tint, inks: [themeColors(color, theme).base, paper] as const }]),
  ];
}

function drawFigure(context: PdfContext, figure: Figure): void {
  drawMarks(context, figure.base);
  for (const item of figure.items) drawMarks(context, item.under);
  for (const item of figure.items) drawMarks(context, item.over);
}

/** Une figure tient sur une feuille : entière, centrée, à la plus grande échelle possible. */
async function exportFigurePdf(doc: KronoDocument, id: FigureId, options: PdfOptions): Promise<Uint8Array> {
  const theme = documentTheme(doc), pdf = await newPdf(doc), page = pageDimensions(options.size, options.orientation);
  const { font, bold, title } = await embedFace(pdf, theme), images = await embedImages(pdf, imagesOf(doc));
  const versions = [{ worksheet: options.worksheet === true, caption: undefined as string | undefined }];
  if (options.answerKey === true && options.worksheet === true) versions.push({ worksheet: false, caption: EXPORT.answerKeyPage });
  for (const { worksheet, caption } of versions) {
    const figure = exportFigure(doc, id, { ...options, width: figureWidth(id, options.orientation === 'portrait'), worksheet });
    const sheet = pdf.addPage([page.width, page.height]), paper = toRgb01(theme.paper), room = { width: page.width - 2 * MARGIN, height: page.height - 2 * MARGIN };
    sheet.drawRectangle({ x: 0, y: 0, width: page.width, height: page.height, color: rgb(paper.r, paper.g, paper.b) });
    // Le motif du papier couvre la feuille ; la figure s'y pose.
    const whole: PdfContext = { page: sheet, font, bold, title, theme, images, frame: { originX: 0, originY: page.height, scale: PT_PER_PX } };
    drawMarks(whole, backdrop(theme, page.width / PT_PER_PX, page.height / PT_PER_PX));
    const scale = Math.min(room.width / figure.width, room.height / figure.height);
    drawFigure({ ...whole, frame: { originX: (page.width - figure.width * scale) / 2, originY: page.height - (page.height - figure.height * scale) / 2, scale } }, figure);
    if (caption !== undefined) {
      const ink = toRgb01(theme.rulerInk);
      sheet.drawText(toPdfText(caption), { x: MARGIN, y: MARGIN / 2, size: FS_CAPTION, font: bold, color: rgb(ink.r, ink.g, ink.b) });
    }
  }
  return pdf.save();
}

/**
 * Le dessin déborde des marges quand la scène est découpée : on repeint les
 * marges avec le papier plutôt que de découper, ce qui garde tout vectoriel.
 */
function coverMargins(page: ReturnType<PDFDocument['addPage']>, width: number, height: number, paper: { r: number; g: number; b: number }): void {
  const fill = rgb(paper.r, paper.g, paper.b);
  const bands = [
    { x: 0, y: 0, width, height: MARGIN },
    { x: 0, y: height - MARGIN, width, height: MARGIN },
    { x: 0, y: 0, width: MARGIN, height },
    { x: width - MARGIN, y: 0, width: MARGIN, height },
  ];
  for (const band of bands) page.drawRectangle({ ...band, color: fill });
}

/** Traits de coupe dans la zone de recouvrement, plus une paire de ciseaux. */
function drawAssembly(page: ReturnType<PDFDocument['addPage']>, width: number, height: number, left: boolean, right: boolean): void {
  const ink = toRgb01('var(--ink-faint)');
  const color = rgb(ink.r, ink.g, ink.b);
  if (left) {
    page.drawLine({ start: { x: MARGIN + OVERLAP, y: MARGIN / 2 }, end: { x: MARGIN + OVERLAP, y: height - MARGIN / 2 }, thickness: 0.5, color, dashArray: CUT_DASH });
    page.drawCircle({ x: MARGIN + OVERLAP, y: height - MARGIN / 2, size: 2, borderColor: color, borderWidth: 0.5 });
  }
  if (right) {
    page.drawLine({ start: { x: width - MARGIN - OVERLAP, y: MARGIN / 2 }, end: { x: width - MARGIN - OVERLAP, y: height - MARGIN / 2 }, thickness: 0.5, color, dashArray: CUT_DASH });
    page.drawCircle({ x: width - MARGIN - OVERLAP, y: height - MARGIN / 2, size: 2, borderColor: color, borderWidth: 0.5 });
  }
}

type TintedImage = { src: string; tint?: ImageTint | undefined; inks?: readonly [string, string] | undefined };
/** Les images du document sont des data URL ; une image illisible est ignorée. */
export async function embedImages(pdf: PDFDocument, sources: readonly (string | TintedImage)[]): Promise<Map<string, PDFImage>> {
  const images = new Map<string, PDFImage>();
  for (const entry of sources) {
    const { src, tint, inks } = typeof entry === 'string' ? { src: entry } as TintedImage : entry;
    const key = imageKey({ src, ...(tint === undefined ? {} : { tint }), ...(inks === undefined ? {} : { inks }) });
    if (images.has(key)) continue;
    try {
      const source = tint === undefined ? src : await tintImage(src, tintMatrix(tint, inks ?? ['#000000', '#FFFFFF']));
      const jpeg = source.startsWith('data:image/jpeg') || source.startsWith('data:image/jpg');
      const png = source.startsWith('data:image/png');
      if (!jpeg && !png) continue;
      images.set(key, jpeg ? await pdf.embedJpg(source) : await pdf.embedPng(source));
    } catch { /* une image abîmée n'empêche pas d'imprimer la frise */ }
  }
  return images;
}

/** Le PDF n'a pas de filtre : la teinte se fixe dans les pixels. Sans navigateur (tests, scripts), l'image garde ses couleurs. */
async function tintImage(src: string, rows: readonly (readonly number[])[]): Promise<string> {
  if (typeof document === 'undefined') return src;
  const image = await loadImage(src), canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context) return src;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height), { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
    for (let c = 0; c < 3; c++) { const row = rows[c]!; data[i + c] = row[0]! * r + row[1]! * g + row[2]! * b + row[3]! * 255; }
  }
  context.putImageData(pixels, 0, 0);
  return src.startsWith('data:image/png') ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9);
}
