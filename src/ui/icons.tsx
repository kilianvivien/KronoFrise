/**
 * Jeu d'icônes — DESIGN.md §3.
 *
 * Un seul dessin pour toute l'application, tracé ici (décembre 2026 : Lucide
 * fournissait les glyphes génériques ; il a laissé la place à un jeu maison).
 * Trois règles le tiennent ensemble :
 *
 * - la grille de 24, un trait de 1,75, bouts et jonctions arrondis ;
 * - **une matière** : la partie qui compte porte un aplat léger de la même
 *   couleur, comme une barre de la frise porte sa teinte ;
 * - **un geste** : la partie mobile (`move`) bouge d'un rien quand on survole
 *   le bouton, dans le sens de ce que la commande fait (icons.css).
 *
 * Une icône n'est jamais seule : le bouton qui la porte a toujours un
 * `aria-label` et une infobulle (DESIGN.md §7).
 */
import type { JSX } from 'react';
import './icons.css';

export type IconName =
  | 'sidebar' | 'inspector'
  | 'undo' | 'redo'
  | 'navigate' | 'event' | 'period'
  | 'zoomOut' | 'zoomIn'
  | 'edit' | 'present' | 'worksheet'
  | 'library' | 'open' | 'save' | 'export'
  | 'duplicate' | 'trash' | 'more'
  | 'search' | 'plus' | 'chevronDown' | 'chevronRight' | 'arrowUp' | 'arrowDown'
  | 'bar' | 'bracket' | 'arrow' | 'image' | 'pin' | 'lane' | 'preset' | 'check'
  | 'close' | 'first' | 'last' | 'mask' | 'back'
  | 'print' | 'pdf' | 'web' | 'vector' | 'raster' | 'wall' | 'scissors' | 'fit' | 'help' | 'github' | 'agentSkill'
  | 'share' | 'quiz' | 'wikidata' | 'review' | 'merge' | 'text' | 'table' | 'cards' | 'replay'
  | 'figure' | 'film' | 'play' | 'pause' | 'theme' | 'keyboard' | 'tip' | 'guide';

/** Ce que fait la partie mobile au survol. */
type Gesture = 'up' | 'down' | 'left' | 'right' | 'turn' | 'unturn' | 'tilt' | 'lid' | 'grow' | 'draw' | 'snip';
interface Glyph {
  /** la matière : aplat léger, sans contour */
  tint?: string;
  /** les traits */
  d?: string;
  /** les traits qui bougent, et comment */
  move?: string;
  gesture?: Gesture;
  /** traits en pointillés : les blancs d'une fiche à compléter */
  dashed?: string;
  /** petits pleins : trous, pastilles, repères */
  solid?: string;
}

const dot = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
const box = (x: number, y: number, w: number, h: number, r: number): string =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const PAGE = 'M6.5 3H14l5 5v11.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3z';
const SHEET = box(3, 4, 18, 16, 3);

const GLYPHS: Record<IconName, Glyph> = {
  /* ---- la fenêtre ---- */
  sidebar: { tint: 'M6 4h3.5v16H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z', d: `${SHEET}M9.5 4v16` },
  inspector: { tint: 'M14.5 4H18a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-3.5z', d: `${SHEET}M14.5 4v16` },
  fit: { tint: box(8, 9.5, 8, 5, 1.5), d: box(8, 9.5, 8, 5, 1.5), move: 'M3.5 8V5.5a2 2 0 0 1 2-2H8M16 3.5h2.5a2 2 0 0 1 2 2V8M20.5 16v2.5a2 2 0 0 1-2 2H16M8 20.5H5.5a2 2 0 0 1-2-2V16', gesture: 'grow' },
  more: { solid: dot(5, 12, 1.7) + dot(12, 12, 1.7) + dot(19, 12, 1.7) },
  /* ---- le temps et ses objets : la ligne en bas, l'élément posé dessus ---- */
  event: { tint: dot(12, 7.5, 4), d: 'M3 19.5h18M12 19.5v-8', move: dot(12, 7.5, 4), gesture: 'up' },
  period: { tint: box(3, 7, 18, 7, 2.5), d: 'M3 19.5h18', move: box(3, 7, 18, 7, 2.5), gesture: 'up' },
  bar: { tint: box(3, 8, 18, 8, 2.5), d: box(3, 8, 18, 8, 2.5) },
  bracket: { d: 'M3 16v-4a2.5 2.5 0 0 1 2.5-2.5h13A2.5 2.5 0 0 1 21 12v4M12 9.5V6.5' },
  arrow: { tint: 'M3 8h12l6 4-6 4H3z', d: 'M3 8h12l6 4-6 4H3z' },
  lane: { tint: box(3, 9.25, 18, 5.5, 1.5), d: `M3 5h18M3 19h18${box(3, 9.25, 18, 5.5, 1.5)}` },
  preset: { tint: box(3, 5, 7.5, 5, 1.5) + box(3, 14, 12, 5, 1.5), d: box(3, 5, 7.5, 5, 1.5) + box(13.5, 5, 7.5, 5, 1.5) + box(3, 14, 12, 5, 1.5) },
  wall: { tint: 'M9.5 6h5v12h-5z', d: `${box(3, 6, 18, 12, 2)}M9.5 6v12M14.5 6v12` },
  worksheet: { tint: PAGE, d: PAGE, dashed: 'M8.5 12.5h7M8.5 16.5h4.5' },
  mask: { d: 'M4 19h16', dashed: 'M4 7h16M4 12.5h9' },
  pin: { tint: 'M9 3.5h6l-.7 6.5 3.2 3.5h-11L9.7 10z', d: 'M12 13.5V21', move: 'M9 3.5h6l-.7 6.5 3.2 3.5h-11L9.7 10z', gesture: 'down' },
  /* ---- gestes ---- */
  navigate: { tint: 'M5 4l14 6-6 2.3L10.5 19z', move: 'M5 4l14 6-6 2.3L10.5 19z', d: 'M14.5 14.5l5 5', gesture: 'tilt' },
  undo: { move: 'M8.5 4.5L4 9l4.5 4.5M4 9h10.25a5.25 5.25 0 0 1 0 10.5H10', gesture: 'left' },
  redo: { move: 'M15.5 4.5L20 9l-4.5 4.5M20 9H9.75a5.25 5.25 0 0 0 0 10.5H14', gesture: 'right' },
  duplicate: { tint: box(9, 9, 12, 12, 2.5), d: 'M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5', move: box(9, 9, 12, 12, 2.5), gesture: 'right' },
  trash: { tint: 'M6 8h12l-.8 11a2 2 0 0 1-2 2H8.8a2 2 0 0 1-2-2z', d: 'M6 8l.8 11a2 2 0 0 0 2 2h6.4a2 2 0 0 0 2-2L18 8M10 12v5M14 12v5', move: 'M4 7h16M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2', gesture: 'lid' },
  zoomOut: { d: 'M6 12h12' }, zoomIn: { move: 'M12 6v12M6 12h12', gesture: 'grow' },
  plus: { move: 'M12 5.5v13M5.5 12h13', gesture: 'turn' },
  close: { move: 'M6.5 6.5l11 11M17.5 6.5l-11 11', gesture: 'turn' },
  check: { move: 'M5 12.5l4.5 4.5L19 7.5', gesture: 'draw' },
  search: { tint: dot(10.5, 10.5, 6.5), move: `${dot(10.5, 10.5, 6.5)}M15.3 15.3L20.5 20.5`, gesture: 'tilt' },
  scissors: { d: 'M8.5 8L20 18.5M8.5 16L20 5.5', move: dot(6, 6, 2.75) + dot(6, 18, 2.75), gesture: 'snip' },
  chevronDown: { move: 'M6.5 9.5L12 15l5.5-5.5', gesture: 'down' },
  chevronRight: { move: 'M9.5 6.5L15 12l-5.5 5.5', gesture: 'right' },
  back: { move: 'M14.5 6.5L9 12l5.5 5.5', gesture: 'left' },
  arrowUp: { move: 'M12 19V5.5M6 11.5l6-6 6 6', gesture: 'up' },
  arrowDown: { move: 'M12 5v13.5M6 12.5l6 6 6-6', gesture: 'down' },
  first: { tint: 'M18.5 5.5v13L8.5 12z', d: 'M5.5 5v14', move: 'M18.5 5.5v13L8.5 12z', gesture: 'left' },
  last: { move: 'M9.5 6.5L15 12l-5.5 5.5', gesture: 'right' },
  replay: { move: 'M4 5v4.5h4.5M4.5 9.3A8 8 0 1 1 4 13', gesture: 'unturn' },
  merge: { tint: box(3, 3, 11, 11, 2.5), d: box(3, 3, 11, 11, 2.5), move: box(10, 10, 11, 11, 2.5), gesture: 'left' },
  /* ---- modes ---- */
  edit: { tint: 'M15.5 4.5l4 4L8.5 19.5 4 20l.5-4.5z', move: 'M15.5 4.5l4 4L8.5 19.5 4 20l.5-4.5zM13 7l4 4', gesture: 'tilt' },
  present: { tint: 'M10 7.2v5.6l4.8-2.8z', d: `${box(3, 3.5, 18, 13, 2.5)}M12 16.5V21M8 21h8`, move: 'M10 7.2v5.6l4.8-2.8z', gesture: 'grow' },
  quiz: { tint: 'M12 4.5L22 9.5l-10 5-10-5z', d: 'M6 11.7v4.8c3.2 3 8.8 3 12 0v-4.8M22 9.5v5.5', move: 'M12 4.5L22 9.5l-10 5-10-5z', gesture: 'up' },
  play: { tint: 'M7.5 5v14L19 12z', move: 'M7.5 5v14L19 12z', gesture: 'right' },
  pause: { tint: box(6, 5, 4, 14, 1.2) + box(14, 5, 4, 14, 1.2), d: box(6, 5, 4, 14, 1.2) + box(14, 5, 4, 14, 1.2) },
  /* ---- fichiers et partage ---- */
  library: { tint: box(3.5, 3.5, 7, 7, 2) + box(13.5, 13.5, 7, 7, 2), d: box(13.5, 3.5, 7, 7, 2) + box(3.5, 13.5, 7, 7, 2) + box(13.5, 13.5, 7, 7, 2), move: box(3.5, 3.5, 7, 7, 2), gesture: 'tilt' },
  open: { tint: 'M6.5 11h14.8l-2.3 7.3a2 2 0 0 1-1.9 1.4H4.5z', d: 'M4.5 19.7A1.5 1.5 0 0 1 3 18.2V6a2 2 0 0 1 2-2h4l2.3 2.5H17a2 2 0 0 1 2 2V11', move: 'M6.5 11h14.8l-2.3 7.3a2 2 0 0 1-1.9 1.4H4.5z', gesture: 'up' },
  save: { tint: 'M7.5 13.5h9V21h-9z', d: 'M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7.5 21v-7.5h9V21', move: 'M8 3v5h7', gesture: 'down' },
  export: { tint: 'M4 14v4.5a2.5 2.5 0 0 0 2.5 2.5h11a2.5 2.5 0 0 0 2.5-2.5V14z', d: 'M4 14v4.5a2.5 2.5 0 0 0 2.5 2.5h11a2.5 2.5 0 0 0 2.5-2.5V14', move: 'M12 15.5V3.5M7 8.5l5-5 5 5', gesture: 'up' },
  share: { d: 'M10.5 13.5l3-3', move: 'M13 7.5l2-2a4.24 4.24 0 0 1 6 6l-2 2M11 16.5l-2 2a4.24 4.24 0 0 1-6-6l2-2', gesture: 'tilt' },
  print: { tint: box(3, 9, 18, 8, 2), d: `M7 9V3.5h10V9M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2`, move: 'M7 14h10v7H7z', gesture: 'down' },
  pdf: { tint: PAGE, d: `${PAGE}M14 3v5h5M8.5 13h7M8.5 16.5h5` },
  web: { tint: dot(12, 12, 9), d: `${dot(12, 12, 9)}M3 12h18`, move: 'M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', gesture: 'grow' },
  vector: { tint: box(3, 16, 5, 5, 1.2) + box(16, 3, 5, 5, 1.2), d: box(3, 16, 5, 5, 1.2) + box(16, 3, 5, 5, 1.2), move: 'M8 18.5c9 0 1-13 8-13', gesture: 'draw' },
  raster: { tint: PAGE, d: `${PAGE}M14 3v5h5M8 18l2.8-3.5 2 2.2 1.4-1.5L16.5 18z` },
  image: { tint: 'M3 16.5l4.8-5 4.7 5 3-3L21 18a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18z', d: `${box(3, 3.5, 18, 17, 3)}M3 16.5l4.8-5 4.7 5 3-3L21 18.5`, move: dot(15.5, 8.5, 1.75), gesture: 'up' },
  table: { tint: 'M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2.5H3z', d: `${SHEET}M3 9.5h18M3 14.75h18M9.5 9.5V20` },
  cards: { tint: 'M12 3l9 4.8-9 4.8-9-4.8z', d: 'M3 12.2l9 4.8 9-4.8M3 16.5l9 4.5 9-4.5', move: 'M12 3l9 4.8-9 4.8-9-4.8z', gesture: 'up' },
  text: { d: 'M4 6h16M4 12h11M4 18h14' },
  film: { tint: box(3, 9.5, 18, 11, 2.5), d: `${box(3, 9.5, 18, 11, 2.5)}M10.5 12.7v4.6l3.8-2.3z`, move: 'M3.3 8.8l16.5-4.5M7.5 7.6l1.8-3.3M12.6 6.2l1.8-3.3', gesture: 'lid' },
  /* ---- apparence et aide ---- */
  theme: { tint: 'M12 3a9 9 0 1 0 0 18c1.7 0 2.2-1.2 1.6-2.4-.7-1.5.2-3 1.9-3H18a3 3 0 0 0 3-3.2C20.7 7 16.8 3 12 3z', d: 'M12 3a9 9 0 1 0 0 18c1.7 0 2.2-1.2 1.6-2.4-.7-1.5.2-3 1.9-3H18a3 3 0 0 0 3-3.2C20.7 7 16.8 3 12 3z', solid: dot(7.7, 12, 1.25) + dot(10, 7.8, 1.25) + dot(14.8, 7.6, 1.25) },
  figure: { tint: dot(7.25, 16.75, 4), d: `${dot(7.25, 16.75, 4)}${box(13.5, 13, 7, 7.5, 1.5)}`, move: 'M12 3l4.5 7h-9z', gesture: 'turn' },
  keyboard: { tint: box(2.5, 6, 19, 12, 2.5), d: `${box(2.5, 6, 19, 12, 2.5)}M8 14.5h8`, solid: dot(6.5, 10, 1) + dot(10.2, 10, 1) + dot(13.8, 10, 1) + dot(17.5, 10, 1) },
  tip: { tint: 'M8.5 15.5c0-2-2.5-3-2.5-6.5a6 6 0 0 1 12 0c0 3.5-2.5 4.5-2.5 6.5z', d: 'M8.5 15.5c0-2-2.5-3-2.5-6.5a6 6 0 0 1 12 0c0 3.5-2.5 4.5-2.5 6.5zM9 18.5h6M10.5 21.5h3' },
  guide: { tint: 'M12 6.5C10 4.8 7 4.2 3 4.5V18c4-.3 7 .3 9 2z', d: 'M12 6.5C10 4.8 7 4.2 3 4.5V18c4-.3 7 .3 9 2 2-1.7 5-2.3 9-2V4.5c-4-.3-7 .3-9 2zM12 6.5V20' },
  help: { tint: dot(12, 12, 9), d: dot(12, 12, 9), move: 'M9.3 9.5a2.8 2.8 0 1 1 4 2.6c-.9.4-1.3 1-1.3 1.9', solid: dot(12, 17, 1.1), gesture: 'tilt' },
  review: { tint: box(3, 4, 5.5, 5.5, 1.5), d: 'M12 6.75h9M12 17.25h9', move: 'M3 6.8l2 2 3.5-4M3 17.3l2 2 3.5-4', gesture: 'draw' },
  wikidata: { tint: 'M5.5 3H18v15H5.5A2.5 2.5 0 0 0 3 20.5v-15A2.5 2.5 0 0 1 5.5 3z', d: 'M18 8V3H5.5A2.5 2.5 0 0 0 3 5.5v13A2.5 2.5 0 0 0 5.5 21H9M3 18.5A2.5 2.5 0 0 1 5.5 16H8', move: `${dot(15, 14.5, 3.5)}M17.6 17.1L21 20.5`, gesture: 'tilt' },
  agentSkill: { tint: 'M12 4.5l1.9 5.6 5.6 1.9-5.6 1.9L12 19.5l-1.9-5.6L4.5 12l5.6-1.9z', move: 'M12 4.5l1.9 5.6 5.6 1.9-5.6 1.9L12 19.5l-1.9-5.6L4.5 12l5.6-1.9z', d: 'M19 3v4M17 5h4M5 17v4M3 19h4', gesture: 'turn' },
  // La silhouette connue de GitHub : une marque ne se redessine pas.
  github: { d: 'M9 19c-4.3 1.3-4.3-2.2-6-2.7 M15 22v-3.9a3.4 3.4 0 0 0-.9-2.6c3-.3 6.2-1.5 6.2-6.9a5.4 5.4 0 0 0-1.5-3.7 5 5 0 0 0-.1-3.6s-1.2-.4-3.8 1.4a13 13 0 0 0-6.9 0C5.4.9 4.2 1.3 4.2 1.3a5 5 0 0 0-.1 3.6 5.4 5.4 0 0 0-1.5 3.7c0 5.4 3.2 6.6 6.2 6.9a3.4 3.4 0 0 0-.8 2.6V22' },
};

export function Icon({ name }: { name: IconName }): JSX.Element {
  const { tint, d, move, gesture, dashed, solid } = GLYPHS[name];
  return (
    <svg className="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {tint !== undefined && <path className="iconTint" d={tint} fill="currentColor" stroke="none" />}
      {d !== undefined && <path d={d} />}
      {dashed !== undefined && <path d={dashed} strokeDasharray="2.5 3.2" />}
      {solid !== undefined && <path d={solid} fill="currentColor" stroke="none" />}
      {move !== undefined && <path d={move} data-gesture={gesture} {...(gesture === 'draw' ? { pathLength: 1 } : {})} />}
    </svg>
  );
}
