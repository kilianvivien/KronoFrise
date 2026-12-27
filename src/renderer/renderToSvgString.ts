/**
 * Rendu headless : le **même** composant que l'écran, sérialisé en chaîne SVG
 * autonome (docs/format.md §9). Les jetons de `tokens.css` sont incorporés,
 * si bien que le fichier s'ouvre correctement hors de l'application.
 *
 * Interdit : tout code de dessin propre à l'export.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import tokensCss from '../ui/tokens.css?inline';
import type { SceneGraph } from '../layout/scene';
import { FigureView, type FigureViewProps } from './FigureView';
import type { Mark } from '../shared/marks';
import { Marks } from './Marks';
import { Frise, type FriseProps } from './Frise';

/**
 * `fontFace` porte la règle `@font-face` de la fonte du thème, en data URL.
 *
 * Elle est **passée**, pas calculée ici : les fichiers de police pèsent un
 * demi-mégaoctet une fois en base64, et les importer depuis le rendu les
 * aurait fait charger dès la première vignette de la bibliothèque. Seuls les
 * exports en ont besoin — à l'écran, la police est déjà là. C'est aussi le bon
 * sens de dépendance : `renderer/` ne remonte pas vers `export/`.
 */
export function renderToSvgString(props: FriseProps, fontFace = ''): string {
  const markup = renderToStaticMarkup(createElement(Frise, props));
  const style = `<style>${fontFace}${tokensCss}</style>`;
  return markup.replace(/^(<svg[^>]*>)/, `$1${style}`);
}

export function figureToSvgString(props: FigureViewProps, fontFace = ''): string {
  return renderToStaticMarkup(createElement(FigureView, props)).replace(/^(<svg[^>]*>)/, `$1<style>${fontFace}${tokensCss}</style>`);
}

/** Des marques seules : le papier d'un film, peint une fois pour toutes. */
export function marksToSvgString(marks: readonly Mark[], width: number, height: number): string {
  return renderToStaticMarkup(createElement('svg', { xmlns: 'http://www.w3.org/2000/svg', width: width * 2, height: height * 2, viewBox: `0 0 ${width} ${height}` }, createElement(Marks, { marks })))
    .replace(/^(<svg[^>]*>)/, `$1<style>${tokensCss}</style>`);
}

/** Raccourci : scène + titre, thème par défaut. */
export function sceneToSvg(scene: SceneGraph, title: string): string {
  return renderToSvgString({ scene, title });
}
