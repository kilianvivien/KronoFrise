/**
 * L'illustration animée de l'accueil — DESIGN.md §20.
 *
 * Purement décorative (`aria-hidden`) : le texte du chapitre dit la même chose.
 * Les éléments ne sont jamais démontés d'un chapitre à l'autre, si bien qu'ils
 * voyagent au lieu d'apparaître.
 */
import { useEffect, useMemo, useState, type CSSProperties, type JSX } from 'react';
import { qrMatrix, qrPath } from '../shared/qr';
import { themeById } from '../themes';
import { FigureSketch } from './FigurePicker';
import { ink, resolveBase, tint } from './palette';
import { BREAK_X, COMPACT_WIDTH, poseAt, PREHISTORY_ICON, STAGE, STAGE_EVENTS, STAGE_PERIODS, yearToX, type ChapterId, type Pose, type StageEvent } from './onboardingScene';
import { APP_NAME, ONBOARDING } from './strings';
import styles from './Onboarding.module.css';

const CHIP_HEIGHT = 38;
const PERIOD_Y = 184;
const PERIOD_HEIGHT = 26;
const CENTURIES = [1500, 1600, 1700, 1800] as const;

const at = (x: number, y: number, scale = 1): CSSProperties => ({ transform: `translate(${x}px, ${y}px) scale(${scale})` });
const seen = (visible: boolean, level = 1): CSSProperties => ({ opacity: visible ? level : 0 });

export function OnboardingStage({ chapter, beat, compact }: {
  chapter: ChapterId; beat: number;
  /** téléphone : une fenêtre plus étroite, qui suit l'action */
  compact: boolean;
}): JSX.Element {
  const pose = poseAt(chapter, beat);
  const width = compact ? COMPACT_WIDTH : STAGE.width;
  const pan = compact ? Math.max(0, Math.min(STAGE.width - width, pose.look - width / 2)) : 0;
  return <svg className={styles.stage} viewBox={`0 0 ${width} ${STAGE.height}`} aria-hidden="true" data-sheet={pose.sheet}>
    <g className={styles.move} style={at(-pan, 0)}>
    <g className={styles.move} style={{ transform: `translate(${pose.camera.x}px, ${pose.camera.y}px) scale(${pose.camera.scale})`, ...seen(pose.looks === 0) }}>
      <rect className={styles.paper} width={STAGE.width} height={STAGE.height} rx={pose.sheet ? 6 : 0} />
      <Axis pose={pose} />
      <g className={styles.fade} style={seen(pose.axis === 'elastic')}>
        <Period x={62} width={BREAK_X - 82} label={ONBOARDING.stage.prehistory} color="terre" icon={PREHISTORY_ICON} shown={pose.axis === 'elastic'} late />
      </g>
      {STAGE_PERIODS.map(({ id, label, from, to, color, icon }, index) => {
        const x = yearToX(from, pose.axis);
        // À l'échelle de la Préhistoire, une période n'est plus qu'un trait.
        return <Period key={id} x={x} width={Math.max(3, yearToX(to, pose.axis) - x)} label={label} color={color} icon={icon} shown={pose.periods} delay={chapter === 'welcome' ? index * 120 : 0} late={pose.axis === 'elastic'} />;
      })}
      {STAGE_EVENTS.map((event, index) => <Event key={event.id} event={event} pose={pose} chapter={chapter} beat={beat} delay={chapter === 'welcome' ? index * 140 : 0} />)}
      <Tray pose={pose} />
      <Cursor pose={pose} />
    </g>
    <Outputs shown={pose.outputs} />
    </g>
    <Looks shown={pose.looks} compact={compact} />
    <g className={styles.fade} transform={`translate(${width / 2 - 380} 0)`} style={seen(pose.slide !== null)}>
      <rect x={298} y={326} width={164} height={28} rx={14} className={styles.pill} />
      <path d="M319 334.5l-5.5 5.5 5.5 5.5M441 334.5l5.5 5.5-5.5 5.5" className={styles.pillMark} />
      <text x={380} y={344.3} className={styles.pillText}>{pose.slide ? `${pose.slide} / 3` : ONBOARDING.stage.overview}</text>
    </g>
    <g className={styles.fade} style={seen(pose.axis === 'squeezed')}>
      <text x={width / 2} y={306} className={styles.aside}>{ONBOARDING.stage.squeezed}</text>
    </g>
  </svg>;
}

function Axis({ pose }: { pose: Pose }): JSX.Element {
  const y = STAGE.axis;
  return <g>
    <path className={styles.axis} d={`M50 ${y}H710`} pathLength={1} style={{ strokeDashoffset: pose.axisDrawn ? 0 : 1 }} />
    {CENTURIES.map((year, index) => <g key={year} className={styles.move} style={{ ...at(yearToX(year, pose.axis), y), ...seen(pose.axisDrawn && pose.axis !== 'squeezed'), transitionDelay: pose.axisDrawn && pose.axis === 'linear' ? `${index * 70}ms` : '0ms' }}>
      <path d="M0 0V7" className={styles.tick} /><text y={23} className={styles.year}>{year}</text>
    </g>)}
    <g className={styles.fade} style={seen(pose.axis !== 'linear')}>
      <path d={`M50 ${y}v7`} className={styles.tick} />
      <text x={50} y={y + 23} className={styles.year} style={{ textAnchor: 'start' }}>{ONBOARDING.stage.ancient}</text>
    </g>
    {/* La coupure : deux traits obliques, comme sur la règle. */}
    <g className={styles.fade} style={seen(pose.axis === 'elastic')}>
      <path d={`M${BREAK_X - 4} ${y - 1}h8`} className={styles.gap} />
      <path d={`M${BREAK_X - 7} ${y + 8}l6-16M${BREAK_X + 1} ${y + 8}l6-16`} className={styles.break} />
    </g>
  </g>;
}

function Period({ x, width, label, color, icon, shown, delay = 0, late = false }: { x: number; width: number; label: string; color: string; icon: string; shown: boolean; delay?: number;
  /** le nom attend que sa période soit assez large pour lui */
  late?: boolean;
}): JSX.Element {
  const base = resolveBase(color);
  const wait = { transitionDelay: `${delay}ms` };
  return <g className={styles.move} style={at(x, PERIOD_Y)}>
    <rect className={styles.bar} height={PERIOD_HEIGHT} rx={5} fill={tint(base)} stroke={base} style={{ width: shown ? width : 0, ...seen(shown), ...wait }} />
    <g className={styles.move} style={{ ...at(width / 2, 17), ...wait }}>
      <g className={styles.fade} style={{ ...seen(shown && width > 60), ...(late ? { transitionDelay: '420ms' } : {}) }}>
        <text x={9} className={styles.label} fill={ink(base)}>{label}</text>
        {/* Le pictogramme précède le texte, dont la largeur varie avec la police. */}
        <Glyph d={icon} x={-label.length * 3.7 - 11} y={-11.5} size={14} color={base} />
      </g>
    </g>
  </g>;
}

function Event({ event, pose, chapter, beat, delay }: { event: StageEvent; pose: Pose; chapter: ChapterId; beat: number; delay: number }): JSX.Element {
  const { x, shown, blank, named, dim } = pose.events[event.id];
  const base = resolveBase(event.color), text = ink(base);
  // Près du bord, la puce reste dans la feuille ; sa tige, elle, dit la date.
  const shift = Math.min(0, STAGE.width - 10 - event.width / 2 - x);
  const dragged = chapter === 'place' && beat === 4 && event.id === 'bastille';
  const placing = chapter === 'practice' && pose.tray[event.id] === 'placed';
  return <g className={styles.move} style={at(x, 0)}>
    <g className={styles.rise} data-shown={shown} style={{ transitionDelay: `${delay}ms`, ...(shown ? { opacity: dim ? 0.3 : 1 } : {}) }}>
      <path d={`M0 ${event.y + CHIP_HEIGHT}V${STAGE.axis}`} stroke={base} strokeOpacity={0.5} />
      <circle cy={STAGE.axis} r={4} fill={base} className={styles.dot} />
      <g className={styles.move} style={at(shift - event.width / 2, event.y)}>
        <rect width={event.width} height={CHIP_HEIGHT} rx={6} fill={tint(base)} stroke={base} strokeOpacity={blank ? 0 : 1} className={styles.chip} data-lifted={dragged} />
        <rect width={event.width} height={CHIP_HEIGHT} rx={6} className={`${styles.blank} ${styles.fade}`} style={{ ...seen(blank), ...(placing ? { transitionDelay: '520ms' } : {}) }} />
        <g className={styles.fade} style={{ ...seen(!blank), ...(placing ? { transitionDelay: '520ms' } : {}) }}>
          <rect x={5} y={5} width={28} height={28} rx={4} fill={base} />
          <Glyph d={event.icon} x={10} y={10} size={18} color="var(--paper)" />
        </g>
        <g className={styles.badge} data-shown={chapter === 'practice' && pose.tray[event.id] === 'placed'} style={{ transformOrigin: `${event.width}px 0px` }}>
          <circle cx={event.width} r={9} className={styles.badgeDisc} /><path d={`M${event.width - 4} .3l2.7 2.7 5-5.4`} className={styles.badgeTick} />
        </g>
        <g className={styles.move} style={at(event.width / 2 + (blank ? 0 : 16), 0)}>
          <text y={16} className={`${styles.label} ${styles.fade}`} fill={text} style={{ ...seen(!blank && named), ...(placing ? { transitionDelay: '520ms' } : {}) }}>
            {event.id === 'bastille' && chapter === 'place' ? <Typed text={event.label} on={named} /> : event.label}</text>
          <text y={16} className={`${styles.label} ${styles.fade}`} fill={text} style={seen(!named && !blank)}>{ONBOARDING.stage.fresh}</text>
          <text y={30} className={styles.date} fill={text}>
            {event.id === 'bastille' && chapter === 'place' ? <Year to={beat >= 4 ? 1789 : 1725} /> : event.date}
          </text>
        </g>
      </g>
    </g>
  </g>;
}

function Glyph({ d, x, y, size, color }: { d: string; x: number; y: number; size: number; color: string }): JSX.Element {
  return <path d={d} transform={`translate(${x} ${y}) scale(${size / 24})`} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />;
}

/** Le libellé qui s'écrit, lettre à lettre. */
function Typed({ text, on }: { text: string; on: boolean }): JSX.Element {
  const [length, setLength] = useState(on ? text.length : 0);
  if (!on && length > 0) setLength(0);
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => setLength((value) => Math.min(text.length, value + 1)), 34);
    return () => clearInterval(timer);
  }, [on, text]);
  return <>{text.slice(0, length)}{on && length < text.length && <tspan className={styles.caret}>|</tspan>}</>;
}

/** L'année qui défile pendant que l'événement glisse. */
function Year({ to }: { to: number }): JSX.Element {
  const [year, setYear] = useState(to);
  useEffect(() => {
    let frame = 0;
    const from = year, start = performance.now();
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700;
    const tick = (): void => {
      const progress = duration === 0 ? 1 : Math.min(1, (performance.now() - start) / duration);
      setYear(Math.round(from + (to - from) * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to]); // eslint-disable-line react-hooks/exhaustive-deps -- le départ est l'année affichée au changement
  return <>{year}</>;
}

/** Les étiquettes du quiz, de la réserve à leur place. */
function Tray({ pose }: { pose: Pose }): JSX.Element {
  return <g>{STAGE_EVENTS.map((event) => {
    const state = pose.tray[event.id];
    const target = state === 'placed' ? { x: pose.events[event.id].x, y: event.y + 6 } : { x: event.tray, y: state === 'hidden' ? 330 : 302 };
    return <g key={event.id} className={styles.move} style={{ ...at(target.x, target.y), ...seen(state === 'waiting'), ...(state === 'placed' ? { transitionDelay: '0ms, 520ms' } : {}) }}>
      <rect x={-event.tag / 2} width={event.tag} height={26} rx={7} className={styles.tag} />
      <text y={17.5} className={styles.label} fill="var(--ink)">{event.label}</text>
    </g>;
  })}</g>;
}

/** Ce que devient la frise : une feuille, un lien, des cartes. */
function Outputs({ shown }: { shown: number }): JSX.Element {
  const qr = useMemo(() => qrPath(qrMatrix(APP_NAME)!), []);
  const outputs = [
    <g key="sheet"><text x={242} y={300} className={styles.aside}>{ONBOARDING.stage.sheet}</text></g>,
    <g key="qr">
      <rect x={478} y={84} width={116} height={116} rx={10} className={styles.card} />
      <svg x={490} y={96} width={92} height={92} viewBox={`0 0 ${qr.size} ${qr.size}`}><path d={qr.path} fill="var(--ink)" /></svg>
      <text x={536} y={224} className={styles.aside}>{ONBOARDING.stage.link}</text>
    </g>,
    <g key="cards">
      <g transform="rotate(6 684 116)"><rect x={632} y={82} width={104} height={68} rx={8} className={styles.card} /><text x={684} y={109} className={styles.big} fill="var(--ink)">1515</text></g>
      <g transform="rotate(-4 668 166)"><rect x={614} y={130} width={104} height={68} rx={8} className={styles.card} /><text x={666} y={167} className={styles.big} fill="var(--ink)">{ONBOARDING.stage.marignan}</text><path d="M628 186h76" stroke={resolveBase('brique')} strokeWidth={2} /></g>
      <text x={670} y={224} className={styles.aside}>{ONBOARDING.stage.cards}</text>
    </g>,
  ];
  return <>{outputs.map((output, index) => <g key={output.key} className={styles.rise} data-shown={shown > index}>{output}</g>)}</>;
}

/** Les autres visages de la frise, dans les vrais thèmes : les croquis de l'inspecteur, en grand. */
const LOOKS = [['serpentine', 'cahier'], ['dial', 'nuit'], ['column', 'affiche'], ['spiral', 'vase'], ['cards', 'kraft'], ['median', 'atlas']] as const;
function Looks({ shown, compact }: { shown: number; compact: boolean }): JSX.Element {
  const columns = compact ? 2 : 3, w = compact ? 176 : 210, h = (w * 52) / 96, gap = compact ? 14 : 24, width = compact ? COMPACT_WIDTH : STAGE.width;
  const left = (width - columns * w - (columns - 1) * gap) / 2, rows = LOOKS.length / columns, top = (STAGE.height - rows * h - (rows - 1) * gap) / 2;
  return <>{LOOKS.map(([figure, theme], i) => <g key={figure} className={styles.rise} data-shown={shown > i}>
    <g transform={`rotate(${[-1.5, 1, -0.6, 1.4, -1, 0.8][i]!} ${left + (i % columns) * (w + gap) + w / 2} ${top + Math.floor(i / columns) * (h + gap) + h / 2})`}>
      <svg className={styles.look} x={left + (i % columns) * (w + gap)} y={top + Math.floor(i / columns) * (h + gap)} width={w} height={h}><FigureSketch id={figure} theme={themeById(theme)} /></svg>
    </g></g>)}</>;
}

function Cursor({ pose }: { pose: Pose }): JSX.Element {
  const [last, setLast] = useState({ x: 690, y: 320 });
  if (pose.cursor && (pose.cursor.x !== last.x || pose.cursor.y !== last.y)) setLast({ x: pose.cursor.x, y: pose.cursor.y });
  return <g className={styles.move} style={{ ...at(last.x, last.y), ...seen(pose.cursor !== null) }}>
    <circle r={15} className={styles.press} data-down={pose.cursor?.down === true} />
    <path d="M0 0v18l4.6-4.4 3 7 3.2-1.4-3-6.8h6.4z" className={styles.pointer} />
  </g>;
}
