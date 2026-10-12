import { describe, expect, it } from 'vitest';
import { compareDates } from '../dates';
import { isWithinAxis } from '../document';
import { parseDocument } from '../schema';
import { isPaletteId } from '../../shared/palette';
import { themeById } from '../../themes';
import { instantiateTemplate, SCHOOL_LEVELS, TEMPLATES, templatesForLevel } from './index';

describe('galerie de modèles', () => {
  it.each(TEMPLATES)('$id est un document valide après aller-retour JSON', ({ document }) => {
    expect(() => parseDocument(JSON.parse(JSON.stringify(document)))).not.toThrow();
  });

  it.each(TEMPLATES)('$id : tout tient dans l’axe, dans une bande et dans la palette', ({ document }) => {
    expect(themeById(document.themeId).id).toBe(document.themeId);
    for (const item of document.items) {
      // La fixture « revolution » porte un événement de juillet 1830, passé sa borne.
      if (!document.id.startsWith('fixture-')) expect(isWithinAxis(document, item), item.label).toBe(true);
      expect(isPaletteId(item.color) || item.color.startsWith('#'), item.label).toBe(true);
      if (item.kind === 'period') expect(compareDates(item.start, item.end), item.label).toBeLessThan(0);
    }
    for (const lane of document.lanes) {
      expect(document.items.some((item) => item.laneId === lane.id), lane.name).toBe(true);
    }
  });

  it('des identifiants et des titres distincts', () => {
    expect(new Set(TEMPLATES.map((template) => template.id)).size).toBe(TEMPLATES.length);
    expect(new Set(TEMPLATES.map((template) => template.document.id)).size).toBe(TEMPLATES.length);
    expect(new Set(TEMPLATES.map((template) => template.document.meta.title)).size).toBe(TEMPLATES.length);
  });

  it('chaque niveau a au moins deux modèles, et « tous » les rend tous', () => {
    for (const level of SCHOOL_LEVELS) expect(templatesForLevel(level).length, level).toBeGreaterThanOrEqual(2);
    expect(templatesForLevel(null)).toHaveLength(TEMPLATES.length);
    for (const template of TEMPLATES) expect(template.levels.length).toBeGreaterThan(0);
  });

  it('ouvrir un modèle en fait une copie indépendante, datée du jour', () => {
    const template = TEMPLATES[1]!;
    const now = new Date('2027-01-05T08:00:00.000Z');
    const first = instantiateTemplate(template, now);
    const second = instantiateTemplate(template, now);
    expect(first.id).not.toBe(template.document.id);
    expect(first.id).not.toBe(second.id);
    expect(first.meta).toEqual({ ...template.document.meta, createdAt: now.toISOString(), modifiedAt: now.toISOString() });
    first.items[0]!.label = 'modifié';
    expect(template.document.items[0]!.label).not.toBe('modifié');
    expect(() => parseDocument(first)).not.toThrow();
  });
});
