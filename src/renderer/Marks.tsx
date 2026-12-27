/** Les marques de `shared/marks.ts`, en SVG. Le PDF a son pendant : `export/pdfMarks.ts`. */
import type { JSX } from 'react';
import type { Mark, PathTextMark } from '../shared/marks';
import { FONT_DOC } from './style';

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
    case 'image': return <image href={mark.src} x={mark.x} y={mark.y} width={mark.width} height={mark.height} preserveAspectRatio="xMidYMid slice"
      clipPath={`inset(0 round ${mark.radius ?? 0}px)`} />;
    case 'text': return <text x={mark.x} y={mark.y} style={{ ...textStyle(mark), textAnchor: mark.anchor ?? 'start', ...(mark.opacity === undefined ? {} : { opacity: mark.opacity }) }}
      {...(mark.rotate === undefined ? {} : { transform: `rotate(${mark.rotate} ${mark.x} ${mark.y})` })}>{mark.text}</text>;
    case 'pathText': return <PathText mark={mark} id={id} />;
  }
}

function textStyle({ size, color, bold }: { size: number; color: string; bold?: boolean }) {
  return { fill: color, fontFamily: FONT_DOC, fontSize: size, fontWeight: bold ? 600 : 400, fontVariantNumeric: 'tabular-nums' as const };
}

function PathText({ mark, id }: { mark: PathTextMark; id: string }): JSX.Element {
  return <>
    <defs><path id={id} d={`M ${mark.points.map(([x, y]) => `${x} ${y}`).join(' L ')}`} /></defs>
    <text style={{ ...textStyle(mark), textAnchor: 'middle' }}><textPath href={`#${id}`} startOffset="50%">{mark.text}</textPath></text>
  </>;
}
