import { describe, expect, it } from 'vitest';
import { maskAll } from './pedagogy';
import { apply } from './commands';
import { chronological } from './document';
import { exportCsv, exportText } from './exporters';
import { antiquite, grandesPeriodes, revolution } from './fixtures/index';
import { importText } from './importers';
import type { Item, KronoDocument } from './types';

const essence = (doc: KronoDocument) => chronological(doc.items).map((item: Item) => ({
  dates: item.kind === 'event' ? [item.date] : [item.start, item.end],
  label: item.label, description: item.description, color: item.color,
  lane: doc.lanes.find((lane) => lane.id === item.laneId)?.name,
}));

describe('export en tableau', () => {
  it.each([['revolution', revolution], ['antiquite', antiquite], ['grandes périodes', grandesPeriodes]] as const)('%s : ce qui est écrit se relit', (_name, doc) => {
    const back = importText(exportCsv(doc));
    expect(back.skipped).toEqual([]);
    expect(essence(back.document)).toEqual(essence(doc));
  });

  it('protège séparateurs, guillemets, retours à la ligne, formules et couleurs personnelles', () => {
    const [first] = revolution.items;
    const doc: KronoDocument = { ...revolution, items: [
      { ...first!, label: '=HYPERLINK("x";"y")', description: 'Une ligne ; puis\n« une autre », "citée"', color: '#12ab34' },
      { ...first!, id: 'b', label: '- tiret', description: '@note' },
    ] };
    const csv = exportCsv(doc);
    expect(csv).toContain("'=HYPERLINK");
    expect(essence(importText(csv).document)).toEqual(essence(doc));
  });
});

describe('import d’un tableau abîmé', () => {
  it('un guillemet jamais refermé n’avale pas les lignes suivantes', () => {
    const { document } = importText('date;nom\n1789;"Bastille\n1815;Waterloo');
    expect(document.items).toHaveLength(2);
  });
});

describe('export en texte', () => {
  it('donne une liste chronologique', () => {
    const lines = exportText(revolution).split('\n');
    expect(lines[0]).toBe(revolution.meta.title);
    expect(lines.filter((line) => line.includes('\u00A0: '))).toHaveLength(revolution.items.length);
    expect(exportText(revolution)).toMatch(/14 juillet 1789\u00A0: /);
  });

  it('ne laisse rien fuir des réponses masquées', () => {
    const text = exportText(apply(revolution, maskAll(revolution, 'label')), { masked: true });
    for (const item of revolution.items) {
      expect(text.split('\n').slice(3).join('\n')).not.toContain(item.label);
      if (item.description) expect(text).not.toContain(item.description);
    }
  });
});
