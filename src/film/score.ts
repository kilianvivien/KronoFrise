/**
 * La partition d'un film — DESIGN.md §23. Pure : elle dit, à chaque instant,
 * ce que la caméra cadre, ce qui est apparu et ce que dit la légende. Elle ne
 * dessine rien, si bien que l'aperçu et le fichier exporté jouent exactement
 * la même chose.
 */
import type { Box } from '../figures';
import { between, clampView, focusOn, overviewOf, type Size } from '../figures/view';

/** Les mises en scène, dans l'ordre où on les propose. */
export const FILM_STYLES = ['tour', 'unveil', 'travel', 'documentary', 'pullback', 'rewind', 'spotlight', 'newsreel', 'comic'] as const;
export type FilmStyle = (typeof FILM_STYLES)[number];
/** Comment un élément arrive : il monte, il surgit, ou il se révèle sur place. */
export type Entrance = 'rise' | 'pop' | 'fade';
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
  /** fondu enchaîné : le plan qu'on quitte, et la part déjà prise par `view` */
  from?: { view: Box; share: number };
  /** ouverture à l'iris, de 0 (noir) à 1 (plein cadre), autour d'un point du dessin */
  iris?: { x: number; y: number; open: number };
  /** le rond de lumière, en unités du dessin */
  spot?: { x: number; y: number; radius: number; strength: number };
}
export interface FilmScore { duration: number; entrance?: Entrance; frameAt(time: number): FilmFrame }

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

  if (items.length > 0 && options.style !== 'tour' && options.style !== 'unveil' && options.style !== 'travel') return staged(options.style);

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

  /** Les mises en scène en plans : un plan par élément, et ce qui les relie. */
  function staged(style: Exclude<FilmStyle, 'tour' | 'unveil' | 'travel'>): FilmScore {
    const count = items.length, start = lead + 0.9, end = start + count * pace, duration = end + 1.4 + OUTRO;
    // À rebours, le premier plan est le dernier élément : `order` dit qui passe au rang `i`.
    const order = items.map((_item, i) => (style === 'rewind' ? count - 1 - i : i)), cast = order.map((i) => items[i]!);
    const plans = cast.map((_item, i) => start + i * pace);
    const rankAt = (time: number): number => Math.min(count - 1, Math.floor((time - start) / pace));
    const play = (time: number, entries: readonly number[], until = end) => {
      const appear = new Map<string, number>();
      cast.forEach((item, i) => { const share = arrive((time - entries[i]!) / ENTER); if (share > 0) appear.set(item.id, share); });
      const caption = captionAt(time, entries, until);
      return { ...titleAt(time), appear, caption: caption && { ...caption, index: order[caption.index]! }, clock: null, point: null };
    };
    const close = cast.map((item) => focusOn(subject, withAxis(subject, item), aspect, 2.4));
    const centre = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    /** la caméra glisse d'un plan au suivant, puis revient à l'ensemble */
    const glide = (time: number, views: readonly Box[], opening: Box, move: number): Box => {
      if (time >= end) return between(views.at(-1)!, whole, ease((time - end) / 1.4));
      const rank = rankAt(time);
      return rank < 0 ? opening : between(views[rank - 1] ?? opening, views[rank]!, ease((time - plans[rank]!) / move));
    };

    if (style === 'documentary') {
      // Chaque plan avance lentement sur son sujet et fond dans le suivant ; l'élément est déjà là quand le fondu s'achève.
      const fade = Math.min(1, pace * 0.3), entries = plans.map((value) => value + fade * 0.25);
      const plan = (rank: number, time: number): Box => {
        if (rank < 0 || rank >= count) return whole;
        const share = clamp01((time - plans[rank]!) / (pace + fade)), near = close[rank]!, zoom = 1.16 - 0.16 * share, side = (rank % 2 === 0 ? 1 : -1) * 0.05 * (1 - share) * near.width;
        const width = Math.min(whole.width, near.width * zoom), height = width / aspect, { x, y } = centre(near);
        return clampView({ x: x - width / 2 + side, y: y - height / 2, width, height }, subject);
      };
      return { duration, entrance: 'fade', frameAt(time) {
        const rank = time >= end ? count : rankAt(time), share = rank < 0 ? 1 : ease((time - (start + rank * pace)) / fade);
        return { ...play(time, entries), view: plan(rank, time), ...(share < 1 ? { from: { view: plan(rank - 1, time), share } } : {}) };
      } };
    }

    if (style === 'newsreel') {
      // L'iris se ferme, le plan change dans le noir, l'iris s'ouvre.
      const shut = Math.min(0.42, pace * 0.16), entries = plans.map((value) => value + shut * 0.5);
      return { duration, frameAt(time) {
        const rank = time >= end ? count : rankAt(time), at = start + rank * pace, next = start + (rank + 1) * pace;
        const view = close[rank] ?? whole, opened = rank < 0 ? 1 : ease((time - at) / shut), closed = rank < count ? ease((next - time) / shut) : 1, open = Math.min(opened, closed);
        return { ...play(time, entries), view, ...(open < 1 ? { iris: { ...centre(rank >= 0 && rank < count ? cast[rank]!.box : view), open } } : {}) };
      } };
    }

    if (style === 'pullback') {
      // Le champ s'élargit pour garder tout ce qui a déjà paru : le récit gagne en ampleur.
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity, widest = 0;
      const views = cast.map((item) => {
        const box = withAxis(subject, item);
        left = Math.min(left, box.x); top = Math.min(top, box.y); right = Math.max(right, box.x + box.width); bottom = Math.max(bottom, box.y + box.height);
        widest = Math.min(whole.width, Math.max(widest, whole.width / 3, (right - left) * 1.16, (bottom - top) * 1.24 * aspect));
        const height = widest / aspect;
        return clampView({ x: (left + right - widest) / 2, y: (top + bottom - height) / 2, width: widest, height }, subject);
      });
      const move = Math.min(1.6, pace * 0.55), entries = plans.map((value) => value + move * 0.45);
      return { duration, frameAt: (time) => ({ ...play(time, entries), view: glide(time, views, views[0]!, move) }) };
    }

    if (style === 'spotlight') {
      // Une salle sombre : le rond de lumière cherche l'élément, la caméra ne fait que se pencher.
      const views = cast.map((item) => focusOn(subject, item.box, aspect, 1.5)), move = Math.min(1.2, pace * 0.4), entries = plans.map((value) => value + move * 0.7);
      const spots = cast.map(({ box }) => ({ ...centre(box), radius: Math.max(whole.width * 0.06, Math.min(whole.width * 0.3, Math.hypot(box.width, box.height) * 0.62)) }));
      return { duration, entrance: 'fade', frameAt(time) {
        const rank = Math.max(0, rankAt(time)), a = spots[Math.max(0, rank - 1)]!, b = spots[rank]!, share = ease((time - plans[rank]!) / move);
        const strength = Math.min(ease((time - lead) / 0.9), 1 - ease((time - end) / 1.2));
        const spot = { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share, radius: a.radius + (b.radius - a.radius) * share, strength };
        return { ...play(time, entries), view: glide(time, views, whole, move), ...(strength > 0 ? { spot } : {}) };
      } };
    }

    if (style === 'comic') {
      // D'une case à l'autre : un mouvement bref, puis l'élément surgit.
      const move = Math.min(0.75, pace * 0.34), entries = plans.map((value) => value + move * 0.85);
      return { duration, entrance: 'pop', frameAt: (time) => ({ ...play(time, entries), view: glide(time, close, whole, move) }) };
    }

    // À rebours : on part de la fin, et la date remonte avec la caméra.
    const move = Math.min(1.3, pace * 0.42), entries = plans.map((value) => value + move * 0.72);
    // Deux débuts presque simultanés se classent aussi par leur fin : la date affichée, elle, ne repart jamais en avant.
    let earliest = Math.max(cast[0]!.time, subject.to);
    const dates = [earliest, ...cast.map((item) => (earliest = Math.min(earliest, item.time)))];
    return { duration, frameAt(time) {
      const rank = rankAt(time), before = dates[Math.max(0, rank)]!, now = dates[Math.max(0, rank) + 1]!;
      const clock = rank < 0 || time >= end ? null : before + (now - before) * ease((time - plans[rank]!) / move);
      return { ...play(time, entries), view: glide(time, close, whole, move), clock };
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
