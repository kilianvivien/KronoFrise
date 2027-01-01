import { useLayoutEffect, useRef, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { toFractionalYear } from '../core/dates';
import { makeScale, type ScaleInsets } from '../layout/scale';
import { editorStore } from '../store/editor';
import { themedBase } from '../renderer/themeColors';
import { documentTheme } from '../themes/style';
import { clampPan, panLimits } from './camera';
import { M2 } from './strings';

const HEIGHT = 34;

export function Minimap({ width, zoom, pan, setPan, insets }: { insets: ScaleInsets; width: number; zoom: number; pan: number; setPan: (pan: number) => void }): JSX.Element {
  const doc = useStore(editorStore, (state) => state.preview ?? state.document);
  const drag = useRef<{ pointerId: number; offset: number } | null>(null);
  // Le minimap est plus étroit que la feuille : le zoom partage sa rangée.
  const host = useRef<HTMLDivElement>(null);
  const [track, setTrack] = useState(width);
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setTrack(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const theme = documentTheme(doc);
  const lane = (HEIGHT - 12) / Math.max(doc.lanes.length, 1);
  const full = makeScale(doc.axis, track, 0, 1, insets), view = makeScale(doc.axis, width, pan, zoom, insets);
  const left = full.timeToX(view.xToTime(0)), right = full.timeToX(view.xToTime(width));
  const limits = panLimits(view);
  const go = (x: number) => setPan(clampPan(view, makeScale(doc.axis, width, 0, zoom, insets).timeToX(full.xToTime(x)) - width / 2));
  return <div ref={host} className="minimap" role="slider" aria-label={M2.minimap} aria-valuemin={Math.round(limits.min)} aria-valuemax={Math.round(limits.max)} aria-valuenow={Math.round(pan)} tabIndex={0}
    onKeyDown={(e) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) { e.preventDefault(); setPan(e.key === 'Home' ? 0 : e.key === 'End' ? view.maxPan() : clampPan(view, pan + (e.key === 'ArrowLeft' ? -1 : 1) * width / 4)); } }}
    onPointerDown={(e) => { if (drag.current || e.button !== 0) return; const x = e.clientX - e.currentTarget.getBoundingClientRect().left; drag.current = { pointerId: e.pointerId, offset: x >= left && x <= right ? x - (left + right) / 2 : 0 }; e.currentTarget.setPointerCapture(e.pointerId); if (x < left || x > right) go(x); }}
    onPointerMove={(e) => { if (drag.current?.pointerId === e.pointerId) { go(e.clientX - e.currentTarget.getBoundingClientRect().left - drag.current.offset); } }} onPointerUp={(e) => { if (drag.current?.pointerId !== e.pointerId) return; drag.current = null; if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); }} onPointerCancel={(e) => { if (drag.current?.pointerId === e.pointerId) drag.current = null; }} onLostPointerCapture={(e) => { if (drag.current?.pointerId === e.pointerId) drag.current = null; }}>
    <svg width="100%" height={HEIGHT} viewBox={`0 0 ${track} ${HEIGHT}`} aria-hidden="true">
      <rect className="minimapTrack" x={0} y={0} width={track} height={HEIGHT} rx={7} />
      {zoom > 1 && <rect className="minimapView" x={Math.max(left, 0) + 1.5} y={1.5} width={Math.max(Math.min(right, track) - Math.max(left, 0) - 3, 4)} height={HEIGHT - 3} rx={5.5} />}
      {doc.items.map((item) => {
        const y = 6 + doc.lanes.findIndex((l) => l.id === item.laneId) * lane;
        const x = full.timeToX(toFractionalYear(item.kind === 'event' ? item.date : item.start));
        const thickness = Math.max(2, Math.min(lane - 2, 12));
        return item.kind === 'event'
          ? <rect key={item.id} x={x - 1} y={y} width={2} height={thickness} rx={1} fill={themedBase(item.color, theme)} />
          : <rect key={item.id} x={x} y={y + thickness / 4} width={Math.max(2, full.timeToX(toFractionalYear(item.end)) - x)} height={thickness / 2} rx={1} fill={themedBase(item.color, theme)} opacity={.45} />;
      })}
    </svg>
  </div>;
}
