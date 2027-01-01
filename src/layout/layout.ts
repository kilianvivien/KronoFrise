/**
 * Moteur de mise en page : `Document → SceneGraph` (PLAN.md §4.3, problème 2).
 *
 * Empilement glouton déterministe, bande par bande : les éléments sont triés
 * par date de début puis posés dans la première rangée libre. Un élément
 * « épinglé » (`pinnedRow`) devient un obstacle fixe autour duquel les autres
 * s'écoulent. Objectif de vitesse : la mise en page tourne à chaque image de
 * glissement (< 5 ms pour 500 éléments, cf. layout.bench.test.ts).
 */
import { formatDate, formatYear, toFractionalYear } from '../core/dates';
import { itemStart, maskOf } from '../core/document';
import { hides } from '../core/pedagogy';
import { framed, markerRise, type ImageMark } from '../shared/marks';
import type { EventItem, Item, ItemImage, KronoDocument, Lane, MaskKind, PeriodItem } from '../core/types';
import { approximateMeasurer, cachedMeasurer, foldForFace, forFace, missingChars, type Measurer } from './measure';
import { documentTheme } from '../themes/style';
import type { FaceId } from '../shared/faces';
import {
  EVENT_DOT_SIZE,
  EVENT_TEXT_MAX,
  LABEL_LINE_HEIGHT,
  PERIOD_MAX_LINES,
  AXIS_BAND_HEIGHT,
  CANVAS_PADDING,
  MASK_LINE_MIN_WIDTH,
  EVENT_CHIP_HEIGHT,
  EVENT_CHIP_HEIGHT_WITH_DATE,
  IMAGE_RADIUS,
  IMAGE_SIDES,
  LANE_HEIGHT,
  LANE_LABEL_HEIGHT,
  TITLE_BLOCK_GAP,
  TITLE_FONT_SIZE,
  TITLE_SIZES,
  TITLE_LINE_GAP,
  TITLE_META_SIZE,
  TITLE_SUBTITLE_SIZE,
  PERIOD_BAR_HEIGHT,
  ROW_GAP,
  ROW_HEIGHT,
} from './metrics';
import type { Scale } from './scale';
import { chooseStep } from './ticks';
import type {
  SceneAxisSegment,
  SceneCoupure,
  SceneEvent,
  SceneGraph,
  SceneLane,
  ScenePeriod,
  SceneTitle,
} from './scene';

export interface LayoutOptions {
  measurer?: Measurer;
  /** hauteur disponible ; la scène peut la dépasser (défilement vertical) */
  height?: number;
  /**
   * Mode fiche élève : les masques de `doc.pedagogy` deviennent des lignes à
   * compléter (docs/format.md §5). Le corrigé, c'est la même scène sans ce
   * drapeau.
   */
  worksheet?: boolean;
}

/** Taille de police des libellés sur le canevas (DESIGN.md §2 : --fs-ui). */
const LABEL_FONT_SIZE = 13;
const CAPTION_FONT_SIZE = 11;
/** Rembourrage horizontal d'une puce (DESIGN.md §4 : 3px 8px). */
const CHIP_PADDING_X = 8;
/** Écart minimal entre deux éléments d'une même rangée. */
const ITEM_GAP = 8;
/** Écart minimal entre le libellé d'une barre et ses dates. */
const PERIOD_DATES_GAP = 16;
/** Marge intérieure d'une barre pour y loger le libellé. */
const PERIOD_LABEL_PADDING = 16;
/** En deçà de cette densité, la date sous la puce devient illisible : on la cache. */
const MAX_YEAR_STEP_FOR_DATES = 10;
const BRACKET_LABEL_HEIGHT = 20;

export function layout(doc: KronoDocument, scale: Scale, options: LayoutOptions = {}): SceneGraph {
  // La fonte du thème est résolue **ici**, une fois : elle décide de la
  // largeur des libellés, donc de la géométrie, donc elle appartient à la mise
  // en page et non au seul rendu (PLAN.md M4, ajout 2).
  const face = documentTheme(doc).face;
  const measurer = cachedMeasurer(forFace(options.measurer ?? approximateMeasurer, face));
  const masks = options.worksheet === true ? maskLookup(doc) : undefined;
  const lanes: SceneLane[] = [];
  const events: SceneEvent[] = [];
  const periods: ScenePeriod[] = [];

  // 1) Empiler chaque bande et mesurer la hauteur qu'elle réclame.
  const placedLanes = doc.lanes.map((lane) => {
    const placed = lane.collapsed ? { events: [], periods: [], rows: [] as Row[] } : layoutLane(doc, lane, scale, measurer, masks);
    const contentHeight = placed.rows.at(-1)?.base ?? 0;
    return {
      lane,
      placed,
      height: lane.collapsed ? 32 : Math.max(LANE_HEIGHT, LANE_LABEL_HEIGHT + contentHeight + ROW_GAP),
    };
  });

  // 2) S'il reste de la place, la partager entre les bandes plutôt que de
  //    laisser l'axe flotter au milieu d'un canevas vide.
  const titleHeight = doc.titleBlock === undefined ? 0 : titleBlockHeight(doc, titleSize(doc, scale.width));
  const needed =
    CANVAS_PADDING * 2 + titleHeight + AXIS_BAND_HEIGHT + placedLanes.reduce((sum, entry) => sum + entry.height, 0);
  const spare = Math.max((options.height ?? 0) - needed, 0);
  const expanded = placedLanes.filter((entry) => !entry.lane.collapsed).length;
  const bonus = expanded ? spare / expanded : 0;

  // Le bloc de titre occupe le haut du canevas : les bandes commencent sous
  // lui. Sa hauteur entre dans la scène, donc l'export réserve exactement la
  // même place que l'écran.
  const title = titleBlock(doc, scale.width);

  let y = CANVAS_PADDING + (title?.height ?? 0);
  placedLanes.forEach((entry, index) => {
    const height = entry.height + (entry.lane.collapsed ? 0 : bonus);
    const anchorY = y + height;

    for (const event of entry.placed.events) {
      events.push(finishEvent(event, anchorY, entry.placed.rows[event.row]!));
    }
    for (const period of entry.placed.periods) {
      periods.push(finishPeriod(period, anchorY, entry.placed.rows[period.row]!));
    }

    lanes.push({
      id: entry.lane.id,
      name: entry.lane.name,
      ...(entry.lane.color ? { color: entry.lane.color } : {}),
      y,
      height,
      anchorY,
      rows: entry.placed.rows.length,
      striped: index % 2 === 1,
    });
    y = anchorY;
  });

  const baselineY = y;
  const height = Math.max(options.height ?? 0, baselineY + AXIS_BAND_HEIGHT + CANVAS_PADDING);
  const coupures: SceneCoupure[] = scale.coupures.map((coupure) => ({
    x: coupure.x - scale.pan,
    width: coupure.width,
    top: CANVAS_PADDING + (title?.height ?? 0),
    bottom: baselineY,
  }));

  const axisSegments: SceneAxisSegment[] = scale.segments.map((segment) => ({
    index: segment.index,
    x0: segment.x0 - scale.pan,
    x1: segment.x1 - scale.pan,
  }));

  const scene: SceneGraph = {
    width: scale.width,
    height,
    baselineY,
    lanes,
    events,
    periods,
    ticks: scale.visibleTicks(undefined, measurer),
    ...(title ? { title } : {}),
    coupures,
    axisSegments,
  };
  // Ce que la fonte ne porte pas est remplacé sur la scène finie, à l'écran
  // comme à l'impression. Les remplacements ne font que **rétrécir** le texte,
  // donc les largeurs déjà mesurées restent des majorants : aucune puce ne
  // devient trop étroite.
  return missingChars(face) === '' ? scene : foldScene(scene, face);
}

/** Réécrit toute la scène pour une fonte incomplète (voir `foldForFace`). */
function foldScene(scene: SceneGraph, face: FaceId): SceneGraph {
  const fold = (text: string): string => foldForFace(text, face);
  return {
    ...scene,
    events: scene.events.map((event) => ({ ...event, label: fold(event.label), dateLabel: fold(event.dateLabel) })),
    periods: scene.periods.map((period) => ({ ...period, label: fold(period.label), datesLabel: fold(period.datesLabel) })),
    ticks: scene.ticks.map((tick) => (tick.label === undefined ? tick : { ...tick, label: fold(tick.label) })),
    lanes: scene.lanes.map((lane) => ({ ...lane, name: fold(lane.name) })),
  };
}

/* ------------------------------------------------------------------ */
/* Empilement                                                          */
/* ------------------------------------------------------------------ */

interface PlacedEvent {
  item: EventItem;
  x: number;
  chipWidth: number;
  chipHeight: number;
  row: number;
  showDate: boolean;
  dateLabel: string;
  labelWidth: number;
  labelLines?: string[];
  dateWidth: number;
  mask?: MaskKind;
}

interface PlacedPeriod {
  item: PeriodItem;
  x0: number;
  x1: number;
  row: number;
  labelWidth: number;
  labelLines?: string[];
  datesWidth: number;
  mask?: MaskKind;
}

interface LaneLayout {
  events: PlacedEvent[];
  periods: PlacedPeriod[];
  /** chaque rangée prend la hauteur de son plus grand élément, pas celle de la bande */
  rows: Row[];
}

interface Box {
  left: number;
  right: number;
  row: number;
}

/** Masques du document, indexés par élément — seulement en fiche élève. */
function maskLookup(doc: KronoDocument): Map<string, MaskKind> {
  const masks = new Map<string, MaskKind>();
  for (const item of doc.items) {
    const hide = maskOf(doc, item.id);
    if (hide !== undefined) masks.set(item.id, hide);
  }
  return masks;
}

/** Le masque n'apparaît dans la scène que s'il existe (`exactOptionalPropertyTypes`). */
function maskOf_(masks: Map<string, MaskKind> | undefined, itemId: string): { mask?: MaskKind } {
  const mask = masks?.get(itemId);
  return mask === undefined ? {} : { mask };
}

function layoutLane(doc: KronoDocument, lane: Lane, scale: Scale, measurer: Measurer, masks?: Map<string, MaskKind>): LaneLayout {
  const items = doc.items
    .filter((item) => item.laneId === lane.id)
    .sort(byStart);

  const occupied: Box[] = [];
  const events: PlacedEvent[] = [];
  const periods: PlacedPeriod[] = [];
  let rows = 0;
  const heights: number[] = [];

  // Les éléments épinglés d'abord : ils sont des obstacles, pas des candidats.
  for (const item of [...items].sort(pinnedFirst)) {
    const box = boxOf(item, scale, measurer, masks?.get(item.id));
    const row = item.pinnedRow ?? firstFreeRow(occupied, box.left, box.right);
    occupied.push({ left: box.left, right: box.right, row });
    rows = Math.max(rows, row + 1);
    heights[row] = Math.max(heights[row] ?? ROW_HEIGHT, box.height);

    if (item.kind === 'event') {
      events.push({
        item,
        x: box.anchorX,
        chipWidth: box.width,
        chipHeight: box.height,
        row,
        showDate: box.showDate,
        dateLabel: box.dateLabel,
        labelWidth: box.labelWidth,
        ...(box.labelLines === undefined ? {} : { labelLines: box.labelLines }),
        dateWidth: box.datesWidth,
        ...maskOf_(masks, item.id),
      });
    } else {
      periods.push({
        item,
        x0: box.x0,
        x1: box.x1,
        row,
        labelWidth: box.labelWidth,
        ...(box.labelLines === undefined ? {} : { labelLines: box.labelLines }),
        datesWidth: box.datesWidth,
        ...maskOf_(masks, item.id),
      });
    }
  }

  return { events, periods, rows: stackRows(heights, rows, markerClearance(doc)) };
}

function byStart(a: Item, b: Item): number {
  const delta = toFractionalYear(itemStart(a)) - toFractionalYear(itemStart(b));
  return delta !== 0 ? delta : a.id.localeCompare(b.id); // déterministe
}

function pinnedFirst(a: Item, b: Item): number {
  const pa = a.pinnedRow === undefined ? 1 : 0;
  const pb = b.pinnedRow === undefined ? 1 : 0;
  return pa !== pb ? pa - pb : byStart(a, b);
}

interface ItemBox {
  /** emprise horizontale utilisée par l'empilement (libellés compris) */
  left: number;
  right: number;
  /** bornes propres de l'élément */
  x0: number;
  x1: number;
  width: number;
  height: number;
  anchorX: number;
  labelWidth: number;
  labelLines?: string[];
  datesWidth: number;
  showDate: boolean;
  dateLabel: string;
}

/**
 * Une ligne à compléter mesure au moins 48 px : la boîte s'élargit donc pour
 * un libellé court masqué, sinon l'élève n'aurait pas la place d'écrire.
 */
function maskedWidth(width: number, masked: boolean): number {
  return masked ? Math.max(width, MASK_LINE_MIN_WIDTH) : width;
}

function imageSide(image: ItemImage | undefined): number {
  return IMAGE_SIDES[image?.size ?? 'small'];
}

/** Côté de l'image dans une barre, ou 0 : une barre trop courte, ou une accolade, n'en porte pas. */
function periodPictureSide(item: PeriodItem, width: number): number {
  const side = item.image === undefined || item.shape === 'bracket' ? 0 : imageSide(item.image);
  return side > 0 && width >= side + pictureRoom(item, side) ? side : 0;
}
/** Ce que l'image prend au libellé ; un début flou la repousse là où la barre est pleine. */
function pictureRoom(item: PeriodItem, side: number): number {
  return side === 0 ? 0 : side + ROW_GAP + (item.fuzzyStart === true ? FUZZY_IMAGE_SHIFT : 0);
}
const FUZZY_IMAGE_SHIFT = 24;

/** L'image dans son cadre ; sa couleur est un nom, que le rendu traduira. */
function picture(image: ItemImage, x: number, y: number, width: number, height: number, color: string): ImageMark {
  return framed(image, x, y, width, height, { color, radius: IMAGE_RADIUS });
}

function boxOf(item: Item, scale: Scale, measurer: Measurer, mask?: MaskKind): ItemBox {
  if (item.kind === 'event') {
    const x = scale.timeToX(toFractionalYear(item.date));
    const dateLabel = formatDate(item.date, { monthStyle: 'long' });
    const wrapped = wrapLabel(measurer, item.label, 500, EVENT_TEXT_MAX);
    const textWidth = maskedWidth(wrapped.width, hides(mask, 'label'));
    const time = toFractionalYear(item.date);
    const density = (scale.segments.find((segment) => time >= segment.from && time <= segment.to) ?? scale.segments[0])?.pxPerYear ?? 0;
    const showDate = chooseStep(density) <= MAX_YEAR_STEP_FOR_DATES;
    const dateWidth = showDate ? maskedWidth(measurer.measure(dateLabel, CAPTION_FONT_SIZE), hides(mask, 'date')) : 0;
    const hasImage = item.image !== undefined;
    const textHeight = eventTextHeight(showDate, wrapped.lines);
    const side = hasImage ? imageSide(item.image) : 0, above = item.image?.position === 'top';
    const width = above
      ? Math.max(textWidth + CHIP_PADDING_X * 2, dateWidth + CHIP_PADDING_X * 2, Math.round(side * 1.4) + ROW_GAP * 2)
      : Math.max(textWidth, dateWidth) + CHIP_PADDING_X * 2 + (hasImage ? side + ROW_GAP : 0);
    const height = !hasImage ? textHeight : above ? ROW_GAP + side + textHeight + 2 : Math.max(side + ROW_GAP * 2, textHeight);
    return {
      left: x - width / 2 - ITEM_GAP / 2,
      right: x + width / 2 + ITEM_GAP / 2,
      x0: x - width / 2,
      x1: x + width / 2,
      width,
      height,
      anchorX: x,
      labelWidth: textWidth,
      ...(wrapped.lines === undefined ? {} : { labelLines: wrapped.lines }),
      datesWidth: dateWidth,
      showDate,
      dateLabel,
    };
  }
  const x0 = scale.timeToX(toFractionalYear(item.start));
  const x1 = scale.timeToX(toFractionalYear(item.end), 'left');
  const picture = periodPictureSide(item, x1 - x0), bracket = item.shape === 'bracket';
  const free = x1 - x0 - pictureRoom(item, picture) - (bracket ? 0 : PERIOD_LABEL_PADDING);
  // Un libellé trop long pour sa barre y passe à la ligne, tant que ses mots y
  // tiennent ; sinon il se pose à droite, et occupe alors de la place.
  const single = measurer.measure(item.label, LABEL_FONT_SIZE, 600);
  const attempt = single <= free ? undefined : wrapLabel(measurer, item.label, 600, free);
  const wrapped = attempt?.lines !== undefined && attempt.width <= free && attempt.lines.length <= PERIOD_MAX_LINES ? attempt : undefined;
  const labelWidth = maskedWidth(wrapped?.width ?? single, hides(mask, 'label')), extra = extraHeight(wrapped?.lines);
  const outsideLabel = free >= labelWidth ? 0 : labelWidth + ROW_GAP;
  const datesWidth = maskedWidth(measurer.measure(periodDates(item), CAPTION_FONT_SIZE), hides(mask, 'date'));
  return {
    left: item.shape === 'bracket' ? Math.min(x0, (x0 + x1 - labelWidth) / 2) - ITEM_GAP / 2 : x0,
    // Deux périodes qui se touchent (Antiquité / Moyen Âge) restent sur la
    // même rangée : pas d'écart forcé entre barres, seulement autour d'un
    // libellé posé à l'extérieur.
    right: item.shape === 'bracket' ? Math.max(x1, (x0 + x1 + labelWidth) / 2) + ITEM_GAP / 2 : Math.max(x1, x0 + 2) + (outsideLabel > 0 ? outsideLabel + ITEM_GAP : 0),
    x0,
    x1,
    width: Math.max(x1 - x0, 2),
    height: bracket ? PERIOD_BAR_HEIGHT + BRACKET_LABEL_HEIGHT + extra : periodBarHeight(picture, wrapped?.lines),
    anchorX: x0,
    labelWidth,
    ...(wrapped?.lines === undefined ? {} : { labelLines: wrapped.lines }),
    datesWidth,
    showDate: false,
    dateLabel: '',
  };
}

/** Ce que les lignes au-delà de la première ajoutent à un cartouche. */
function extraHeight(lines: readonly string[] | undefined): number {
  return lines === undefined ? 0 : (lines.length - 1) * LABEL_LINE_HEIGHT;
}
function eventTextHeight(showDate: boolean, lines: readonly string[] | undefined): number {
  return (showDate ? EVENT_CHIP_HEIGHT_WITH_DATE : EVENT_CHIP_HEIGHT) + extraHeight(lines);
}
function periodBarHeight(side: number, lines: readonly string[] | undefined): number {
  return Math.max(side > 0 ? side + ROW_GAP * 2 : 0, PERIOD_BAR_HEIGHT + extraHeight(lines));
}

/** Coupe un libellé entre ses mots. `lines` est absent quand il tient d'un trait. */
function wrapLabel(measurer: Measurer, label: string, weight: 500 | 600, max: number): { width: number; lines?: string[] } {
  const measure = (text: string): number => measurer.measure(text, LABEL_FONT_SIZE, weight), width = measure(label);
  // Seules les espaces ordinaires se coupent : « 52 av. J.-C. » tient par des insécables.
  const words = label.split(/[ \t\n]+/).filter((word) => word !== '');
  if (width <= max || words.length < 2) return { width };
  const fill = (limit: number): string[] => {
    const lines: string[] = [];
    for (const word of words) {
      const last = lines.at(-1), next = last === undefined ? word : `${last} ${word}`;
      if (last !== undefined && measure(next) <= limit) lines[lines.length - 1] = next; else lines.push(word);
    }
    return lines;
  };
  const widest = (lines: readonly string[]): number => Math.max(...lines.map(measure));
  // Des lignes d'égale longueur : on resserre tant que leur nombre ne change pas.
  let lines = fill(max), low = Math.max(...words.map(measure)), high = Math.max(max, low);
  for (let i = 0; i < 6 && high - low > 2; i++) {
    const middle = (low + high) / 2, attempt = fill(middle);
    if (attempt.length === lines.length) { lines = attempt; high = middle; } else low = middle;
  }
  return lines.length === 1 ? { width } : { width: widest(lines), lines };
}

/** Première rangée où la place est libre, de la plus proche de l'axe vers le haut. */
function firstFreeRow(occupied: readonly Box[], left: number, right: number): number {
  for (let row = 0; ; row++) {
    const collides = occupied.some(
      (box) => box.row === row && box.left < right && left < box.right,
    );
    if (!collides) return row;
  }
}

/* ------------------------------------------------------------------ */
/* Géométrie finale                                                    */
/* ------------------------------------------------------------------ */

/** Rangée 0 = au plus près de l'axe ; les rangées suivantes montent. */
/** Une rangée, posée : sa distance au bas de la bande et sa hauteur. */
interface Row { base: number; height: number }

/** Un grand repère, ou une épingle, repousse la première rangée : il ne doit pas mordre sur un libellé. */
function markerClearance(doc: KronoDocument): number {
  if (doc.style === undefined) return 0;
  const { marker = 'dot', markerScale = 1 } = documentTheme(doc);
  return Math.max(0, Math.ceil(markerRise(marker, (EVENT_DOT_SIZE / 2) * markerScale) - ROW_GAP));
}

/** Empile les rangées une fois pour toutes ; une rangée vide garde la hauteur minimale. */
function stackRows(heights: readonly (number | undefined)[], count: number, clearance: number): Row[] {
  const rows: Row[] = [];
  let base = clearance;
  for (let index = 0; index < count; index += 1) {
    const height = heights[index] ?? ROW_HEIGHT;
    base += height + ROW_GAP;
    rows.push({ base, height });
  }
  return rows;
}

function rowY(anchorY: number, row: Row, height: number): number {
  return anchorY - ROW_GAP - row.base + (row.height - height) / 2;
}

function finishEvent(placed: PlacedEvent, anchorY: number, row: Row): SceneEvent {
  const { item } = placed;
  const event: SceneEvent = {
    itemId: item.id,
    laneId: item.laneId,
    label: item.label,
    ...(placed.labelLines === undefined ? {} : { labelLines: placed.labelLines }),
    dateLabel: placed.dateLabel,
    color: item.color,
    ...(item.fillStyle ? { fillStyle: item.fillStyle } : {}),
    circa: item.date.circa === true,
    x: placed.x,
    dotY: anchorY,
    chip: {
      // Centrée sur la pastille : le connecteur reste vertical. Une puce en
      // bord de vue est simplement rognée, elle réapparaît en faisant glisser.
      x: placed.x - placed.chipWidth / 2,
      y: rowY(anchorY, row, placed.chipHeight),
      width: placed.chipWidth,
      height: placed.chipHeight,
    },
    row: placed.row,
    showDate: placed.showDate,
    labelWidth: placed.labelWidth,
    dateWidth: placed.dateWidth,
    ...(hides(placed.mask, 'label') ? { maskLabel: true } : {}),
    ...(hides(placed.mask, 'date') ? { maskDate: true } : {}),
  };
  if (item.image !== undefined) {
    const { x, y, width, height } = event.chip, side = imageSide(item.image);
    const textHeight = eventTextHeight(placed.showDate, placed.labelLines);
    if (item.image.position === 'top') {
      event.picture = picture(item.image, x + ROW_GAP, y + ROW_GAP, width - ROW_GAP * 2, side, item.color);
      event.textBox = { x, y: y + ROW_GAP + side, height: textHeight };
    } else {
      event.picture = picture(item.image, x + ROW_GAP, y + ROW_GAP, side, side, item.color);
      // Une petite vignette garde le texte en haut ; une grande le centre contre elle.
      event.textBox = { x: x + side + ROW_GAP, ...(item.image.size === undefined || textHeight >= height ? { y, height } : { y: y + (height - textHeight) / 2, height: textHeight }) };
    }
  }
  return event;
}

/** Dans une barre, les dates s'écrivent en années seules : « 1799 – 1815 ». */
function periodDates(item: PeriodItem): string {
  return `${formatYear(item.start.year)} – ${formatYear(item.end.year)}`;
}

function finishPeriod(placed: PlacedPeriod, anchorY: number, row: Row): ScenePeriod {
  const { item } = placed;
  const width = placed.x1 - placed.x0;
  const side = periodPictureSide(item, width), room = pictureRoom(item, side), free = width - room;
  const labelInside = free >= placed.labelWidth + PERIOD_LABEL_PADDING;
  const showDates = placed.labelLines === undefined &&
    free >= placed.labelWidth + placed.datesWidth + PERIOD_LABEL_PADDING + PERIOD_DATES_GAP;
  // Le libellé se centre dans l'espace qui reste à gauche des dates.
  const labelCentre = showDates
    ? placed.x0 + room + (free - placed.datesWidth - PERIOD_DATES_GAP / 2) / 2
    : placed.x0 + room + free / 2;
  // L'accolade porte son libellé au-dessus d'elle : les lignes en plus la poussent vers le bas.
  const bracket = item.shape === 'bracket', above = bracket ? BRACKET_LABEL_HEIGHT + extraHeight(placed.labelLines) : 0;
  const barHeight = bracket ? PERIOD_BAR_HEIGHT : periodBarHeight(side, placed.labelLines);
  const barY = rowY(anchorY, row, barHeight + above) + above;
  const datesLabel = periodDates(item);
  return {
    itemId: item.id,
    laneId: item.laneId,
    label: item.label,
    ...(placed.labelLines === undefined ? {} : { labelLines: placed.labelLines }),
    datesLabel,
    color: item.color,
    ...(item.fillStyle ? { fillStyle: item.fillStyle } : {}),
    shape: item.shape,
    x0: placed.x0,
    x1: placed.x1,
    y: barY,
    height: barHeight,
    ...(side > 0 && item.image !== undefined ? { picture: picture(item.image, placed.x0 + room - side, barY + (barHeight - side) / 2, side, side, item.color) } : {}),
    row: placed.row,
    labelInside,
    labelX: labelInside ? labelCentre : placed.x1 + ROW_GAP,
    showDates,
    fuzzyStart: item.fuzzyStart === true,
    fuzzyEnd: item.fuzzyEnd === true,
    labelWidth: placed.labelWidth,
    datesWidth: placed.datesWidth,
    ...(hides(placed.mask, 'label') ? { maskLabel: true } : {}),
    ...(hides(placed.mask, 'date') ? { maskDate: true } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Bloc de titre (PLAN.md M4, ajout 4)                                 */
/* ------------------------------------------------------------------ */

/**
 * Séparateur de l'auteur et de la date.
 *
 * Un point médian « · » serait plus discret, mais aucune des fontes que nous
 * incorporons ne le porte : il s'imprimait en glyphe manquant — un rectangle
 * noir au milieu de l'en-tête (docs/spec-gaps.md §13.15). Le cadratin est de
 * bonne typographie française, et présent dans les trois fontes. Le demi-cadratin
 * est déjà pris : il sépare les deux bornes d'une période (« 1799 – 1815 »).
 */
const META_SEPARATOR = ' — ';

/** Les lignes du bloc, dans l'ordre où elles se lisent. */
function titleLines(doc: KronoDocument): { subtitle?: string; meta?: string } {
  const block = doc.titleBlock;
  if (block === undefined) return {};
  const parts: string[] = [];
  if (block.author === true && doc.meta.author !== undefined && doc.meta.author.trim() !== '') parts.push(doc.meta.author.trim());
  // La date est celle de création : elle date le document, pas la dernière
  // retouche — c'est ce qu'un en-tête de polycopié porte.
  if (block.date === true) parts.push(formatIsoDate(doc.meta.createdAt));
  const subtitle = block.subtitle?.trim();
  return {
    ...(subtitle !== undefined && subtitle !== '' ? { subtitle } : {}),
    ...(parts.length ? { meta: parts.join(META_SEPARATOR) } : {}),
  };
}

/** « 2026-08-31 » → « 31 août 2026 ». Le document reste en ISO. */
function formatIsoDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return '';
  const [, year, month, day] = match;
  return formatDate({ year: Number(year), month: Number(month), day: Number(day) });
}

/** Corps du titre : celui du style, ramené à ce que la largeur accepte. */
function titleSize(doc: KronoDocument, width: number): number {
  const wanted = doc.style?.titleSize;
  if (wanted === undefined) return TITLE_FONT_SIZE;
  const theme = documentTheme(doc), face = theme.titleFace ?? theme.face, size = TITLE_SIZES[wanted];
  const natural = approximateMeasurer.measure(foldForFace(doc.meta.title, face), size, 600, face);
  return Math.max(TITLE_FONT_SIZE, Math.min(size, Math.floor((size * (width - 2 * CANVAS_PADDING)) / Math.max(natural, 1))));
}

/** Hauteur réservée au-dessus des bandes, blanc de séparation compris. */
function titleBlockHeight(doc: KronoDocument, size: number): number {
  if (doc.titleBlock === undefined) return 0;
  const { subtitle, meta } = titleLines(doc);
  let height = size;
  if (subtitle !== undefined) height += TITLE_LINE_GAP + TITLE_SUBTITLE_SIZE;
  if (meta !== undefined) height += TITLE_LINE_GAP + TITLE_META_SIZE;
  return height + TITLE_BLOCK_GAP;
}

/**
 * Géométrie du bloc — les ordonnées sont des **lignes de base**, comme partout
 * ailleurs dans la scène, si bien que le SVG et le PDF les emploient telles
 * quelles sans recalculer un centrage chacun de son côté.
 */
export function titleBlock(doc: KronoDocument, width: number): SceneTitle | undefined {
  const block = doc.titleBlock;
  if (block === undefined) return undefined;
  const { subtitle, meta } = titleLines(doc);
  const centered = block.align === 'center';
  const size = titleSize(doc, width), theme = documentTheme(doc);
  const fold = (text: string): string => foldForFace(text, theme.face);
  let y = CANVAS_PADDING + size;
  const scene: SceneTitle = {
    x: centered ? width / 2 : CANVAS_PADDING,
    anchor: centered ? 'middle' : 'start',
    title: foldForFace(doc.meta.title, theme.titleFace ?? theme.face),
    size,
    titleY: y,
    height: titleBlockHeight(doc, size),
  };
  if (subtitle !== undefined) {
    y += TITLE_LINE_GAP + TITLE_SUBTITLE_SIZE;
    scene.subtitle = fold(subtitle);
    scene.subtitleY = y;
  }
  if (meta !== undefined) {
    y += TITLE_LINE_GAP + TITLE_META_SIZE;
    scene.meta = fold(meta);
    scene.metaY = y;
  }
  return scene;
}
