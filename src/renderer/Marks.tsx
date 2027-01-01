/** Les marques de `shared/marks.ts`, en SVG. Le PDF a son pendant : `export/pdfMarks.ts`. */
import type { JSX } from 'react';
import { imageAspect, imageOutline, rectPath, type ImageMark, type Mark, type PathTextMark } from '../shared/marks';
import { PRINT_EDGE, PRINT_WHITE } from '../shared/palette';
import { svgMatrix, tintMatrix } from '../shared/tint';
import type { Theme } from '../themes';
import { resolveToken } from '../ui/tokenValues';
import { FONT_DOC, FONT_TITLE } from './style';

export function Marks({ marks, id = 'm' }: { marks: readonly Mark[]; id?: string }): JSX.Element {
  return <>{marks.map((mark, index) => <MarkNode key={index} mark={mark} id={`${id}-${index}`} />)}</>;
}

function MarkNode({ mark, id }: { mark: Mark; id: string }): JSX.Element {
  switch (mark.kind) {
    case 'path': return <path d={mark.d} fill={mark.fill ?? 'none'} {...(mark.stroke === undefined ? {} : { stroke: mark.stroke, strokeWidth: mark.width ?? 1 })}
      {...(mark.dash ? { strokeDasharray: mark.dash.join(' ') } : {})} {...(mark.opacity === undefined ? {} : { opacity: mark.opacity })}
      {...(mark.round ? { strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const } : {})} />;
    case 'circle': return <circle cx={mark.x} cy={mark.y} r={mark.r} fill={mark.fill ?? 'none'} {...(mark.stroke === undefined ? {} : { stroke: mark.stroke, strokeWidth: mark.width ?? 1 })}
      {...(mark.opacity === undefined ? {} : { opacity: mark.opacity })} />;
    case 'image': return <ImageNode mark={mark} />;
    case 'text': return <text x={mark.x} y={mark.y} style={{ ...textStyle(mark), textAnchor: mark.anchor ?? 'start', ...(mark.opacity === undefined ? {} : { opacity: mark.opacity }) }}
      {...(mark.rotate === undefined ? {} : { transform: `rotate(${mark.rotate} ${mark.x} ${mark.y})` })}>{mark.text}</text>;
    case 'pathText': return <PathText mark={mark} id={id} />;
  }
}

function textStyle({ size, color, bold, title }: { size: number; color: string; bold?: boolean; title?: boolean }) {
  return { fill: color, fontFamily: title ? FONT_TITLE : FONT_DOC, fontSize: size, fontWeight: bold ? 600 : 400, fontVariantNumeric: 'tabular-nums' as const };
}

function PathText({ mark, id }: { mark: PathTextMark; id: string }): JSX.Element {
  return <>
    <defs><path id={id} d={`M ${mark.points.map(([x, y]) => `${x} ${y}`).join(' L ')}`} /></defs>
    <text style={{ ...textStyle(mark), textAnchor: 'middle' }}><textPath href={`#${id}`} startOffset="50%">{mark.text}</textPath></text>
  </>;
}

/**
 * Découpes et teintes portent un nom tiré de leur contenu : deux frises sur la
 * même page peuvent définir le même sans se gêner, puisqu'il dit la même chose.
 */
function ImageNode({ mark }: { mark: ImageMark }): JSX.Element {
  const outline = mark.shape === undefined ? undefined : imageOutline(mark);
  const clip = outline === undefined ? undefined : `cut-${digest(outline)}`;
  const matrix = mark.tint === undefined ? undefined : svgMatrix(tintMatrix(mark.tint, mark.inks ?? ['#000000', '#FFFFFF']));
  const filter = matrix === undefined ? undefined : `tint-${digest(matrix)}`;
  return <>
    {(clip !== undefined || filter !== undefined) && <defs>
      {clip !== undefined && <clipPath id={clip}><path d={outline} /></clipPath>}
      {filter !== undefined && <filter id={filter} colorInterpolationFilters="sRGB"><feColorMatrix values={matrix} /></filter>}
    </defs>}
    {mark.mat !== undefined && <path d={rectPath(mark.mat.x, mark.mat.y, mark.mat.width, mark.mat.height, 1.5)} fill={PRINT_WHITE} stroke={PRINT_EDGE} strokeWidth={0.75} />}
    <image href={mark.src} x={mark.x} y={mark.y} width={mark.width} height={mark.height} preserveAspectRatio={imageAspect(mark)}
      clipPath={clip === undefined ? `inset(0 round ${mark.radius ?? 0}px)` : `url(#${clip})`} {...(filter === undefined ? {} : { filter: `url(#${filter})` })}
      {...(mark.opacity === undefined ? {} : { opacity: mark.opacity })} />
    {mark.stroke !== undefined && <path d={imageOutline(mark)} fill="none" stroke={mark.stroke} strokeWidth={1.5} />}
  </>;
}
function digest(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

/** L'image d'un élément ; la mise en page ne connaît que son nom de couleur, le filet et les deux tons prennent la vraie. */
export function Picture({ mark, color, theme }: { mark: ImageMark; color: string; theme: Theme }): JSX.Element {
  const node = <ImageNode mark={{ ...mark, inks: [color, resolveToken(theme.paper)], ...(mark.stroke === undefined ? {} : { stroke: color }) }} />;
  return theme.monochrome === true ? <g filter="url(#journal-monochrome)">{node}</g> : node;
}
