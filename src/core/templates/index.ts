/**
 * Galerie de modèles — PLAN.md §5, M5 : des frises toutes faites, classées
 * par niveau scolaire. Comme les fixtures, elles sont écrites en TypeScript
 * et validées par `parseDocument` dans `templates.test.ts`.
 *
 * Trois d'entre elles *sont* les fixtures de docs/format.md §10 : la galerie
 * remplace la rangée « Exemples », elle ne la double pas.
 */
import { antiquite, grandesPeriodes, revolution } from '../fixtures';
import { newId } from '../ids';
import type { KronoDocument } from '../types';
import { buildTemplate, SCHOOL_LEVELS, type SchoolLevel, type Template } from './build';
import { avantLaFrance, guerresEtEurope, regimesPolitiques, tempsDesRois } from './cycle3';
import { chretientesEtIslam, guerresTotales, mondeDepuis1945, renaissance } from './cycle4';

export { SCHOOL_LEVELS, type SchoolLevel, type Template };

/** Dans l'ordre du programme : du plus large au plus récent. */
export const TEMPLATES: readonly Template[] = [
  { id: 'grandes-periodes', levels: ['cm1', 'cm2', '6e'], document: grandesPeriodes },
  buildTemplate(avantLaFrance),
  { id: 'antiquite', levels: ['6e'], document: antiquite },
  buildTemplate(chretientesEtIslam),
  buildTemplate(tempsDesRois),
  buildTemplate(renaissance),
  { id: 'revolution', levels: ['cm1', '4e'], document: revolution },
  buildTemplate(regimesPolitiques),
  buildTemplate(guerresEtEurope),
  buildTemplate(guerresTotales),
  buildTemplate(mondeDepuis1945),
];

/** `null` : tous les niveaux. */
export function templatesForLevel(level: SchoolLevel | null): Template[] {
  return TEMPLATES.filter((template) => level === null || template.levels.includes(level));
}

/**
 * La frise que l'enseignant va modifier : une copie à lui, datée d'aujourd'hui.
 * Le modèle n'est jamais touché, et l'ouvrir deux fois donne deux frises.
 */
export function instantiateTemplate(template: Template, now = new Date()): KronoDocument {
  const at = now.toISOString();
  return {
    ...structuredClone(template.document),
    id: newId(),
    meta: { ...template.document.meta, createdAt: at, modifiedAt: at },
  };
}
