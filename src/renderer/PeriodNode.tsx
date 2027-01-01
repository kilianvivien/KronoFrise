/**
 * Période — DESIGN.md §4 : barre pleine, accolade ou flèche ; libellé dedans
 * si la largeur le permet, sinon à droite ; bords flous en dégradé.
 */
import { useId, type JSX } from 'react';
import { EDITOR, WORKSHEET } from '../ui/strings';
import type { ScenePeriod } from '../layout/scene';
import { MANUEL_SCOLAIRE, type Theme } from '../themes';
import { fillPaint, FillPattern } from './FillPattern';
import { Picture } from './Marks';
import { MaskLine } from './MaskLine';
import { themeColors } from './themeColors';
import { maskedChipStyle, periodDatesStyle, periodLabelStyle } from './style';
import { SHADOW_OFFSET } from '../shared/marks';
import { arrowPath, bracketPath, castsShadow, FUZZY_LENGTH, PERIOD_LABEL_PADDING as LABEL_PADDING } from './shapes';

export function PeriodNode({ period, theme = MANUEL_SCOLAIRE }: { period: ScenePeriod; theme?: Theme }): JSX.Element {
  const patternId = `period-fill-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const paint = fillPaint(period.color, theme, period.fillStyle, patternId);
  // Fiche élève (DESIGN.md §5) : barre en papier bordée de tirets.
  const masked = period.maskLabel === true || period.maskDate === true;
  const { base, fill, text } = masked
    ? { base: paint.base, fill: 'var(--paper)', text: themeColors(period.color, theme).onPaper }
    : paint;
  const labelText = masked || period.shape === 'bracket' || !period.labelInside ? themeColors(period.color, theme).onPaper : text;
  const label = EDITOR.periodAccessible(
    period.maskLabel === true ? WORKSHEET.blank : period.label,
    period.maskDate === true ? WORKSHEET.blank : period.datesLabel,
  );
  return (
    <g data-item-id={period.itemId} role="button" aria-label={label} tabIndex={0}>
      {period.shape !== 'bracket' && <FillPattern id={patternId} style={period.fillStyle} color={period.color} theme={theme} />}
      {period.shape === 'bracket' ? (
        <Bracket period={period} base={base} />
      ) : (
        <Bar period={period} base={base} fill={fill} masked={masked} theme={theme} />
      )}
      {period.picture && <Picture mark={period.picture} color={base} monochrome={theme.monochrome === true} />}
      <Labels period={period} text={labelText} masked={masked} />
    </g>
  );
}

function Bar({ period, base, fill, masked, theme }: { period: ScenePeriod; base: string; fill: string; masked: boolean; theme: Theme }): JSX.Element {
  const width = Math.max(period.x1 - period.x0, 1);
  const maskId = `fuzzy-${period.itemId}`;
  const needsMask = period.fuzzyStart || period.fuzzyEnd;
  const shape =
    period.shape === 'arrow' ? (
      <path
        d={arrowPath(period.x0, period.y, width, period.height)}
        fill={fill}
        strokeWidth={masked ? Math.max(theme.shape.stroke, 1) : theme.shape.stroke}
        {...(masked ? maskedChipStyle : { stroke: base })}
        {...(needsMask ? { mask: `url(#${maskId})` } : {})}
      />
    ) : (
      <rect
        x={period.x0}
        y={period.y}
        width={width}
        height={period.height}
        rx={theme.shape.bar}
        fill={fill}
        strokeWidth={masked ? Math.max(theme.shape.stroke, 1) : theme.shape.stroke}
        {...(masked ? maskedChipStyle : { stroke: base })}
        {...(needsMask ? { mask: `url(#${maskId})` } : {})}
      />
    );

  return (
    <>
      {needsMask && (
        <defs>
          <linearGradient id={`${maskId}-grad`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="white" stopOpacity={period.fuzzyStart ? 0 : 1} />
            <stop
              offset={Math.min(FUZZY_LENGTH / width, 0.45)}
              stopColor="white"
              stopOpacity={1}
            />
            <stop
              offset={1 - Math.min(FUZZY_LENGTH / width, 0.45)}
              stopColor="white"
              stopOpacity={1}
            />
            <stop offset="1" stopColor="white" stopOpacity={period.fuzzyEnd ? 0 : 1} />
          </linearGradient>
          <mask id={maskId}>
            <rect
              x={period.x0}
              y={period.y}
              width={width}
              height={period.height}
              fill={`url(#${maskId}-grad)`}
            />
          </mask>
        </defs>
      )}
      {/* Un bord qui s'estompe ne porte pas d'ombre : elle le trahirait. */}
      {!needsMask && castsShadow(theme, period.fillStyle) && (period.shape === 'arrow'
        ? <path d={arrowPath(period.x0 + SHADOW_OFFSET, period.y + SHADOW_OFFSET, width, period.height)} fill="var(--ink)" />
        : <rect x={period.x0 + SHADOW_OFFSET} y={period.y + SHADOW_OFFSET} width={width} height={period.height} rx={theme.shape.bar} fill="var(--ink)" />)}
      {shape}
    </>
  );
}

/** Accolade : un trait le long du haut, retourné vers le bas aux extrémités. */
function Bracket({ period, base }: { period: ScenePeriod; base: string }): JSX.Element {
  const top = period.y;
  return (
    <path
      d={bracketPath(period.x0, period.x1, top)}
      fill="none"
      stroke={base}
      strokeWidth={1.5}
      strokeLinecap="round"
    />
  );
}

function Labels({ period, text, masked }: { period: ScenePeriod; text: string; masked: boolean }): JSX.Element {
  const centerY = period.y + period.height / 2 + 4;
  if (period.shape === 'bracket') {
    const left = (period.x0 + period.x1 - period.labelWidth) / 2;
    return period.maskLabel === true ? (
      <MaskLine x={left} y={period.y - 4} width={period.labelWidth} />
    ) : (
      <text x={(period.x0 + period.x1) / 2} y={period.y - 4} style={periodLabelStyle(text)}>
        {period.label}
      </text>
    );
  }
  // Le libellé est centré : la ligne à compléter part donc de son bord gauche.
  const labelLeft = period.labelInside ? period.labelX - period.labelWidth / 2 : period.labelX;
  return (
    <>
      {period.maskLabel === true ? (
        <MaskLine x={labelLeft} y={centerY} width={period.labelWidth} />
      ) : (
        <text
          x={period.labelX}
          y={centerY}
          style={{
            ...periodLabelStyle(text),
            ...(period.labelInside ? {} : { textAnchor: 'start' as const }),
          }}
        >
          {period.label}
        </text>
      )}
      {period.labelInside && period.showDates && (period.maskDate === true ? (
        <MaskLine x={period.x1 - LABEL_PADDING - period.datesWidth} y={centerY} width={period.datesWidth} />
      ) : (
        <text x={period.x1 - LABEL_PADDING} y={centerY} style={{ ...periodDatesStyle(text), ...(!masked && period.fillStyle === 'solid' ? { opacity: 1 } : {}) }}>
          {period.datesLabel}
        </text>
      ))}
    </>
  );
}
