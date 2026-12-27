/**
 * Cartes à réviser — PLAN-v2.md §5.15.
 *
 * L'élément au recto, sa date au verso. Les versos sont en miroir : imprimées
 * en recto/verso avec retournement sur le bord long, les deux faces d'une
 * carte coïncident. Comme la planche d'étiquettes, ce n'est pas une frise :
 * elle est dessinée ici (docs/format.md §9).
 */
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { chronological } from '../core/document';
import { itemDatesText } from '../core/search';
import type { Item, KronoDocument } from '../core/types';
import { resolveBase } from '../shared/palette';
import { toRgb01 } from '../ui/tokenValues';
import { EXPORT } from '../ui/strings';
import { loadFace } from './fonts';
import { cardBox, COLUMNS, PAGE_HEIGHT, PAGE_WIDTH, type CardBox, type CardsPerSheet } from './cardLayout';
import { MARGIN, mm } from './paper';
import { embedImages } from './pdf';
import { toPdfText } from './pdfScene';

const PADDING = mm(6);
const LEADING = 1.25;

export async function exportCards(doc: KronoDocument, { perSheet }: { perSheet: CardsPerSheet }): Promise<Uint8Array> {
  const items = chronological(doc.items);
  const pdf = await PDFDocument.create();
  pdf.setTitle(EXPORT.cardsTitle(doc.meta.title));
  pdf.setCreator('KronoFrise');
  const [{ default: fontkit }, face] = await Promise.all([import('@pdf-lib/fontkit'), loadFace('ui')]);
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(face.regular, { subset: true });
  const bold = await pdf.embedFont(face.semibold, { subset: true });
  const images = await embedImages(pdf, items.flatMap((item) => item.image === undefined ? [] : [item.image.src]));

  for (let first = 0; first < items.length; first += perSheet) {
    const sheet = items.slice(first, first + perSheet);
    const front = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    const back = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    sheet.forEach((item, index) => {
      drawFront(front, cardBox(index, perSheet, 'front'), item, bold, item.image === undefined ? undefined : images.get(item.image.src));
      drawBack(back, cardBox(index, perSheet, 'back'), item, font, bold);
    });
    // Au recto seulement : au verso, le moindre décalage d'imprimante les doublerait.
    drawCuts(front, sheet.length, perSheet);
  }
  return pdf.save();
}

function drawFront(page: PDFPage, box: CardBox, item: Item, bold: PDFFont, image: PDFImage | undefined): void {
  const accent = color(resolveBase(item.color));
  page.drawRectangle({ x: box.x + PADDING, y: box.y + PADDING, width: box.width - PADDING * 2, height: 2, color: accent });
  let textBox = { ...box, y: box.y + 4, height: box.height - 4 };
  if (image !== undefined) {
    const available = box.height * 0.5;
    const { width, height } = image.scaleToFit(box.width - PADDING * 2, available);
    page.drawImage(image, { x: box.x + (box.width - width) / 2, y: box.y + box.height - PADDING - height, width, height });
    textBox = { ...textBox, height: box.height - PADDING - available - 4 };
  }
  drawCentered(page, textBox, [fitText(item.label, bold, box.width - PADDING * 2, textBox.height - PADDING * 2, 17)], 'var(--ink)');
}

function drawBack(page: PDFPage, box: CardBox, item: Item, font: PDFFont, bold: PDFFont): void {
  const width = box.width - PADDING * 2, height = box.height - PADDING * 2;
  // Une période se coupe à son tiret, jamais au milieu d'une date.
  const text = itemDatesText(item).split(' – ').map((date) => date.replace(/ /g, '\u00A0')).join(' – ');
  const dates = fitText(text, bold, width, height * 0.4, 20);
  const description = item.description?.trim() ?? '';
  const block = description === '' ? [] : [fitText(description, font, width, height - blockHeight(dates) - 6, 9.5)];
  drawCentered(page, box, [dates, ...block], 'var(--ink)');
}

interface TextBlock { lines: string[]; size: number; font: PDFFont }

function blockHeight({ lines, size }: TextBlock): number {
  return lines.length * size * LEADING;
}

/** Réduit le corps, puis coupe avec « … » : un texte ne sort jamais de sa carte. */
function fitText(text: string, font: PDFFont, width: number, height: number, largest: number): TextBlock {
  const safe = toPdfText(text);
  const smallest = Math.min(8, largest);
  // La largeur est proportionnelle au corps : chaque mot n'est mesuré qu'une fois.
  const known = new Map<string, number>();
  const unit = (part: string): number => {
    let value = known.get(part);
    if (value === undefined) known.set(part, value = font.widthOfTextAtSize(part, 1));
    return value;
  };
  for (let size = largest; ; size = Math.max(smallest, size - 1)) {
    const lines = wrapText(safe, width / size, unit);
    if (lines.length * size * LEADING <= height) return { lines, size, font };
    if (size === smallest) {
      const kept = lines.slice(0, Math.max(1, Math.floor(height / (size * LEADING))));
      let last = kept.at(-1)!;
      while (last !== '' && font.widthOfTextAtSize(`${last}…`, size) > width) last = last.slice(0, -1);
      return { lines: [...kept.slice(0, -1), `${last.trimEnd()}…`], size, font };
    }
  }
}

/** Retour à la ligne aux espaces ordinaires ; un mot plus large que la carte est coupé. */
export function wrapText(text: string, width: number, measure: (part: string) => number): string[] {
  const lines: string[] = [];
  const space = measure(' ');
  for (const paragraph of text.split(/\r?\n/)) {
    let line = '', used = 0;
    const put = (part: string, gap: string): void => {
      const size = measure(part), between = gap === '' ? 0 : space;
      if (line !== '' && used + between + size > width) { lines.push(line); line = part; used = size; }
      else { line += (line === '' ? '' : gap) + part; used += (used === 0 ? 0 : between) + size; }
    };
    for (const word of paragraph.split(/[ \t]+/).filter((part) => part !== '')) {
      if (measure(word) <= width) { put(word, ' '); continue; }
      if (line !== '') { lines.push(line); line = ''; used = 0; }
      for (const letter of word) put(letter, '');
    }
    if (line !== '') lines.push(line);
  }
  return lines;
}

function drawCentered(page: PDFPage, box: CardBox, blocks: readonly TextBlock[], ink: string): void {
  const gap = 6;
  const total = blocks.reduce((sum, block) => sum + blockHeight(block), gap * (blocks.length - 1));
  let top = box.y + (box.height + total) / 2;
  for (const block of blocks) {
    for (const line of block.lines) {
      top -= block.size * LEADING;
      page.drawText(line, {
        x: box.x + (box.width - block.font.widthOfTextAtSize(line, block.size)) / 2,
        y: top + block.size * 0.3, size: block.size, font: block.font, color: color(ink),
      });
    }
    top -= gap;
  }
}

/** Pointillés de coupe, une seule fois entre deux cartes voisines. */
function drawCuts(page: PDFPage, count: number, perSheet: CardsPerSheet): void {
  const rows = Math.ceil(count / COLUMNS);
  const { width, height } = cardBox(0, perSheet, 'front');
  const top = PAGE_HEIGHT - MARGIN, bottom = top - rows * height;
  const style = { thickness: 0.5, color: color('var(--ink-faint)'), dashArray: [3, 3] };
  for (let column = 0; column <= COLUMNS; column++) {
    const x = MARGIN + column * width;
    page.drawLine({ start: { x, y: top }, end: { x, y: bottom }, ...style });
  }
  for (let row = 0; row <= rows; row++) {
    const y = top - row * height;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_WIDTH - MARGIN, y }, ...style });
  }
}

function color(value: string) {
  const { r, g, b } = toRgb01(value);
  return rgb(r, g, b);
}
