import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseDocument } from '../core/schema';
import { createEditorStore, type EditorStore } from '../store/editor';
import { handleMessage, type AgentActivity } from './mcp';

const fixture = () => parseDocument(JSON.parse(readFileSync('src/core/fixtures/revolution.krono', 'utf8')));
let store: EditorStore, activity: AgentActivity[];
beforeEach(() => { store = createEditorStore(); store.getState().replace(fixture()); activity = []; });

const context = () => ({ store, guide: 'GUIDE', version: '1', onActivity: (entry: AgentActivity) => { activity.push(entry); } });
function send(method: string, params?: unknown): { result?: Record<string, unknown>; error?: { code: number } } {
  return JSON.parse(handleMessage(JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), context())!) as never;
}
function use(name: string, args: unknown = {}) {
  const { result } = send('tools/call', { name, arguments: args }) as { result: { content: { text: string }[]; isError?: boolean } };
  const { text } = result.content[0]!;
  return { failed: result.isError === true, text, json: <T,>() => JSON.parse(text) as T };
}
const doc = () => store.getState().document;

describe('le protocole', () => {
  it('se présente, dans la version demandée quand il la connaît', () => {
    expect(send('initialize', { protocolVersion: '2025-03-26' }).result).toMatchObject({ protocolVersion: '2025-03-26', serverInfo: { name: 'kronofrise' } });
    expect(send('initialize', { protocolVersion: '1999-01-01' }).result).toMatchObject({ protocolVersion: '2025-11-25' });
  });
  it('décrit ses outils par des schémas d’objet', () => {
    const { tools } = send('tools/list').result as { tools: { name: string; inputSchema: { type: string } }[] };
    expect(tools.map(({ name }) => name)).toEqual(['get_frise', 'get_guide', 'list_styles', 'add_items', 'update_items', 'remove_items', 'edit_lanes', 'set_document', 'set_masks', 'review', 'undo']);
    expect(tools.every(({ inputSchema }) => inputSchema.type === 'object')).toBe(true);
  });
  it('ne répond pas aux notifications, et refuse proprement le reste', () => {
    expect(handleMessage('{"jsonrpc":"2.0","method":"notifications/initialized"}', context())).toBeNull();
    expect(handleMessage('pas du json', context())).toContain('-32700');
    expect(send('resources/list').error?.code).toBe(-32601);
    expect(send('tools/call', { name: 'format_disk' }).error?.code).toBe(-32602);
    expect(JSON.parse(handleMessage('[{"jsonrpc":"2.0","id":1,"method":"ping"},{"jsonrpc":"2.0","method":"x"}]', context())!)).toHaveLength(1);
  });
});

describe('lire', () => {
  it('rend la frise sans réciter ses images', () => {
    const { text } = use('get_frise');
    expect(text).toContain('Prise de la Bastille');
    expect(text).toContain('embedded image');
    expect(text).not.toContain('base64');
    expect(store.getState().history.past).toHaveLength(0);
  });
  it('donne le guide, les styles et la relecture', () => {
    expect(use('get_guide').text).toBe('GUIDE');
    expect(use('list_styles').json<{ looks: unknown[] }>().looks).toHaveLength(20);
    expect(use('review').failed).toBe(false);
  });
});

describe('modifier', () => {
  it('ajoute en une seule étape d’annulation, et étend l’axe', () => {
    const before = doc();
    const { added } = use('add_items', { items: [
      { label: 'Naissance de Voltaire', date: '1694-11-21' }, { label: 'Lumières', start: '1715', end: '1789', color: 'ocre', lane: 'politique' },
      { label: 'Alésia', date: '52 av. J.-C.' },
    ] }).json<{ added: { id: string }[] }>();
    expect(added).toHaveLength(3);
    expect(doc().items.find(({ id }) => id === added[0]!.id)).toMatchObject({ kind: 'event', date: { year: 1694, month: 11, day: 21 } });
    expect(doc().items.find(({ id }) => id === added[2]!.id)).toMatchObject({ date: { year: -51 } });
    expect(doc().axis.start.year).toBeLessThan(-51);
    expect(activity.at(-1)).toEqual({ tool: 'add_items', items: added.map(({ id }) => id), changed: true });
    store.getState().undo();
    expect(doc()).toEqual(before);
  });
  it('refuse tout l’appel si une partie est fausse', () => {
    const before = doc();
    for (const items of [
      [{ label: 'Bon', date: '1789' }, { label: 'Sans date' }], [{ label: 'À l’envers', start: '1799', end: '1789' }], [{ label: 'x', date: '1789-02-31' }],
      [{ label: 'x', date: '1789', color: 'turquoise' }], [{ label: 'x', date: '1789', lane: 'inconnue' }], [{ label: 'x', date: '1789', image: { src: 'https://exemple.fr/a.png' } }],
      [{ label: 'x', date: 'un jour' }], [{ label: 'x', date: '1789', inconnu: 1 }], [{ id: before.items[0]!.id, label: 'x', date: '1789' }],
    ]) expect(use('add_items', { items }).failed, JSON.stringify(items)).toBe(true);
    expect(doc()).toBe(before);
    expect(activity).toHaveLength(0);
  });
  it('change les réglages d’une image sans toucher à l’image', () => {
    const item = doc().items.find(({ image }) => image)!;
    expect(use('update_items', { items: [{ id: item.id, image: { size: 'large', tint: 'sepia' } }] }).failed).toBe(false);
    expect(doc().items.find(({ id }) => id === item.id)?.image).toEqual({ ...item.image, size: 'large', tint: 'sepia' });
    expect(use('update_items', { items: [{ id: item.id, image: { src: '(embedded image, 3 KB)' } }] }).failed).toBe(true);
  });
  it('ne mélange pas événements et périodes', () => {
    const event = doc().items.find(({ kind }) => kind === 'event')!, period = doc().items.find(({ kind }) => kind === 'period')!;
    expect(use('update_items', { items: [{ id: event.id, end: '1800' }] }).failed).toBe(true);
    expect(use('update_items', { items: [{ id: period.id, date: '1800' }] }).failed).toBe(true);
  });
  it('gère les bandes, l’apparence et les blancs', () => {
    expect(use('edit_lanes', { add: [{ name: 'Arts' }], update: [{ lane: 'Politique', color: 'canard' }], order: ['Arts', 'Politique'] }).failed).toBe(false);
    expect(doc().lanes.map(({ name }) => name)).toEqual(['Arts', 'Politique']);
    expect(use('edit_lanes', { remove: ['Arts', 'Politique'] }).failed).toBe(true);
    expect(use('set_document', { title: 'Essai', look: 'pop', style: { corners: 'pill' }, figure: 'spiral', axis: { start: '1700', end: '1900' } }).failed).toBe(false);
    expect(doc()).toMatchObject({ meta: { title: 'Essai' }, figure: 'spiral', style: { backdrop: 'dots', corners: 'pill' }, axis: { start: { year: 1700 }, end: { year: 1900 } } });
    expect(use('set_document', { theme: 'inconnu' }).failed).toBe(true);
    const { id } = doc().items[0]!;
    use('set_masks', { masks: [{ id, hide: 'date' }] });
    expect(doc().pedagogy.maskedItems).toContainEqual({ itemId: id, hide: 'date' });
  });
  it('n’annule que ses propres modifications', () => {
    const { id } = doc().items[0]!;
    expect(use('undo').failed).toBe(true);
    use('remove_items', { ids: [id] });
    expect(use('undo').failed).toBe(false);
    expect(doc().items[0]!.id).toBe(id);
    use('remove_items', { ids: [id] });
    store.getState().dispatch({ name: 'setTitle', title: 'À la main' });
    expect(use('undo').failed).toBe(true);
    expect(doc().meta.title).toBe('À la main');
  });
  it('attend que la frise soit chargée', () => {
    store.setState({ ready: false });
    expect(use('get_frise').failed).toBe(true);
  });
  it('une panne interne ne casse pas l’échange', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    store.setState({ dispatch: () => { throw new Error('panne'); } });
    expect(send('tools/call', { name: 'set_document', arguments: { title: 'x' } }).error?.code).toBe(-32603);
    log.mockRestore();
  });
});
