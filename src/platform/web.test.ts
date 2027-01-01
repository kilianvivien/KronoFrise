import { afterEach, describe, expect, it, vi } from 'vitest';
import { webPlatform } from './web';

afterEach(() => vi.unstubAllGlobals());

const writable = () => {
  const write = vi.fn().mockResolvedValue(undefined), close = vi.fn().mockResolvedValue(undefined);
  return { write, close, createWritable: vi.fn().mockResolvedValue({ write, close }) };
};

describe('plateforme web — File System Access', () => {
  it('ouvre un .krono et garde de quoi le réécrire', async () => {
    const handle = { getFile: vi.fn().mockResolvedValue(new File(['{"x":1}'], 'cours.krono')) };
    vi.stubGlobal('window', { showOpenFilePicker: vi.fn().mockResolvedValue([handle]) });
    expect(await webPlatform.openFile()).toEqual({ name: 'cours.krono', text: '{"x":1}', file: { name: 'cours.krono', handle } });
  });

  it('ne garde pas de quoi réécrire un import : il s’enregistrera sous un autre nom', async () => {
    const handle = { getFile: vi.fn().mockResolvedValue(new File(['a;b'], 'liste.csv')) };
    vi.stubGlobal('window', { showOpenFilePicker: vi.fn().mockResolvedValue([handle]) });
    expect((await webPlatform.openFile())?.file).toBeNull();
  });

  it('enregistre par le sélecteur, puis réécrit en place sans le rouvrir', async () => {
    const target = { name: 'cours.krono', ...writable() };
    const picker = vi.fn().mockResolvedValue(target);
    vi.stubGlobal('window', { showSaveFilePicker: picker });
    expect(webPlatform.capabilities.saveInPlace).toBe(true);

    const first = await webPlatform.saveFile('v1', 'Mon cours.krono', null);
    expect(first).toEqual({ status: 'saved', file: { name: 'cours.krono', handle: target } });
    expect(picker).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: 'Mon cours.krono' }));

    if (first.status !== 'saved' || first.file === null) throw new Error('no file');
    await webPlatform.saveFile('v2', 'Mon cours.krono', first.file);
    expect(picker).toHaveBeenCalledOnce();
    expect(target.write.mock.calls.map((call) => call[0] as unknown)).toEqual(['v1', 'v2']);
    expect(target.close).toHaveBeenCalledTimes(2);
  });

  it('traite le renoncement comme un non-événement, mais laisse remonter les échecs', async () => {
    const abort = () => Promise.reject(new DOMException('cancel', 'AbortError'));
    vi.stubGlobal('window', { showOpenFilePicker: abort, showSaveFilePicker: abort });
    expect(await webPlatform.openFile()).toBeNull();
    expect(await webPlatform.saveFile('x', 'a.krono', null)).toEqual({ status: 'cancelled' });
    expect(await webPlatform.exportFile(new Blob(['x']), { filename: 'a.pdf', description: 'PDF', mime: 'application/pdf', extension: '.pdf' })).toBe(false);
    vi.stubGlobal('window', { showSaveFilePicker: () => Promise.reject(new Error('permission')) });
    await expect(webPlatform.saveFile('x', 'a.krono', null)).rejects.toThrow('permission');
  });
});

describe('plateforme web — repli sans File System Access', () => {
  it('télécharge le fichier, sans rien garder pour le réécrire', async () => {
    const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } });
    expect(webPlatform.capabilities.saveInPlace).toBe(false);
    expect(await webPlatform.saveFile('{}', 'Mon cours.krono', null)).toEqual({ status: 'saved', file: null });
    expect(link.download).toBe('Mon cours.krono'); expect(link.href).toMatch(/^blob:/);
    expect(link.click).toHaveBeenCalledOnce(); expect(link.remove).toHaveBeenCalledOnce();
  });

  it('lit un fichier téléversé par le champ de repli', async () => {
    const callbacks = new Map<string, () => void>();
    const input = { type: '', accept: '', hidden: false, files: [new File(['{"y":2}'], 'cours.krono')],
      addEventListener: (name: string, fn: () => void) => { callbacks.set(name, fn); },
      click: () => callbacks.get('change')?.(), remove: vi.fn(),
    };
    vi.stubGlobal('window', {}); vi.stubGlobal('document', { createElement: () => input, body: { append: vi.fn() } });
    expect(await webPlatform.openFile()).toEqual({ name: 'cours.krono', text: '{"y":2}', file: null });
    expect(input.remove).toHaveBeenCalledOnce();
  });

  it('refuse un fichier de plus de 20 Mo avant de le lire', async () => {
    const big = new File(['x'], 'gros.krono');
    Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 });
    vi.stubGlobal('window', { showOpenFilePicker: vi.fn().mockResolvedValue([{ getFile: () => Promise.resolve(big) }]) });
    await expect(webPlatform.openFile()).rejects.toThrow(/20 Mo/);
  });
});

describe('plateforme web — fenêtre', () => {
  it('nomme l’onglet d’après la frise, avec une marque quand le fichier est modifié', () => {
    const doc = { title: '' };
    vi.stubGlobal('document', doc);
    webPlatform.setWindowState({ title: 'La Révolution', edited: false, file: null });
    expect(doc.title).toBe('La Révolution — KronoFrise');
    webPlatform.setWindowState({ title: 'La Révolution', edited: true, file: null });
    expect(doc.title).toBe('• La Révolution — KronoFrise');
  });
});
