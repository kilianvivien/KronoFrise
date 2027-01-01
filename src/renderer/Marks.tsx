/** Les marques de `shared/marks.ts`, en SVG. Le PDF a son pendant : `export/pdfMarks.ts`. */
import type { JSX } from 'react';
import { imageAspect, type ImageMark, type Mark, type PathTextMark } from '../shared/marks';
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
    case 'image': return <>
      <image href={mark.src} x={mark.x} y={mark.y} width={mark.width} height={mark.height} preserveAspectRatio={imageAspect(mark)}
        clipPath={`inset(0 round ${mark.radius ?? 0}px)`} {...(mark.opacity === undefined ? {} : { opacity: mark.opacity })} />
      {mark.stroke !== undefined && <rect x={mark.x} y={mark.y} width={mark.width} height={mark.height} rx={mark.radius ?? 0} fill="none" stroke={mark.stroke} strokeWidth={1.5} />}
    </>;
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

/** L'image d'un élément ; la mise en page ne connaît que son nom de couleur, le filet prend la vraie. */
export function Picture({ mark, color, monochrome }: { mark: ImageMark; color: string; monochrome: boolean }): JSX.Element {
  const node = <MarkNode mark={{ ...mark, ...(mark.stroke === undefined ? {} : { stroke: color }) }} id="" />;
  return monochrome ? <g filter="url(#journal-monochrome)">{node}</g> : node;
}
