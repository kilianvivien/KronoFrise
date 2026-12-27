/**
 * Les guides — DESIGN.md §24. Données pures : leur texte est dans `strings.ts`,
 * leur illustration est dessinée par `GuideArt.tsx`, et leur bouton lance la
 * vraie commande ou montre le vrai réglage.
 */
import { fold } from '../core/search';
import type { CommandId } from './commands';
import type { ChapterId } from './onboardingScene';
import { GUIDES } from './strings';

/** réglages que l'on sait montrer du doigt, par leur attribut `data-guide` */
export type Spot = 'figure' | 'theme' | 'axis' | 'lanes' | 'titleBlock';
export type GuideId = keyof typeof GUIDES.articles;
export type GuideArtId = { stage: ChapterId } | { drawn: 'dates' | 'lanes' | 'import' | 'figures' | 'themes' | 'film' | 'review' | 'palette' | 'save' | 'colors' | 'title' };
export interface Guide { id: GuideId; topic: keyof typeof GUIDES.topics; art: GuideArtId; command?: CommandId; spot?: Spot }

export const GUIDE_LIST: readonly Guide[] = [
  { id: 'place', topic: 'build', art: { stage: 'place' }, command: 'tool.event' },
  { id: 'dates', topic: 'build', art: { drawn: 'dates' } },
  { id: 'elastic', topic: 'build', art: { stage: 'elastic' }, spot: 'axis' },
  { id: 'lanes', topic: 'build', art: { drawn: 'lanes' }, spot: 'lanes' },
  { id: 'import', topic: 'build', art: { drawn: 'import' }, command: 'file.open' },
  { id: 'figures', topic: 'dress', art: { drawn: 'figures' }, spot: 'figure' },
  { id: 'themes', topic: 'dress', art: { drawn: 'themes' }, spot: 'theme' },
  { id: 'colors', topic: 'dress', art: { drawn: 'colors' }, command: 'edit.selectAll' },
  { id: 'title', topic: 'dress', art: { drawn: 'title' }, spot: 'titleBlock' },
  { id: 'present', topic: 'teach', art: { stage: 'present' }, command: 'mode.present' },
  { id: 'worksheet', topic: 'teach', art: { stage: 'practice' }, command: 'mode.worksheet' },
  { id: 'quiz', topic: 'teach', art: { stage: 'practice' }, command: 'mode.quiz' },
  { id: 'review', topic: 'teach', art: { drawn: 'review' }, command: 'view.review' },
  { id: 'export', topic: 'share', art: { stage: 'share' }, command: 'file.export' },
  { id: 'film', topic: 'share', art: { drawn: 'film' }, command: 'file.film' },
  { id: 'link', topic: 'share', art: { stage: 'share' }, command: 'file.share' },
  { id: 'save', topic: 'share', art: { drawn: 'save' }, command: 'file.save' },
  { id: 'fast', topic: 'fast', art: { drawn: 'palette' }, command: 'view.palette' },
];

/** Recherche sans accents ni ordre des mots ; un mot du titre pèse plus qu'un mot du texte. */
export function searchGuides(query: string): readonly Guide[] {
  const words = fold(query).split(/\s+/).filter((word) => word !== '');
  if (words.length === 0) return GUIDE_LIST;
  return GUIDE_LIST.flatMap((guide, order) => {
    const { title, steps, tip, words: more } = GUIDES.articles[guide.id];
    const head = fold(`${title} ${more}`), body = fold(`${steps.join(' ')} ${tip}`);
    let score = 0;
    for (const word of words) { if (head.includes(word)) score += 3 + (head.split(/[\s’,]+/).includes(word) ? 1 : 0) + (head.startsWith(word) ? 1 : 0); else if (body.includes(word)) score += 1; else return []; }
    return [{ guide, score, order }];
  }).sort((a, b) => b.score - a.score || a.order - b.order).map(({ guide }) => guide);
}
