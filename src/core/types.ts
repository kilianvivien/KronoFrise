/**
 * Modèle de document `.krono` — contrat de docs/format.md.
 * Types uniquement : la validation vit dans `schema.ts`.
 */

import type { FaceId } from '../shared/faces';

/** Année astronomique : 1 = 1 apr. J.-C., 0 = 1 av. J.-C., -1 = 2 av. J.-C. */
export type Year = number;

export const YEAR_MIN = -10_000_000;
export const YEAR_MAX = 10_000;

export interface KDate {
  year: Year;
  /** 1–12, seulement si la précision le permet */
  month?: number;
  /** 1–31, exige `month` */
  day?: number;
  /** affiche « v. 800 » */
  circa?: boolean;
}

export interface Segment {
  /** le segment couvre [`until` précédent (ou `axis.start`), `until`) */
  until: KDate;
  /** > 0 ; part de la largeur = weight / somme des weights */
  weight: number;
}

export interface Axis {
  start: KDate;
  end: KDate;
  /** ≥ 1, contigus, ordonnés ; le dernier `until` vaut `end` */
  segments: Segment[];
}

export interface Lane {
  id: string;
  /** « » autorisé (bande unique sans nom) */
  name: string;
  collapsed?: boolean;
  /** Optional palette color, added in M2; old documents remain valid. */
  color?: string;
}

export interface ItemImage {
  src: string;
  /** côté de l'image ; absent = petite vignette */
  size?: typeof IMAGE_SIZE_IDS[number];
  /** au-dessus du texte ; absent = à sa gauche */
  position?: 'top';
  /** absent = coins arrondis */
  shape?: typeof IMAGE_SHAPES[number];
  /** l'image entière, sans recadrage ; absent = elle remplit son cadre */
  fit?: 'contain';
  /** côté gardé au recadrage ; absent = le centre */
  focus?: typeof IMAGE_FOCUSES[number];
  /** filet de la couleur de l'élément, ou tirage photo à marge blanche */
  frame?: typeof IMAGE_FRAMES[number];
  /** noir et blanc, sépia, ou les deux encres de l'élément et du papier ; absent = ses couleurs */
  tint?: ImageTint;
  /** auteur ou source, écrit sous l'image en vignettes et en présentation */
  credit?: string;
}
export const IMAGE_SIZE_IDS = ['medium', 'large'] as const;
export const IMAGE_SHAPES = ['square', 'circle', 'arch', 'hexagon', 'stamp'] as const;
export const IMAGE_FRAMES = ['line', 'photo'] as const;
export const IMAGE_TINTS = ['gray', 'sepia', 'duo'] as const;
export type ImageTint = typeof IMAGE_TINTS[number];
export const IMAGE_FOCUSES = ['top', 'bottom', 'left', 'right'] as const;

/** Une image derrière toute la frise, pâlie vers le papier. */
export interface DocumentBackground {
  src: string;
  strength?: 'medium' | 'strong';
  tint?: ImageTint;
}

export const FILL_STYLES = ['tint', 'solid', 'none', 'hatch', 'crosshatch', 'dots', 'lines', 'grid', 'gradient'] as const;
export type FillStyle = typeof FILL_STYLES[number];

export interface ItemBase {
  id: string;
  laneId: string;
  label: string;
  description?: string;
  /** identifiant de palette (« brique »), ou hex personnalisé préfixé « # » */
  color: string;
  /** Absent = original light tint. Patterns remain vector geometry. */
  fillStyle?: FillStyle;
  image?: ItemImage;
  /** empilement manuel ; absent = disposition automatique */
  pinnedRow?: number;
}

export interface EventItem extends ItemBase {
  kind: 'event';
  date: KDate;
}

export type PeriodShape = 'bar' | 'bracket' | 'arrow';

export interface PeriodItem extends ItemBase {
  kind: 'period';
  start: KDate;
  end: KDate;
  shape: PeriodShape;
  fuzzyStart?: boolean;
  fuzzyEnd?: boolean;
}

export type Item = EventItem | PeriodItem;

export type MaskKind = 'label' | 'date' | 'both';

export interface Pedagogy {
  maskedItems: { itemId: string; hide: MaskKind }[];
}

/**
 * Bloc de titre du document — PLAN.md M4 (ajout 4).
 *
 * Absent, la frise reste nue : les fichiers antérieurs se chargent inchangés,
 * et une frise collée dans un diaporama n'a pas besoin de son propre titre.
 * Présent, il fait de l'export un document fini plutôt qu'un schéma flottant.
 */
export interface TitleBlock {
  /** aligné à gauche ou centré au-dessus de la frise */
  align: 'left' | 'center';
  /** sous-titre ou description, une ligne */
  subtitle?: string;
  /** afficher `meta.author` sous le titre */
  author?: boolean;
  /** afficher la date de création */
  date?: boolean;
}

/**
 * Représentation du document — docs/format.md §2. Absente, c'est la frise à
 * bandes de toujours. Les autres dessinent les mêmes données autrement ; en
 * changer ne modifie ni les éléments ni l'axe.
 */
export const FIGURE_IDS = ['median', 'column', 'serpentine', 'dial', 'spiral', 'cards', 'river', 'table'] as const;
export type FigureId = typeof FIGURE_IDS[number];

/** Nuanciers : les quatre premiers transforment chaque couleur, les autres la remplacent par la leur. */
export const COLORWAYS = ['vivid', 'pastel', 'muted', 'gray', 'pop', 'neon', 'retro', 'candy', 'ocean', 'sunset', 'jewel', 'press', 'duo'] as const;
export type Colorway = typeof COLORWAYS[number];
export const BACKDROP_IDS = ['seyes', 'stars', 'meander', 'fibres', 'blocks', 'graticule', 'grid', 'dots', 'waves', 'rays', 'confetti', 'checker', 'dusk', 'stripes', 'scales', 'bricks', 'terrazzo', 'contours', 'mosaic'] as const;
export type BackdropId = typeof BACKDROP_IDS[number];
export const MARKERS = ['dot', 'ring', 'diamond', 'square', 'triangle', 'star', 'cross', 'drop'] as const;
export type Marker = typeof MARKERS[number];
export const INTENSITIES = ['light', 'medium', 'full'] as const;
export const CORNERS = ['square', 'soft', 'round', 'pill'] as const;
export const STROKES = ['none', 'fine', 'regular', 'bold', 'heavy'] as const;
export const TITLE_SIZES = ['large', 'poster'] as const;

/**
 * Réglages personnels posés sur le thème — docs/format.md §2. Chaque champ
 * absent laisse le thème décider ; les couleurs sont des hex « #RRGGBB ».
 */
export interface DocumentStyle {
  paper?: string;
  /** axe, règle, titre, noms de bandes ; absente avec un papier choisi, elle s'en déduit */
  ink?: string;
  /** couleur du motif de fond */
  accent?: string;
  backdrop?: BackdropId | 'none';
  /** motif appuyé, dans la limite où l'encre reste lisible dessus */
  pattern?: 'strong';
  face?: FaceId;
  /** fonte du titre, quand elle diffère de celle de la frise */
  titleFace?: FaceId;
  titleSize?: typeof TITLE_SIZES[number];
  /** change ensemble toutes les couleurs d'éléments, sans les réécrire */
  colorway?: Colorway;
  /** force des remplissages « teinte » */
  intensity?: typeof INTENSITIES[number];
  corners?: typeof CORNERS[number];
  stroke?: typeof STROKES[number];
  /** ombre franche sous les étiquettes et les barres */
  shadow?: 'hard';
  /** repère d'un événement sur l'axe */
  marker?: Marker;
  markerSize?: 'large';
}

export interface DocumentMeta {
  title: string;
  author?: string;
  /** ISO 8601 */
  createdAt: string;
  /** ISO 8601, mis à jour à chaque enregistrement */
  modifiedAt: string;
}

export const SCHEMA_VERSION = 'krono/1';

export interface KronoDocument {
  schema: typeof SCHEMA_VERSION;
  id: string;
  meta: DocumentMeta;
  axis: Axis;
  themeId: string;
  /** ajout janvier 2027 ; absent = le thème tel quel */
  style?: DocumentStyle;
  /** ajout janvier 2027 ; absent = le papier seul */
  background?: DocumentBackground;
  /** ajout M4 ; absent = pas de bloc de titre sur le canevas */
  titleBlock?: TitleBlock;
  /** ajout décembre 2026 ; absent = la frise à bandes */
  figure?: FigureId;
  /** ≥ 1 */
  lanes: Lane[];
  items: Item[];
  pedagogy: Pedagogy;
}

export const MAX_SEGMENTS = 8;
