/**
 * La caméra de l'éditeur — DESIGN.md §8.
 *
 * Un geste (molette, pincement, glissement, minimap) la pose directement : elle
 * suit la main. Une commande (zoom, ajuster, trouver) la fait voyager en 240 ms,
 * pour que l'œil garde ses repères. Un geste interrompt toujours un voyage.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { glide as glideAt, type Camera } from './presentationCamera';
import { cssMilliseconds, TOKENS } from './tokenValues';

export interface EditorCamera extends Camera {
  setZoom: (zoom: number) => void;
  setPan: (pan: number) => void;
  /** voyage vers un cadrage, vu dans une fenêtre de `width` pixels */
  glide: (to: Camera, width: number) => void;
  /** cadrage visé : celui de l'arrivée si un voyage est en cours */
  target: () => Camera;
}

export function useCamera(): EditorCamera {
  const [camera, setCamera] = useState<Camera>({ zoom: 1, pan: 0 });
  const current = useRef(camera);
  const goal = useRef(camera);
  const frame = useRef(0);
  const put = useCallback((next: Camera) => { current.current = next; setCamera(next); }, []);
  const jump = useCallback((patch: Partial<Camera>) => {
    cancelAnimationFrame(frame.current);
    const next = { ...current.current, ...patch };
    goal.current = next; put(next);
  }, [put]);
  const glide = useCallback((to: Camera, width: number) => {
    cancelAnimationFrame(frame.current);
    goal.current = to;
    const from = current.current, start = performance.now();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = still ? 0 : cssMilliseconds(TOKENS['--motion-camera'] ?? '');
    if (duration <= 0 || (from.zoom === to.zoom && from.pan === to.pan)) { put(to); return; }
    const tick = (): void => {
      const progress = (performance.now() - start) / duration;
      if (progress >= 1) { put(to); return; }
      put(glideAt(from, to, progress, width));
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [put]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const setZoom = useCallback((zoom: number) => jump({ zoom }), [jump]);
  const setPan = useCallback((pan: number) => jump({ pan }), [jump]);
  const target = useCallback(() => goal.current, []);
  return { ...camera, setZoom, setPan, glide, target };
}
