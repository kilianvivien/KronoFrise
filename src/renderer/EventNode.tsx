/**
 * Événement — DESIGN.md §4 : pastille sur la ligne d'ancrage, connecteur
 * vertical, puce de libellé (ou carte illustrée). Le texte est un vrai nœud
 * SVG `<text>` : sélectionnable, lisible par un lecteur d'écran, jamais
 * vectorisé (DESIGN.md §7).
 */
import { useId, type JSX } from 'react';
import { EDITOR, WORKSHEET } from '../ui/strings';
import { EVENT_DOT_SIZE } from '../layout/metrics';
import type { SceneEvent } from '../layout/scene';
import { MANUEL_SCOLAIRE, type Theme } from '../themes';
import { fillPaint, FillPattern } from './FillPattern';
import { themeColors } from './themeColors';
import { markerPath, SHADOW_OFFSET } from '../shared/marks';
import { Picture } from './Marks';
import { MaskLine } from './MaskLine';
import { Rows } from './Rows';
import {
  CHIP_PADDING_X, CIRCA_DASH, CONNECTOR_OPACITY, castsShadow,
  chipDateBaseline, chipLabelBaseline, labelRows,
} from './shapes';
import { chipDateStyle, chipTextStyle, maskedChipStyle } from './style';

/**
 * Le connecteur d'un événement — tracé **avant** toutes les puces, dans une
 * passe séparée : un trait qui monte vers une rangée haute traversait sinon
 * les puces des rangées basses dessinées après lui.
 */
export function EventConnector({ event, theme = MANUEL_SCOLAIRE }: { event: SceneEvent; theme?: Theme }): JSX.Element {
  const { base } = themeColors(event.color, theme);
  return (
    <line
      data-under={event.itemId}
      x1={event.x}
      x2={event.x}
      y1={event.dotY}
      y2={event.chip.y + event.chip.height}
      stroke={base}
      strokeWidth={1}
      strokeOpacity={CONNECTOR_OPACITY}
      {...(event.circa ? { strokeDasharray: CIRCA_DASH } : {})}
    />
  );
}

export function EventNode({ event, theme = MANUEL_SCOLAIRE }: { event: SceneEvent; theme?: Theme }): JSX.Element {
  const patternId = `event-fill-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const paint = fillPaint(event.color, theme, event.fillStyle, patternId);
  // Fiche élève (DESIGN.md §5) : la puce redevient du papier bordé de tirets,
  // et le texte caché laisse une ligne à compléter.
  const masked = event.maskLabel === true || event.maskDate === true;
  const { base, fill, text } = masked
    ? { base: paint.base, fill: 'var(--paper)', text: themeColors(event.color, theme).onPaper }
    : paint;
  const hasImage = event.picture !== undefined;
  const area = event.textBox ?? event.chip, textLeft = area.x + CHIP_PADDING_X;
  const rows = labelRows(event, chipLabelBaseline(area.y, area.height, event.showDate, event.labelLines?.length));
  // Le nom accessible suit le masque : la fiche ne souffle pas la réponse.
  const label = EDITOR.eventAccessible(
    event.maskLabel === true ? WORKSHEET.blank : event.label,
    event.maskDate === true ? WORKSHEET.blank : event.dateLabel,
  );

  return (
    <g data-item-id={event.itemId} role="button" aria-label={label} tabIndex={0}>
      <FillPattern id={patternId} style={event.fillStyle} color={event.color} theme={theme} />
      {castsShadow(theme, event.fillStyle) && <rect x={event.chip.x + SHADOW_OFFSET} y={event.chip.y + SHADOW_OFFSET} width={event.chip.width} height={event.chip.height}
        rx={hasImage ? theme.shape.card : theme.shape.chip} fill="var(--ink)" />}
      <rect
        x={event.chip.x}
        y={event.chip.y}
        width={event.chip.width}
        height={event.chip.height}
        rx={hasImage ? theme.shape.card : theme.shape.chip}
        fill={fill}
        strokeWidth={masked ? Math.max(theme.shape.stroke, 1) : theme.shape.stroke}
        {...(masked ? maskedChipStyle : { stroke: base })}
      />

      {event.picture && <Picture mark={event.picture} color={base} theme={theme} />}

      {event.maskLabel === true
        ? rows.map(({ y }) => <MaskLine key={y} x={textLeft} y={y} width={event.labelWidth} />)
        : <text x={textLeft} y={rows[0]!.y} style={chipTextStyle(text)}><Rows rows={rows} x={textLeft} /></text>}

      {event.showDate && (event.maskDate === true ? (
        <MaskLine x={textLeft} y={chipDateBaseline(area.y, rows.length)} width={event.dateWidth} />
      ) : (
        <text x={textLeft} y={chipDateBaseline(area.y, rows.length)} style={{ ...chipDateStyle(text), ...(!masked && event.fillStyle === 'solid' ? { opacity: 1 } : {}) }}>
          {event.dateLabel}
        </text>
      ))}

      {/* La pastille passe après le connecteur pour le masquer proprement. */}
      <path d={markerPath(theme.marker ?? 'dot', event.x, event.dotY, (EVENT_DOT_SIZE / 2) * (theme.markerScale ?? 1))} fill={base} stroke="var(--paper)" strokeWidth={1.5} />
    </g>
  );
}
