/** Une figure en présentation : la caméra glisse sur le dessin, d'un élément au suivant. */
import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import type { FigureId, KronoDocument } from '../core/types';
import { buildFigure, type Box } from '../figures';
import { between, focusOn, overviewOf } from '../figures/view';
import { FigureView } from '../renderer/FigureView';
import { documentTheme } from '../themes/style';
import { canvasMeasurer } from './measureText';
import { easeCamera } from './presentationCamera';
import styles from './Presentation.module.css';

export function FigureStage({ doc, figureId, current, visible, size, duration }: {
  doc: KronoDocument; figureId: FigureId; current: string | undefined; visible: ReadonlySet<string> | null;
  size: { width: number; height: number }; duration: number;
}): JSX.Element {
  const figure = useMemo(() => buildFigure(doc, figureId, { measurer: canvasMeasurer }), [doc, figureId]);
  const aspect = size.width / Math.max(1, size.height);
  const box = figure.items.find((item) => item.id === current)?.box;
  const target = useMemo(() => box ? focusOn(figure, box, aspect, 2.4) : overviewOf(figure, aspect, 12), [aspect, box, figure]);
  const [view, setView] = useState<Box>(target);
  const now = useRef(view);
  useEffect(() => {
    let frame = 0;
    const from = now.current, start = performance.now();
    const tick = (time: number): void => {
      const progress = duration === 0 ? 1 : Math.min(1, Math.max(0, (time - start) / duration));
      now.current = between(from, target, easeCamera(progress)); setView(now.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  const appear = useMemo(() => visible === null ? undefined : new Map(figure.items.map((item) => [item.id, visible.has(item.id) ? 1 : 0])), [figure, visible]);
  return <FigureView figure={figure} title={doc.meta.title} theme={documentTheme(doc)} view={view} style={{ width: '100%', height: '100%' }} {...(appear ? { appear } : {})}>
    {box && <rect className={styles.highlight} x={box.x - 4} y={box.y - 4} width={box.width + 8} height={box.height + 8} rx={8} />}
  </FigureView>;
}
