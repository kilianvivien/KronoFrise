/**
 * Une piste : une ligne du temps qui n'est pas forcément droite. Tout se
 * repère par la distance `s` parcourue depuis son début, si bien qu'une
 * période, une graduation ou un texte se dessinent de la même façon sur un
 * serpentin, un cadran ou une spirale.
 */
import { n } from '../shared/marks';

export interface TrackPoint { x: number; y: number; /** direction du parcours, en radians */ angle: number }
export interface Track {
  length: number;
  at(s: number): TrackPoint;
  /** ligne brisée de `from` à `to`, décalée de `offset` vers la gauche du parcours */
  points(from: number, to: number, offset?: number): [number, number][];
}

const STEP = 5;

function sampled(length: number, at: (s: number) => TrackPoint, bends: (from: number, to: number) => number[]): Track {
  return {
    length, at,
    points(from, to, offset = 0) {
      return [from, ...bends(from, to), to].map((s) => {
        const { x, y, angle } = at(s);
        return [n(x + Math.sin(angle) * offset), n(y - Math.cos(angle) * offset)];
      });
    },
  };
}

function every(from: number, to: number, step = STEP): number[] {
  const count = Math.max(1, Math.ceil((to - from) / step));
  return Array.from({ length: count - 1 }, (_unused, i) => from + ((i + 1) * (to - from)) / count);
}

export interface Line { x: number; y: number; angle: number; length: number }
/** `turn` : +1 dans le sens horaire. `a` : angle du rayon au départ. */
export interface Arc { cx: number; cy: number; r: number; a: number; turn: 1 | -1; length: number }

export function pathTrack(pieces: readonly (Line | Arc)[]): Track {
  const starts: number[] = [];
  let length = 0;
  for (const piece of pieces) { starts.push(length); length += piece.length; }
  const indexAt = (s: number): number => {
    let i = pieces.length - 1;
    while (i > 0 && starts[i]! > s) i--;
    return i;
  };
  const at = (s: number): TrackPoint => {
    const i = indexAt(s), piece = pieces[i]!, along = s - starts[i]!;
    if (!('cx' in piece)) return { x: piece.x + Math.cos(piece.angle) * along, y: piece.y + Math.sin(piece.angle) * along, angle: piece.angle };
    const a = piece.a + (piece.turn * along) / piece.r;
    return { x: piece.cx + Math.cos(a) * piece.r, y: piece.cy + Math.sin(a) * piece.r, angle: a + (piece.turn * Math.PI) / 2 };
  };
  return sampled(length, at, (from, to) => pieces.flatMap((piece, i) => {
    const a = Math.max(from, starts[i]!), b = Math.min(to, starts[i]! + piece.length);
    if (b <= a) return [];
    return [a, ...('cx' in piece ? every(a, b) : []), b].filter((s) => s > from && s < to);
  }));
}

/** Spirale d'Archimède : `r = r0 + pitch × tours`. Le temps y avance à longueur constante. */
export function spiralTrack(cx: number, cy: number, r0: number, pitch: number, turns: number, start = -Math.PI / 2): Track {
  const steps = Math.ceil(turns * 180), slope = pitch / (2 * Math.PI), lengths = [0];
  const theta = (i: number): number => (i / steps) * turns * 2 * Math.PI;
  for (let i = 1; i <= steps; i++) {
    const mid = (theta(i) + theta(i - 1)) / 2;
    lengths.push(lengths[i - 1]! + Math.hypot(r0 + slope * mid, slope) * (theta(i) - theta(i - 1)));
  }
  const length = lengths[steps]!;
  const at = (s: number): TrackPoint => {
    const wanted = Math.max(0, Math.min(length, s));
    let low = 0, high = steps;
    while (high - low > 1) { const middle = (low + high) >> 1; if (lengths[middle]! <= wanted) low = middle; else high = middle; }
    const t = theta(low) + ((wanted - lengths[low]!) / Math.max(lengths[high]! - lengths[low]!, 1e-9)) * (theta(high) - theta(low));
    const r = r0 + slope * t, a = start + t;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, angle: a + Math.PI / 2 - Math.atan2(slope, r) };
  };
  return sampled(length, at, (from, to) => every(from, to));
}

/** Une courbe `y = f(x)` de gauche à droite, parcourue à longueur constante. */
export function curveTrack(from: number, to: number, f: (x: number) => number): Track {
  const steps = Math.max(2, Math.ceil((to - from) / 3)), dx = (to - from) / steps, lengths = [0];
  for (let i = 1; i <= steps; i++) lengths.push(lengths[i - 1]! + Math.hypot(dx, f(from + i * dx) - f(from + (i - 1) * dx)));
  const length = lengths[steps]!;
  const at = (s: number): TrackPoint => {
    const wanted = Math.max(0, Math.min(length, s));
    let low = 0, high = steps;
    while (high - low > 1) { const middle = (low + high) >> 1; if (lengths[middle]! <= wanted) low = middle; else high = middle; }
    const x = from + (low + (wanted - lengths[low]!) / (lengths[high]! - lengths[low]!)) * dx;
    return { x, y: f(x), angle: Math.atan2(f(x + 0.5) - f(x - 0.5), 1) };
  };
  return sampled(length, at, (a, b) => every(a, b));
}

export function polyline(points: readonly (readonly [number, number])[]): string {
  return `M ${points.map(([x, y]) => `${x} ${y}`).join(' L ')}`;
}

/** Le point de la piste le plus proche : c'est ce qui rend le glissement possible sur une courbe. */
export function nearest(track: Track, x: number, y: number): number {
  let best = 0, distance = Infinity;
  const count = Math.max(40, Math.ceil(track.length / 4));
  for (let i = 0; i <= count; i++) {
    const s = (i / count) * track.length, point = track.at(s), d = (point.x - x) ** 2 + (point.y - y) ** 2;
    if (d < distance) { distance = d; best = s; }
  }
  return best;
}
