/**
 * Écriture compacte d'un modèle : une graine par frise, que `buildTemplate`
 * déplie en document `.krono` complet. Les identifiants sont déduits de celui
 * du modèle, donc stables d'une construction à l'autre.
 */
import type { PaletteId } from '../../shared/palette';
import { yearFromBc } from '../dates';
import type { EventItem, FillStyle, Item, KDate, KronoDocument, PeriodItem } from '../types';

/** Niveaux du programme d'histoire, cycles 3 et 4. */
export const SCHOOL_LEVELS = ['cm1', 'cm2', '6e', '5e', '4e', '3e'] as const;
export type SchoolLevel = (typeof SCHOOL_LEVELS)[number];

/** Une année seule, ou une date complète quand le jour compte. */
type When = number | KDate;

export interface PeriodSeed {
  label: string;
  from: When;
  to: When;
  color: PaletteId;
  shape?: PeriodItem['shape'];
  fillStyle?: FillStyle;
  fuzzyStart?: boolean;
  fuzzyEnd?: boolean;
}

export type EventSeed = [label: string, date: When, color: PaletteId];

export interface LaneSeed {
  name: string;
  periods?: PeriodSeed[];
  events?: EventSeed[];
}

export interface TemplateSeed {
  id: string;
  title: string;
  levels: readonly SchoolLevel[];
  themeId?: string;
  from: number;
  to: number;
  lanes: LaneSeed[];
}

export interface Template {
  id: string;
  levels: readonly SchoolLevel[];
  document: KronoDocument;
}

/** « 52 av. J.-C. » s'écrit `bc(52)` : la convention astronomique reste dans core/dates. */
export function bc(year: number, rest: Omit<KDate, 'year'> = {}): KDate {
  return { year: yearFromBc(year), ...rest };
}

/** Date approximative (« vers 496 »). */
export function circa(year: number): KDate {
  return { year, circa: true };
}

const toDate = (when: When): KDate => (typeof when === 'number' ? { year: when } : when);

/** Les modèles sont datés du jour où la galerie a été écrite. */
const WRITTEN_AT = '2026-10-12T09:00:00.000Z';

export function buildTemplate(seed: TemplateSeed): Template {
  const items: Item[] = [];
  const lanes = seed.lanes.map((lane, laneIndex) => {
    const laneId = `${seed.id}-l${laneIndex + 1}`;
    (lane.periods ?? []).forEach(({ from, to, shape, ...rest }, index) => {
      const period: PeriodItem = {
        id: `${laneId}-p${index + 1}`, kind: 'period', laneId,
        start: toDate(from), end: toDate(to), shape: shape ?? 'bar', ...rest,
      };
      items.push(period);
    });
    (lane.events ?? []).forEach(([label, date, color], index) => {
      const event: EventItem = { id: `${laneId}-e${index + 1}`, kind: 'event', laneId, label, color, date: toDate(date) };
      items.push(event);
    });
    return { id: laneId, name: lane.name };
  });
  return {
    id: seed.id,
    levels: seed.levels,
    document: {
      schema: 'krono/1',
      id: `modele-${seed.id}`,
      meta: { title: seed.title, createdAt: WRITTEN_AT, modifiedAt: WRITTEN_AT },
      axis: { start: { year: seed.from }, end: { year: seed.to }, segments: [{ until: { year: seed.to }, weight: 1 }] },
      themeId: seed.themeId ?? 'manuel-scolaire',
      lanes,
      items,
      pedagogy: { maskedItems: [] },
    },
  };
}
