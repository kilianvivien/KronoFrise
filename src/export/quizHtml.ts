/**
 * Quiz autocorrigé — PLAN-v2.md §5.4 : un fichier `.html` autonome.
 *
 * Deux rendus de la même scène par la chaîne partagée : la frise à compléter,
 * et la frise complète rangée dans un `<template>`. Quand une étiquette est
 * bien placée, la page échange le nœud masqué contre le vrai — elle ne
 * dessine rien elle-même (docs/format.md §9). C'est possible parce que
 * masquer ne déplace aucun élément, ce que `core/quiz.test.ts` vérifie.
 */
import { NEW_QUIZ, quizDocument, quizItems } from '../core/quiz';
import type { KronoDocument } from '../core/types';
import { itemBoxes } from '../layout/scene';
import { renderToSvgString } from '../renderer/renderToSvgString';
import { shuffle } from '../shared/shuffle';
import { documentTheme } from '../themes/style';
import { QUIZ, VIEWER } from '../ui/strings';
import { resolveToken } from '../ui/tokenValues';
import { escapeHtml, escapeJson } from './html';
import { asBands, exportScene, exportSvg, type SceneOptions } from './render';

export async function exportQuizHtml(doc: KronoDocument, options: SceneOptions): Promise<string> {
  const { QUIZ_SCRIPT } = await import('./quizScript');
  const question = quizDocument(asBands(doc), NEW_QUIZ);
  const masked = { ...options, worksheet: true };
  const scene = exportScene(question, masked);
  const svg = await exportSvg(question, masked);
  // Sans la fonte, déjà portée par la première image.
  const answers = renderToSvgString({ scene: exportScene(doc, { ...options, worksheet: false }), title: doc.meta.title, theme: documentTheme(doc) });
  const boxes = itemBoxes(scene);
  const labels = shuffle(quizItems(doc), doc.id).flatMap((item) => {
    const box = boxes.get(item.id);
    return box ? [{ id: item.id, label: item.label.trim(), ...box }] : [];
  });
  const data = {
    items: labels,
    strings: {
      hint: labels.length === 0 ? QUIZ.empty : QUIZ.hint, armed: QUIZ.armed('{label}'), correct: QUIZ.correct('{label}'), wrong: QUIZ.wrong('{label}'),
      revealed: QUIZ.revealed('{label}'), progress: '{placed} / {total}',
      score: QUIZ.score(-1, -2).replace('-1', '{first}').replace('-2', '{total}'),
    },
  };
  const token = (name: string): string => resolveToken(`var(${name})`);
  const title = escapeHtml(doc.meta.title);

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  html, body { height: 100%; margin: 0; }
  body { display: flex; flex-direction: column; font: 14px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; color: ${token('--text-primary')}; background: ${token('--chrome-bg')}; }
  #frise { flex: 1; min-height: 0; overflow: auto; background: ${resolveToken(documentTheme(doc).paper)}; }
  #frise svg { margin: 0 auto; }
  #frise [data-item-id]:focus-visible, .label:focus-visible, footer button:focus-visible { outline: 3px solid ${token('--focus-ring')}; outline-offset: 1px; }
  #frise.armed [data-item-id] { cursor: pointer; }
  .target { fill: none; stroke: ${token('--accent')}; stroke-width: 2px; pointer-events: none; }
  #message { margin: 0; padding: 10px 16px 6px; text-align: center; border-top: 1px solid ${token('--hairline')}; }
  #tray { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; max-height: 32%; overflow-y: auto; padding: 4px 16px 12px; }
  .label { min-height: 40px; padding: 0 14px; font: inherit; font-weight: 500; color: inherit; background: ${token('--field-bg')}; border: 1px solid ${token('--hairline')}; border-radius: 6px; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
  .label[aria-pressed=true] { color: ${token('--accent')}; border-color: ${token('--accent')}; }
  .label.wrong { border-color: ${token('--danger')}; }
  .label.lifted { position: relative; z-index: 2; box-shadow: ${token('--shadow-drag')}; pointer-events: none; }
  #tray.dragging { overflow: visible; }
  footer { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-top: 1px solid ${token('--hairline')}; }
  footer button { height: 36px; padding: 0 12px; font: inherit; color: inherit; background: ${token('--field-bg')}; border: 1px solid ${token('--hairline')}; border-radius: 6px; cursor: pointer; }
  footer button:disabled { opacity: .4; pointer-events: none; }
  #progress { min-width: 64px; text-align: center; font-variant-numeric: tabular-nums; }
  .made { margin-left: auto; color: ${token('--text-secondary')}; font-size: 11px; }
</style>
</head>
<body>
<main id="frise">${svg}</main>
<template id="answers">${answers}</template>
<p id="message" role="status"></p>
<div id="tray" role="group" aria-label="${escapeHtml(QUIZ.tray)}"></div>
<footer>
  <span id="progress"></span>
  <button id="answer" type="button" disabled>${escapeHtml(QUIZ.answer)}</button>
  <button id="restart" type="button">${escapeHtml(QUIZ.restart)}</button>
  <span class="made">${escapeHtml(VIEWER.madeWith)}</span>
</footer>
<script>window.__KRONO_QUIZ__ = ${escapeJson(data)};</script>
<script>${QUIZ_SCRIPT}</script>
</body>
</html>
`;
}
