import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseDocument } from '../core/schema';
import { editorStore } from '../store/editor';
import { COMMAND_IDS, type CommandHandlers } from './commands';
import type { MenuEntry } from './ContextMenu';
import { axisMenu, canvasMenu, convertItem, itemMenu, laneMenu, type MenuHost } from './contextMenus';

vi.mock('./StylePanel', () => ({ surprise: () => {} }));
beforeEach(() => editorStore.getState().replace(parseDocument(JSON.parse(readFileSync('src/core/fixtures/revolution.krono', 'utf8')))));

const doc = () => editorStore.getState().document;
const host = (over: Partial<MenuHost> = {}): MenuHost => ({
  doc: doc(), handlers: Object.fromEntries(COMMAND_IDS.map((id) => [id, { run: () => {} }])) as unknown as CommandHandlers,
  select: editorStore.getState().select, rename: () => {}, focus: () => {}, inspect: () => {}, showLane: () => {}, visibleYears: 60, ...over,
});
function choose(entries: readonly MenuEntry[], ...path: string[]): void {
  const entry = entries.find((entry) => 'label' in entry && entry.kind !== 'title' && entry.label.startsWith(path[0]!));
  if (!entry) throw new Error(`« ${path[0]} » absent : ${entries.map((entry) => 'label' in entry ? entry.label : entry.kind).join(', ')}`);
  if (entry.kind === 'menu') choose(entry.entries, ...path.slice(1)); else if (entry.kind === 'action') entry.run();
}
const event = () => doc().items.find(({ kind }) => kind === 'event')!, period = () => doc().items.find(({ kind }) => kind === 'period')!;

describe('menu d’un élément', () => {
  it('chaque réglage est une seule étape d’annulation', () => {
    const before = doc(), { id } = event();
    choose(itemMenu(host(), [id]), 'Remplissage', 'Hachures');
    expect(event().fillStyle).toBe('hatch');
    choose(itemMenu(host(), [id, period().id]), 'Déplacer vers', 'Nouvelle bande');
    expect(doc().lanes).toHaveLength(before.lanes.length + 1);
    expect(event().laneId).toBe(doc().lanes.at(-1)!.id);
    editorStore.getState().undo(); editorStore.getState().undo();
    expect(doc()).toEqual(before);
  });
  it('copie l’apparence d’un élément sur d’autres', () => {
    const source = period(), target = event();
    choose(itemMenu(host(), [source.id]), 'Copier l’apparence');
    choose(itemMenu(host(), [target.id]), 'Coller l’apparence');
    expect(event()).toMatchObject({ color: source.color, kind: 'event' });
    expect(event()).not.toHaveProperty('shape');
  });
  it('transforme un événement en période et retour, à la même place et avec ses blancs', () => {
    const before = event(), index = doc().items.indexOf(before);
    editorStore.getState().dispatch({ name: 'setMask', itemId: before.id, hide: 'date' });
    const masks = doc().pedagogy.maskedItems;
    editorStore.getState().dispatch(convertItem(doc(), before.id)!);
    expect(parseDocument(doc()).items[index]).toMatchObject({ id: before.id, kind: 'period', label: before.label });
    expect(doc().pedagogy.maskedItems).toEqual(masks);
    editorStore.getState().dispatch(convertItem(doc(), before.id)!);
    expect(doc().items[index]).toEqual(before);
  });
  it('sélectionne ce qui suit', () => {
    choose(itemMenu(host(), [period().id]), 'Sélectionner', 'À partir');
    const { selection } = editorStore.getState();
    expect(selection).toContain(period().id);
    expect(selection.length).toBeLessThan(doc().items.length);
  });
});

describe('menus de la feuille, des bandes et de l’axe', () => {
  const spot = { x: 0, y: 0, itemId: null, laneId: null, date: { year: 1800 }, axis: false };
  it('pose un élément valide à la date visée, sans l’ajouter avant qu’il soit nommé', () => {
    const rename = vi.fn(), entries = canvasMenu(host({ rename }), spot);
    choose(entries, 'Événement ici'); choose(entries, 'Période à partir');
    expect(rename.mock.calls.map(([, created]) => created as unknown)).toMatchObject([{ kind: 'event', date: { year: 1800 } }, { kind: 'period', start: { year: 1800 }, end: { year: 1808 } }]);
    for (const [, created] of rename.mock.calls) expect(() => parseDocument({ ...doc(), items: [created] })).not.toThrow();
    expect(editorStore.getState().history.past).toHaveLength(0);
  });
  it('coupe, borne et ajuste l’axe', () => {
    choose(axisMenu(host(), { year: 1800 }), 'Couper'); expect(doc().axis.segments).toHaveLength(2);
    choose(axisMenu(host(), { year: 1800 }), 'Retirer la coupure'); expect(doc().axis.segments).toHaveLength(1);
    choose(axisMenu(host(), { year: 1820 }), 'Terminer'); expect(doc().axis.end).toEqual({ year: 1820 });
    choose(axisMenu(host(), { year: 1820 }), 'Ajuster'); expect(doc().axis.end.year).toBeGreaterThan(1830);
  });
  it('insère et déplace les bandes', () => {
    const { id } = doc().lanes[0]!;
    choose(laneMenu(host(), id), 'Nouvelle bande au-dessus'); expect(doc().lanes[1]!.id).toBe(id);
    choose(laneMenu(host(), id), 'Monter'); expect(doc().lanes[0]!.id).toBe(id);
  });
});
