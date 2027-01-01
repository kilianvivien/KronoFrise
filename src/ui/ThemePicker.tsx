/**
 * Choix du thème du document : des aperçus plutôt qu'une liste déroulante.
 *
 * Chaque carte montre le vrai papier du thème, sa ligne de base et une barre
 * de période, avec les couleurs résolues depuis `tokens.css` — ce que l'on
 * voit dans la carte est ce que l'on obtient sur la frise.
 */
import { useState, type JSX } from 'react';
import type { KronoDocument } from '../core/types';
import { faceById } from '../shared/faces';
import { markerPath, rectPath } from '../shared/marks';
import { THEMES, type Theme } from '../themes';
import { LOOKS, sameStyle, type Look } from '../themes/looks';
import { documentTheme } from '../themes/style';
import { backdrop } from '../themes/backdrop';
import { Marks } from '../renderer/Marks';
import { themeColors } from '../renderer/themeColors';
import { resolveToken } from './tokenValues';
import { PanelButton } from './fields';
import { M2, STYLE } from './strings';

export function ThemePicker({ value, onChange }: { value: string; onChange: (id: string) => void }): JSX.Element {
  return <fieldset className="themeGrid">
    <legend className="srOnly">{M2.theme}</legend>
    {THEMES.map((theme) => <button key={theme.id} type="button" className="themeCard"
      aria-pressed={value === theme.id} onClick={() => onChange(theme.id)}>
      <ThemePreview theme={theme} />
      <span>{theme.name}</span>
    </button>)}
  </fieldset>;
}

/** Neuf styles d'abord : assez pour donner envie, sans repousser le reste du panneau. */
const FIRST_LOOKS = 9;
export function LookPicker({ doc, onChange }: { doc: KronoDocument; onChange: (look: Look) => void }): JSX.Element {
  const current = LOOKS.findIndex((look) => look.themeId === doc.themeId && sameStyle(doc.style, look.style));
  const [all, setAll] = useState(current >= FIRST_LOOKS);
  return <><fieldset className="themeGrid lookGrid">
    <legend className="srOnly">{STYLE.looks}</legend>
    {LOOKS.slice(0, all ? LOOKS.length : FIRST_LOOKS).map((look) => <button key={look.id} type="button" className="themeCard" data-look={look.id}
      aria-pressed={doc.themeId === look.themeId && sameStyle(doc.style, look.style)} onClick={() => onChange(look)}>
      <ThemePreview theme={documentTheme(look)} id={look.id} />
      <span>{look.name}</span>
    </button>)}
  </fieldset>
    <PanelButton icon={all ? 'arrowUp' : 'chevronDown'} label={all ? STYLE.fewerLooks : STYLE.allLooks(LOOKS.length)} onClick={() => setAll(!all)} />
  </>;
}

export function ThemePreview({ theme, id = theme.id }: { theme: Theme; id?: string }): JSX.Element {
  const period = themeColors('brique', theme), event = themeColors('ardoise', theme), ink = resolveToken(theme.axisInk);
  const { shape } = theme, drop = (path: string): JSX.Element | false => theme.shadow === true && <path d={path} fill={ink} transform="translate(1.6 1.6)" />;
  const bar = rectPath(8, 9, 46, 9, shape.bar / 2.2), chip = rectPath(30, 22, 34, 8, shape.chip / 2.2);
  return <svg viewBox="0 0 96 44" aria-hidden="true">
    <rect width={96} height={44} rx={4} fill={resolveToken(theme.paper)} />
    {theme.backdrop !== undefined && <svg width={96} height={44} viewBox="0 0 240 110"><Marks id={`preview-${id}`} marks={backdrop(theme, 240, 110)} /></svg>}
    {drop(bar)}<path d={bar} fill={period.fill} stroke={period.base} strokeWidth={shape.stroke} />
    {drop(chip)}<path d={chip} fill={event.fill} stroke={event.base} strokeWidth={shape.stroke} />
    <line x1={6} y1={36} x2={90} y2={36} stroke={ink} strokeWidth={Math.max(1.25, shape.axis / 2)} />
    {[14, 30, 46, 62, 78].map((x) => <line key={x} x1={x} y1={36} x2={x} y2={39.5} stroke={resolveToken(theme.rulerInkMinor)} strokeWidth={1} />)}
    {theme.custom === true && <>
      <path d={markerPath(theme.marker ?? 'dot', 46, 36, 2.2 * (theme.markerScale ?? 1))} fill={event.base} />
      <text x={89} y={22} textAnchor="end" style={{ fill: ink, fontFamily: faceById(theme.titleFace ?? theme.face).family, fontSize: 15, fontWeight: 600 }}>Aa</text>
    </>}
  </svg>;
}
