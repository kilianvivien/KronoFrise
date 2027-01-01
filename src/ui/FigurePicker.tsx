/** Choix de la représentation : un croquis de chaque dessin, dans la couleur du thème choisi. */
import type { JSX } from 'react';
import { FIGURE_IDS, type FigureId } from '../core/types';
import { themeColors } from '../renderer/themeColors';
import type { Theme } from '../themes';
import { FIGURES } from './strings';
import { resolveToken } from './tokenValues';

type Choice = FigureId | 'bands';

export function FigurePicker({ value, theme, onChange }: { value: FigureId | undefined; theme: Theme; onChange: (figure: FigureId | null) => void }): JSX.Element {
  const current: Choice = value ?? 'bands';
  return <>
    <fieldset className="themeGrid">
      <legend className="srOnly">{FIGURES.title}</legend>
      {(['bands', ...FIGURE_IDS] as const).map((id) => <button key={id} type="button" className="themeCard" data-figure={id}
        aria-pressed={current === id} title={FIGURES.hints[id]} onClick={() => { if (id !== current) onChange(id === 'bands' ? null : id); }}>
        <FigureSketch id={id} theme={theme} /><span>{FIGURES.names[id]}</span>
      </button>)}
    </fieldset>
    <p className="figureHint" role="status">{FIGURES.hints[current]}</p>
  </>;
}

/** Croquis 96 × 52 : la forme d'abord, trois couleurs d'éléments pour la lire. */
export function FigureSketch({ id, theme }: { id: Choice; theme: Theme }): JSX.Element {
  const [a, b, c] = ['brique', 'ocre', 'ardoise'].map((color) => themeColors(color, theme)) as [ReturnType<typeof themeColors>, ReturnType<typeof themeColors>, ReturnType<typeof themeColors>];
  const ink = resolveToken(theme.axisInk), line = resolveToken(theme.rulerInkMinor);
  const chip = (x: number, y: number, w: number, tone: typeof a, h = 7): JSX.Element => <rect x={x} y={y} width={w} height={h} rx={1.5} fill={tone.fill} stroke={tone.base} />;
  const art: Record<Choice, JSX.Element> = {
    bands: <>{chip(10, 8, 34, a)}{chip(46, 8, 38, b)}{chip(26, 20, 24, c)}<path d="M8 42H88M20 42v3M36 42v3M52 42v3M68 42v3" stroke={ink} /><path d="M58 28V42" stroke={a.base} />{chip(56, 22, 24, a)}</>,
    median: <><rect x={8} y={24} width={80} height={5} rx={2} fill={ink} /><path d="M20 12V24M64 12V24M42 29V40M76 29V40" stroke={line} />{chip(16, 7, 24, a)}{chip(58, 7, 24, c)}{chip(38, 38, 24, b)}{chip(68, 38, 18, a)}</>,
    column: <><path d="M45 5V47M51 5V47" stroke={ink} />{chip(12, 9, 26, a)}{chip(58, 16, 26, b)}{chip(14, 26, 24, c)}{chip(58, 36, 22, a)}<path d="M38 12.5H45M51 20H58M38 30H45M51 40H58" stroke={line} /></>,
    serpentine: <><path d="M10 11H78a7.5 7.5 0 0 1 0 15H18a7.5 7.5 0 0 0 0 15H86" fill="none" stroke={ink} strokeWidth={7} strokeLinecap="round" /><path d="M10 11H78a7.5 7.5 0 0 1 0 15H18a7.5 7.5 0 0 0 0 15H86" fill="none" stroke={resolveToken(theme.paper)} strokeWidth={5} strokeLinecap="round" /><path d="M24 11H54" stroke={a.base} strokeWidth={4} /><path d="M66 26H34" stroke={b.base} strokeWidth={4} /><path d="M40 41H74" stroke={c.base} strokeWidth={4} /></>,
    dial: <><circle cx={48} cy={26} r={18} fill="none" stroke={line} strokeWidth={5} pathLength={100} strokeDasharray="92 8" transform="rotate(-76 48 26)" opacity={0.5} />
      <circle cx={48} cy={26} r={18} fill="none" stroke={a.base} strokeWidth={5} pathLength={100} strokeDasharray="22 78" transform="rotate(-40 48 26)" /><circle cx={48} cy={26} r={18} fill="none" stroke={c.base} strokeWidth={5} pathLength={100} strokeDasharray="30 70" transform="rotate(60 48 26)" />{chip(74, 12, 16, a)}{chip(6, 32, 16, c)}</>,
    spiral: <path d="M48 26c0-3 5-3 6 1 1 6-7 9-12 5-7-6-2-17 8-17 13 0 18 14 11 22-9 10-27 6-31-6C26 16 38 4 52 5" fill="none" stroke={a.base} strokeWidth={4} strokeLinecap="round" />,
    cards: <>{[a, b, c, b, c, a].map((tone, i) => <g key={i}><rect x={9 + (i % 3) * 27} y={6 + Math.floor(i / 3) * 21} width={23} height={18} rx={2} fill={tone.fill} stroke={tone.base} /><path d={`M${12 + (i % 3) * 27} ${19 + Math.floor(i / 3) * 21}h17`} stroke={tone.base} /></g>)}</>,
    river: <><path d="M0 30C14 12 28 12 42 27S72 44 96 20" stroke={c.fill} strokeWidth={15} /><path d="M0 22.5C14 4.5 28 4.5 44 19S72 36 96 12.5M0 37.5C14 19.5 28 19.5 40 35S72 52 96 27.5" stroke={c.base} /><path d="M14 23C22 17 30 19 38 26" stroke={a.base} strokeWidth={4} /><path d="M56 35C66 38 76 35 86 28" stroke={b.base} strokeWidth={4} />{chip(40, 5, 22, a)}{chip(18, 40, 22, b)}</>,
    table: <><rect x={8} y={6} width={80} height={7} rx={1.5} fill={ink} /><path d="M8 28H88M8 46H88M30 13V46M50 13V46M70 13V46" stroke={line} />{chip(33, 17, 14, a)}{chip(53, 17, 14, b)}{chip(12, 17, 12, c, 5)}{chip(12, 34, 12, c, 5)}{chip(33, 33, 34, b)}{chip(73, 33, 12, a)}</>,
  };
  return <svg viewBox="0 0 96 52" aria-hidden="true" fill="none"><rect width={96} height={52} rx={4} fill={resolveToken(theme.paper)} />{art[id]}</svg>;
}
