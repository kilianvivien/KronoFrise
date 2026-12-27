/**
 * Les illustrations des guides : la scène de l'accueil quand elle montre déjà
 * le geste, sinon une planche dessinée avec les vraies couleurs et les vrais
 * croquis. Décoratives : les étapes disent la même chose.
 */
import type { JSX } from 'react';
import { FIGURE_IDS } from '../core/types';
import { THEMES, themeById } from '../themes';
import { FigureSketch } from './FigurePicker';
import { ThemePreview } from './ThemePicker';
import type { GuideArtId } from './guides';
import { ink, resolveBase, tint } from './palette';
import { StagePlayer } from './StagePlayer';
import { FIGURES, GUIDES } from './strings';
import styles from './Guide.module.css';

export function GuideArt({ art }: { art: GuideArtId }): JSX.Element {
  if ('stage' in art) return <StagePlayer chapter={art.stage} />;
  if (art.drawn === 'figures') return <div className={styles.gallery} aria-hidden="true">
    {(['bands', ...FIGURE_IDS] as const).map((id, i) => <figure key={id} style={{ animationDelay: `${i * 60}ms` }}><FigureSketch id={id} theme={themeById('manuel-scolaire')} /><figcaption>{FIGURES.names[id]}</figcaption></figure>)}
  </div>;
  if (art.drawn === 'themes') return <div className={styles.gallery} data-dense="true" aria-hidden="true">
    {THEMES.map((theme, i) => <figure key={theme.id} style={{ animationDelay: `${i * 45}ms` }}><ThemePreview theme={theme} /><figcaption>{theme.name}</figcaption></figure>)}
  </div>;
  const Art = DRAWN[art.drawn];
  return <svg className={styles.plate} viewBox="0 0 760 300" aria-hidden="true"><Art /></svg>;
}

const words = GUIDES.art;
/** Une puce comme sur la frise. */
function Chip({ x, y, w, color, label, date, order = 0 }: { x: number; y: number; w: number; color: string; label: string; date?: string; order?: number }): JSX.Element {
  const base = resolveBase(color);
  return <g className={styles.arrive} style={{ animationDelay: `${order * 110}ms` }}>
    <rect x={x} y={y} width={w} height={date === undefined ? 30 : 42} rx={6} fill={tint(base)} stroke={base} />
    <text x={x + 12} y={y + 19} fontWeight={600} fill={ink(base)}>{label}</text>
    {date !== undefined && <text x={x + 12} y={y + 34} fontSize={11} fill={ink(base)} opacity={0.8}>{date}</text>}
  </g>;
}
function Axis({ y, marks = [] }: { y: number; marks?: readonly string[] }): JSX.Element {
  return <g><path d={`M50 ${y}H710`} stroke="var(--ink)" strokeWidth={1.5} />{marks.map((mark, i) => {
    const x = 90 + (i * 580) / Math.max(1, marks.length - 1);
    return <g key={mark}><path d={`M${x} ${y}v7`} stroke="var(--ink-muted)" /><text x={x} y={y + 23} fontSize={12} textAnchor="middle" fill="var(--ink-muted)">{mark}</text></g>;
  })}</g>;
}
function Window({ x, y, w, h, children }: { x: number; y: number; w: number; h: number; children: JSX.Element | JSX.Element[] }): JSX.Element {
  return <g className={styles.arrive}><rect x={x} y={y} width={w} height={h} rx={10} fill="var(--field-bg)" stroke="var(--hairline)" className={styles.lift} />{children}</g>;
}

const DRAWN: Record<Exclude<Extract<GuideArtId, { drawn: string }>['drawn'], 'figures' | 'themes'>, () => JSX.Element> = {
  dates: () => <>
    {words.dates.map(([typed, shown], i) => { const y = 34 + i * 50; return <g key={typed} className={styles.arrive} style={{ animationDelay: `${i * 130}ms` }}>
      <rect x={120} y={y} width={190} height={34} rx={7} fill="var(--field-bg)" stroke="var(--hairline)" />
      <text x={134} y={y + 22} fill="var(--text-primary)" fontSize={14}>{typed}</text>
      <path d={`M330 ${y + 17}h48m-7-6l7 6-7 6`} fill="none" stroke="var(--accent)" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
      <text x={400} y={y + 22} fontSize={14} fontWeight={600} fill="var(--ink)">{shown}</text>
    </g>; })}
  </>,
  lanes: () => <>
    {words.lanes.map((name, i) => <g key={name}><rect x={50} y={24 + i * 72} width={660} height={64} rx={6} fill={tint(resolveBase((['brique', 'foret', 'ardoise'] as const)[i]!))} opacity={0.45} /><text x={62} y={42 + i * 72} fontSize={11} fontWeight={600} fill="var(--ink-muted)">{name}</text></g>)}
    <Chip x={150} y={44} w={150} color="brique" label={words.chips[0]} order={1} /><Chip x={400} y={44} w={130} color="brique" label={words.chips[1]} order={2} />
    <Chip x={230} y={116} w={170} color="foret" label={words.chips[2]} order={3} /><Chip x={500} y={188} w={170} color="ardoise" label={words.chips[3]} order={4} />
    <Axis y={250} marks={['1500', '1600', '1700', '1800']} />
  </>,
  import: () => <>
    <Window x={50} y={50} w={300} h={200}><g>{words.table.map((row, r) => <g key={r}>{r > 0 && <path d={`M50 ${50 + r * 40}h300`} stroke="var(--hairline)" />}{row.map((cell, c) => <text key={c} x={66 + c * 116} y={75 + r * 40} fontSize={12.5} fontWeight={r === 0 ? 600 : 400} fill="var(--text-primary)">{cell}</text>)}</g>)}</g><path d="M168 50v200" stroke="var(--hairline)" /></Window>
    <path className={styles.arrive} style={{ animationDelay: '300ms' }} d="M372 150h52m-9-8l9 8-9 8" fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    {words.table.slice(1).map((row, i) => <g key={i}><path d={`M${490 + i * 62} ${76 + i * 44}V240`} stroke={resolveBase((['brique', 'ardoise', 'foret', 'ocre'] as const)[i]!)} opacity={0.5} /><Chip x={450 + i * 40} y={46 + i * 44} w={150} color={(['brique', 'ardoise', 'foret', 'ocre'] as const)[i]!} label={row[1]} order={4 + i} /></g>)}
    <path d="M440 240H716" stroke="var(--ink)" strokeWidth={1.5} />
  </>,
  film: () => <g>
    <rect x={150} y={20} width={460} height={259} rx={12} fill="var(--paper)" stroke="var(--hairline)" className={styles.lift} />
    <svg x={150} y={20} width={460} height={215} viewBox="0 0 460 215"><g className={styles.travel}>
      <path d="M-60 176H700" stroke="var(--ink)" strokeWidth={2} />
      {words.chips.map((label, i) => <g key={label}><path d={`M${90 + i * 170} ${i % 2 ? 100 : 70}V176`} stroke={resolveBase((['brique', 'ocre', 'foret', 'ardoise'] as const)[i]!)} opacity={0.5} /><Chip x={30 + i * 170} y={i % 2 ? 80 : 40} w={150} color={(['brique', 'ocre', 'foret', 'ardoise'] as const)[i]!} label={label} date={['1515', '1539', '1598', '1682'][i]} order={2 + i * 4} /></g>)}
    </g></svg>
    <path d="M150 235H610" stroke="var(--hairline)" /><path className={styles.playhead} d="M150 235H610" stroke="var(--accent)" strokeWidth={3} />
    <circle cx={180} cy={257} r={11} fill="var(--accent)" /><path d="M177 252l8 5-8 5z" fill="var(--on-accent)" /><text x={204} y={262} fontSize={14} fontWeight={600} fill="var(--ink)">{words.chips[1]}</text>
  </g>,
  review: () => <>
    <Window x={230} y={26} w={300} h={248}><g>{words.review.map((line, i) => <g key={line} className={styles.arrive} style={{ animationDelay: `${200 + i * 160}ms` }}>
      <circle cx={262} cy={62 + i * 48} r={10} fill={i === 0 ? 'var(--accent)' : 'none'} stroke={i === 0 ? 'var(--accent)' : 'var(--text-tertiary)'} strokeWidth={1.5} />{i === 0 && <path d="M257.500 62.500l3.200 3.200 5.800-6.400" fill="none" stroke="var(--on-accent)" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />}
      <text x={284} y={67 + i * 48} fontSize={14} fill="var(--text-primary)" opacity={i === 0 ? 0.55 : 1}>{line}</text></g>)}</g></Window>
  </>,
  palette: () => <>
    <Window x={190} y={36} w={380} h={228}><g>
      <text x={212} y={69} fontSize={16} fill="var(--text-primary)">{words.palette[0]}<tspan fill="var(--accent)">|</tspan></text><path d="M190 88h380" stroke="var(--hairline)" /></g>
      <g>{words.palette.slice(1).map((line, i) => <g key={line} className={styles.arrive} style={{ animationDelay: `${200 + i * 110}ms` }}>
        {i === 0 && <rect x={200} y={98} width={360} height={36} rx={7} fill="var(--accent-tint)" />}
        <rect x={214} y={110 + i * 42} width={12} height={12} rx={3} fill={i === 0 ? 'var(--accent)' : 'var(--text-tertiary)'} /><text x={240} y={121 + i * 42} fontSize={14} fill="var(--text-primary)">{line}</text></g>)}</g></Window>
  </>,
  save: () => <>
    <Window x={120} y={60} w={230} h={170}><g><path d="M150 180H320" stroke="var(--ink)" /><rect x={160} y={100} width={80} height={18} rx={4} fill={tint(resolveBase('brique'))} stroke={resolveBase('brique')} /><rect x={220} y={130} width={80} height={18} rx={4} fill={tint(resolveBase('ardoise'))} stroke={resolveBase('ardoise')} /></g><text x={235} y={216} fontSize={12} textAnchor="middle" fill="var(--text-secondary)">{words.save[0]}</text></Window>
    <path className={styles.arrive} style={{ animationDelay: '260ms' }} d="M376 145h52m-9-8l9 8-9 8" fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    <g className={styles.arrive} style={{ animationDelay: '420ms' }}><path d="M470 60h94l36 36v134h-130z" fill="var(--field-bg)" stroke="var(--hairline)" className={styles.lift} /><path d="M564 60v36h36" fill="none" stroke="var(--hairline)" /><text x={535} y={160} fontSize={16} fontWeight={600} textAnchor="middle" fill="var(--accent)">.krono</text><text x={535} y={216} fontSize={12} textAnchor="middle" fill="var(--text-secondary)">{words.save[1]}</text></g>
  </>,
  colors: () => <>
    {(['brique', 'ardoise', 'foret'] as const).map((color, i) => <g key={color}><Chip x={70 + i * 215} y={56} w={190} color={color} label={words.colors[i]!} order={i} /><Chip x={90 + i * 215} y={102} w={150} color={color} label={words.chips[i]!} order={i + 3} /><Chip x={70 + i * 215} y={148} w={170} color={color} label={words.chips[(i + 1) % 4]!} order={i + 6} /></g>)}
    <Axis y={232} marks={['1500', '1600', '1700', '1800']} />
  </>,
  title: () => <>
    <text x={380} y={66} textAnchor="middle" fontSize={27} fontWeight={600} fill="var(--ink)" className={styles.arrive}>{words.title[0]}</text>
    <text x={380} y={92} textAnchor="middle" fontSize={14} fill="var(--ink-muted)" className={styles.arrive} style={{ animationDelay: '200ms' }}>{words.title[1]}</text>
    <Chip x={150} y={130} w={150} color="brique" label={words.chips[0]} order={3} /><Chip x={430} y={130} w={170} color="ardoise" label={words.chips[3]} order={4} /><Chip x={290} y={174} w={170} color="foret" label={words.chips[2]} order={5} />
    <Axis y={238} marks={['1500', '1600', '1700', '1800']} />
  </>,
};
