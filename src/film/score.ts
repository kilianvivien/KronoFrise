/**
 * La partition d'un film — DESIGN.md §23. Pure : elle dit, à chaque instant,
 * ce que la caméra cadre, ce qui est apparu et ce que dit la légende. Elle ne
 * dessine rien, si bien que l'aperçu et le fichier exporté jouent exactement
 * la même chose.
 */
import type { Box } from '../figures';
import { between, clampView, focusOn, overviewOf, type Size } from '../figures/view';

export type FilmStyle = 'tour' | 'unveil' | 'travel';
export interface FilmItem { id: string; box: Box; /** début, en année fractionnaire */ time: number }
export interface FilmSubject extends Size {
  /** dans l'ordre chronologique */
  items: readonly FilmItem[];
  from: number;
  to: number;
  pointAt(time: number): { x: number; y: number };
}
export interface FilmOptions {
  style: FilmStyle;
  /** secondes par élément */
  pace: number;
  title: boolean;
  captions: boolean;
  /** proportions de l'image, légende non comprise */
  aspect: number;
}
export interface FilmFrame {
  view: Box;
  /** part apparue de chaque élément ; un absent n'a pas encore paru */
  appear: ReadonlyMap<string, number>;
  caption: { index: number; opacity: number } | null;
  /** carton de titre, de 0 à 1 ; `opening` suit le tracé de son axe */
  title: number;
  opening: number;
  /** date de la tête de lecture, en traversée */
  clock: number | null;
  point: { x: number; y: number } | null;
}
export interface FilmScore { duration: number; frameAt(time: number): FilmFrame }

export const PACES = { slow: 5, normal: 3.4, fast: 2.2 } as const;
export type Pace = keyof typeof PACES;

const TITLE = 2.8;
const ENTER = 0.55;
const OUTRO = 3;

export const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
/** Départ et arrivée doux : une caméra lourde, jamais un ressort. */
export const ease = (value: number): number => { const t = clamp01(value); return t * t * t * (t * (t * 6 - 15) + 10); };
const arrive = (value: number): number => 1 - (1 - clamp01(value)) ** 3;

/** L'élément et son point sur l'axe, tant qu'ils tiennent dans un même plan : une date se lit sur sa graduation. */
function withAxis(subject: FilmSubject, { box, time }: FilmItem): Box {
  const point = subject.pointAt(time), x = Math.min(box.x, point.x), y = Math.min(box.y, point.y);
  const both = { x, y, width: Math.max(box.x + box.width, point.x) - x, height: Math.max(box.y + box.height, point.y + 24) - y };
  return both.height > subject.height * 0.5 || both.width > subject.width * 0.45 ? box : both;
}

export function buildScore(subject: FilmSubject, options: FilmOptions): FilmScore {
  const { items } = subject, { aspect, pace } = options;
  const margin = Math.max(subject.width, subject.height) * 0.02, whole = overviewOf(subject, aspect, margin);
  const lead = options.title ? TITLE : 0.4;
  const titleAt = (time: number) => ({ title: options.title ? 1 - ease((time - (TITLE - 0.7)) / 0.7) : 0, opening: options.title ? ease(time / 1.6) : 1 });
  const shares = (time: number, starts: readonly number[]): Map<string, number> => {
    const shown = new Map<string, number>();
    items.forEach((item, i) => { const share = arrive((time - starts[i]!) / ENTER); if (share > 0) shown.set(item.id, share); });
    return shown;
  };
  /** légende de l'élément `i`, de `start` à `end` ; deux légendes ne se croisent jamais */
  const captionAt = (time: number, starts: readonly number[], end: number): FilmFrame['caption'] => {
    if (!options.captions) return null;
    let index = -1;
    while (index + 1 < starts.length && starts[index + 1]! <= time) index++;
    if (index < 0 || time >= end) return null;
    const until = starts[index + 1] ?? end;
    return { index, opacity: Math.min(clamp01((time - starts[index]!) / 0.3), clamp01((until - time) / 0.2)) };
  };

  if (options.style === 'travel' && items.length > 0) {
    // La tête de lecture avance régulièrement sur le dessin, et non dans le temps ; elle
    // ralentit là où les événements se pressent, pour que chacun ait sa légende.
    const samples = 600, path = Array.from({ length: samples + 1 }, (_unused, i) => {
      const time = subject.from + ((subject.to - subject.from) * i) / samples;
      return { time, ...subject.pointAt(time), length: 0 };
    });
    for (let i = 1; i <= samples; i++) path[i]!.length = path[i - 1]!.length + Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
    const total = Math.max(1, path[samples]!.length), speed = total / Math.max(6, items.length * pace * 0.55), least = pace * 0.32;
    const width = whole.width / Math.min(2.4, Math.max(1.5, total / whole.width * 1.4)), start = lead + 1;
    const at = (length: number): { time: number; x: number; y: number } => {
      const wanted = Math.max(0, Math.min(total, length));
      let low = 0, high = samples;
      while (high - low > 1) { const middle = (low + high) >> 1; if (path[middle]!.length <= wanted) low = middle; else high = middle; }
      const a = path[low]!, b = path[high]!, share = clamp01((wanted - a.length) / Math.max(1e-9, b.length - a.length));
      return { time: a.time + (b.time - a.time) * share, x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
    };
    const lengthOf = (time: number): number => path[Math.max(0, Math.min(samples, Math.round(((time - subject.from) / Math.max(1e-9, subject.to - subject.from)) * samples)))]!.length;
    // Un élément paraît un peu avant que la tête ne l'atteigne ; jamais avant le départ.
    const knots = [{ time: start, length: 0 }];
    const starts = items.map((item, i) => {
      const last = knots.at(-1)!, length = Math.max(last.length, lengthOf(item.time));
      const time = last.time + Math.max(i === 0 ? 0 : least, (length - last.length) / speed);
      knots.push({ time, length });
      return time;
    });
    const last = knots.at(-1)!;
    knots.push({ time: last.time + Math.max(least, (total - last.length) / speed), length: total });
    const along = (time: number): number => {
      let i = 0;
      while (i < knots.length - 2 && knots[i + 1]!.time <= time) i++;
      const a = knots[i]!, b = knots[i + 1]!;
      return a.length + (b.length - a.length) * clamp01((time - a.time) / Math.max(1e-9, b.time - a.time));
    };
    /** les changements d'allure s'étalent sur une demi-seconde : ni à-coup, ni recul */
    const smooth = (time: number): number => { let sum = 0; for (let i = -4; i <= 4; i++) sum += along(time + i * 0.07); return sum / 9; };
    const viewAt = (length: number): Box => {
      // La caméra suit une moyenne du trajet : elle coupe les virages au lieu de les heurter.
      let x = 0, y = 0;
      for (let i = -4; i <= 4; i++) { const point = at(length + (i * width) / 30); x += point.x / 9; y += point.y / 9; }
      const height = width / aspect;
      // L'axe se tient un peu bas : les étiquettes sont au-dessus de lui.
      return clampView({ x: x - width / 2, y: y - height * 0.62, width, height }, subject);
    };
    const end = knots.at(-1)!.time, duration = end + 0.6 + 1.4 + OUTRO;
    return { duration, frameAt(time) {
      const length = smooth(time), here = at(length);
      const near = viewAt(length);
      const view = time < start ? between(whole, near, ease((time - lead) / (start - lead))) : between(near, whole, ease((time - end - 0.6) / 1.4));
      const running = time >= lead + 0.4 && time < end + 0.6;
      return { ...titleAt(time), view, appear: shares(time, starts), caption: captionAt(time, starts, end + 0.6),
        clock: running ? here.time : null, point: running ? { x: here.x, y: here.y } : null };
    } };
  }

  const step = options.style === 'unveil' ? pace * 0.62 : pace, start = lead + (options.style === 'unveil' ? 0.5 : 0.9);
  const starts = items.map((_item, i) => start + i * step), end = start + items.length * step;
  if (options.style === 'unveil' || items.length === 0) {
    return { duration: end + OUTRO, frameAt: (time) => ({ ...titleAt(time), view: whole, appear: shares(time, starts), caption: captionAt(time, starts, end + 1.2), clock: null, point: null }) };
  }
  const move = Math.min(1.3, step * 0.42), views = items.map((item) => focusOn(subject, withAxis(subject, item), aspect, 2.4));
  // L'élément se dessine à la fin du mouvement : l'œil est déjà arrivé.
  const entries = starts.map((value) => value + move * 0.72);
  return { duration: end + 1.4 + OUTRO, frameAt(time) {
    let index = -1;
    while (index + 1 < items.length && starts[index + 1]! <= time) index++;
    const view = index < 0 ? whole : time >= end ? between(views.at(-1)!, whole, ease((time - end) / 1.4))
      : between(views[index - 1] ?? whole, views[index]!, ease((time - starts[index]!) / move));
    return { ...titleAt(time), view, appear: shares(time, entries), caption: captionAt(time, entries, end), clock: null, point: null };
  } };
}
