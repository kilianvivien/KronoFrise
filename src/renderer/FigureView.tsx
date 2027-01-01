/** Une figure en SVG : le papier du thème, le fond, puis chaque élément dans l'ordre chronologique. */
import type { CSSProperties, JSX, ReactNode } from 'react';
import type { Box, Figure } from '../figures';
import { MANUEL_SCOLAIRE, type Theme } from '../themes';
import { backdrop } from '../themes/backdrop';
import { resolveToken } from '../ui/tokenValues';
import { Appearing, documentVariables } from './Frise';
import { Marks } from './Marks';

export interface FigureViewProps {
  figure: Figure;
  title: string;
  theme?: Theme;
  transparent?: boolean;
  appear?: ReadonlyMap<string, number>;
  /** film : une couche à la fois, ou un seul élément */
  only?: { layer: 'base' | 'under' | 'over'; id?: string };
  /** fenêtre de vue ; absente, la figure entière à sa taille */
  view?: Box;
  children?: ReactNode;
  style?: CSSProperties;
}

export function FigureView({ figure, title, theme = MANUEL_SCOLAIRE, transparent = false, appear, only, view, children, style }: FigureViewProps): JSX.Element {
  const { width, height } = figure, items = only?.id === undefined ? figure.items : figure.items.filter((item) => item.id === only.id);
  return <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={view ? `${view.x} ${view.y} ${view.width} ${view.height}` : `0 0 ${width} ${height}`}
    role="group" aria-label={title} style={{ display: 'block', ...(transparent ? {} : { background: resolveToken(theme.paper) }), ...documentVariables(theme), ...style }}>
    {!transparent && <rect width={width} height={height} fill={resolveToken(theme.paper)} />}
    {!transparent && (theme.backdrop ?? theme.photo) !== undefined && <g aria-hidden="true"><Marks id="paper" marks={backdrop(theme, width, height)} /></g>}
    {only?.layer !== 'under' && only?.layer !== 'over' && <g aria-hidden="true"><Marks id="base" marks={figure.base} /></g>}
    {only?.layer !== 'base' && only?.layer !== 'over' && <g aria-hidden="true">{items.map((item) => <Appearing key={item.id} share={appear?.get(item.id)}><g data-under={item.id}><Marks id={`u${item.id}`} marks={item.under} /></g></Appearing>)}</g>}
    {only?.layer !== 'base' && only?.layer !== 'under' && items.map((item) => <Appearing key={item.id} share={appear?.get(item.id)}>
      <g data-item-id={item.id} data-item-kind={item.kind} tabIndex={0} role="button" aria-label={item.name}><Marks id={`o${item.id}`} marks={item.over} /></g>
    </Appearing>)}
    {children}
  </svg>;
}
