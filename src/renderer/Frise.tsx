/**
 * Le rendu de la frise : `SceneGraph → SVG`.
 *
 * C'est le seul dessin de l'application (docs/format.md §9) : l'écran, le SVG
 * exporté, le PNG et le PDF passent tous par ce composant, ce qui garantit
 * que l'on imprime exactement ce que l'on voit.
 */
import type { CSSProperties, JSX, ReactNode } from 'react';
import { resolveToken } from '../ui/tokenValues';
import type { SceneGraph } from '../layout/scene';
import { MANUEL_SCOLAIRE, type Theme } from '../themes/index';
import { faceById } from '../shared/faces';
import { EventConnector, EventNode } from './EventNode';
import { Lanes } from './Lanes';
import { PeriodNode } from './PeriodNode';
import { Ruler } from './Ruler';
import { TitleBlock } from './TitleBlock';
import { Marks } from './Marks';
import { backdrop } from '../themes/backdrop';

export interface FriseProps {
  scene: SceneGraph;
  children?: ReactNode;
  theme?: Theme;
  /** titre accessible du document */
  title: string;
  /**
   * Export PNG à fond transparent (PLAN.md §3.6) : le papier du thème n'est
   * pas peint. Le reste du dessin est strictement identique.
   */
  transparent?: boolean;
  /** film : une couche à la fois, ou un seul élément (`film/cels.ts`) */
  only?: { layer: 'base' | 'under' | 'over'; id?: string };
}

/** Les variables que tout le dessin d'un document lit : son papier, ses encres, sa fonte. */
export function documentVariables(theme: Theme): CSSProperties {
  const ink = resolveToken(theme.axisInk), ruler = resolveToken(theme.rulerInk), minor = resolveToken(theme.rulerInkMinor);
  return {
    '--paper': resolveToken(theme.paper), '--paper-line': resolveToken(theme.paperLine),
    '--ink': ink, '--ink-muted': ruler, '--ink-faint': minor,
    '--text-primary': ink, '--text-secondary': ruler, '--text-tertiary': minor,
    '--font-doc': faceById(theme.face).family,
    '--font-title': faceById(theme.titleFace ?? theme.face).family,
  } as CSSProperties;
}

/** Un élément qui arrive : un fondu, et quelques pixels de montée. */
export function Appearing({ share, children }: { share: number | undefined; children: ReactNode }): JSX.Element | null {
  if (share === undefined || share >= 1) return <>{children}</>;
  if (share <= 0) return null;
  return <g opacity={share} transform={`translate(0 ${Math.round((1 - share) * 140) / 10})`}>{children}</g>;
}

export function Frise({ scene, theme = MANUEL_SCOLAIRE, title, children, transparent = false, only }: FriseProps): JSX.Element {
  const shows = (layer: 'base' | 'under' | 'over', id?: string): boolean => only === undefined || (only.layer === layer && (id === undefined || only.id === undefined || only.id === id));
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={scene.width}
      height={scene.height}
      viewBox={`0 0 ${scene.width} ${scene.height}`}
      role={children ? "group" : "img"}
      aria-label={title}
      style={{ display: 'block', ...(transparent ? {} : { background: resolveToken(theme.paper) }), ...documentVariables(theme) }}
    >
      <title>{title}</title>
      {theme.monochrome === true && <defs><filter id="journal-monochrome"><feColorMatrix type="saturate" values="0" /></filter></defs>}
      {!transparent && <rect x={0} y={0} width={scene.width} height={scene.height} fill={theme.paper} />}
      {!transparent && (theme.backdrop ?? theme.photo) !== undefined && <g aria-hidden="true"><Marks id="paper" marks={backdrop(theme, scene.width, scene.height)} /></g>}
      {shows('base') && scene.title && <TitleBlock title={scene.title} />}
      {shows('base') && <Lanes scene={scene} theme={theme} />}
      {/* Les connecteurs d'abord : ils passent derrière toutes les puces. */}
      <g aria-hidden="true">
        {scene.events.filter((event) => shows('under', event.itemId)).map((event) => <EventConnector key={event.itemId} event={event} theme={theme} />)}
      </g>
      {[
        ...scene.periods.map((period) => ({ id: period.itemId, x: period.x0, node: <PeriodNode key={period.itemId} period={period} theme={theme} /> })),
        ...scene.events.map((event) => ({ id: event.itemId, x: event.x, node: <EventNode key={event.itemId} event={event} theme={theme} /> })),
      ].filter((item) => shows('over', item.id)).sort((a, b) => a.x - b.x || a.id.localeCompare(b.id)).map((item) => item.node)}
      {shows('base') && <Ruler scene={scene} width={theme.shape.axis} />}
      {children}
    </svg>
  );
}
