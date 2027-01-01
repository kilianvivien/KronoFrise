import { useEffect, useRef } from 'react';
import type { KronoDocument } from '../core/types';
import { fitInsets } from '../layout/fit';
import { overviewOf } from '../figures/view';
import { layout } from '../layout/layout';
import { makeScale } from '../layout/scale';
import { saveThumbnail } from '../store/persistence';
import { documentTheme } from '../themes/style';
import { canvasMeasurer } from './measureText';

/** La frise dessinée par le rendu partagé : la vignette montre la vraie frise. */
export async function thumbnailSvg(doc: KronoDocument, width = 400): Promise<{ svg: string; height: number }> {
  const { renderToSvgString } = await import('../renderer/renderToSvgString');
  if (doc.figure !== undefined) {
    const { figureToSvgString } = await import('../renderer/renderToSvgString'), { buildFigure } = await import('../figures');
    const figure = buildFigure(doc, doc.figure, { measurer: canvasMeasurer });
    // La vignette a une largeur fixe : une figure haute s'y tient entière, centrée.
    const height = width * 0.625, view = overviewOf(figure, 1.6, 10);
    return { svg: figureToSvgString({ figure, title: doc.meta.title, theme: documentTheme(doc), view }).replace(/ width="[^"]*" height="[^"]*"/, ` width="${width}" height="${height}"`), height };
  }
  const scene = layout(doc, makeScale(doc.axis, width, 0, 1, fitInsets(doc, width, canvasMeasurer)), { measurer: canvasMeasurer, height: width * 0.625 });
  return { svg: renderToSvgString({ scene, title: doc.meta.title, theme: documentTheme(doc) }), height: scene.height };
}

/** Uses the shared renderer; this is a cache, never part of the document transaction. */
export function useThumbnail(doc: KronoDocument, ready: boolean, revision: number): void {
  const previous = useRef({ id: '', time: 0 });
  useEffect(() => {
    if (!ready) return;
    const delay = previous.current.id === doc.id ? Math.max(500, 30_000 - (Date.now() - previous.current.time)) : 500;
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
      const { svg, height } = await thumbnailSvg(doc);
      if (cancelled) return;
      previous.current = { id: doc.id, time: Date.now() };
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        if (cancelled) return;
        const canvas = document.createElement('canvas'); canvas.width = 400; canvas.height = height;
        canvas.getContext('2d')?.drawImage(image, 0, 0);
        canvas.toBlob((blob) => { if (blob) void saveThumbnail(doc.id, blob).catch(() => {}); }, 'image/png');
      };
      image.onerror = () => URL.revokeObjectURL(url); image.src = url;
      })().catch(() => {});
    }, delay);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [doc, ready, revision]);
}
