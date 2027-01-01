import type { JSX } from 'react';

/**
 * Un libellé sur une ou plusieurs lignes. Un seul `<text>` le porte : il se
 * sélectionne et se lit d'un trait, l'espace de fin séparant les lignes.
 */
export function Rows({ rows, x }: { rows: readonly { text: string; y: number }[]; x: number }): JSX.Element {
  if (rows.length === 1) return <>{rows[0]!.text}</>;
  return <>{rows.map(({ text, y }, i) => <tspan key={y} x={x} y={y}>{i < rows.length - 1 ? `${text} ` : text}</tspan>)}</>;
}
