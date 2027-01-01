import { describe, expect, it } from 'vitest';
import { createDocument } from '../core/document';
import { createMemoryPlatform } from '../platform/memory';
import { createEditorStore } from './editor';
import { isEdited, isPreserved, linkedFile, loadFile, openDocument, relinkFile, saveDocument, settleFile } from './documentFile';
import { serializeFile } from './fileIO';

function readyStore(title = 'Mon cours') {
  const store = createEditorStore();
  store.getState().replace(createDocument({ title }));
  return store;
}
const rename = (store: ReturnType<typeof readyStore>, title: string) => store.getState().dispatch({ name: 'setTitle', title });

describe('enregistrer un document dans un fichier', () => {
  it('demande où enregistrer la première fois, puis réécrit en place', async () => {
    const store = readyStore(), platform = createMemoryPlatform();
    expect(await saveDocument(store, platform)).toEqual({ status: 'saved', inPlace: false, linked: true, name: 'Mon cours.krono' });
    expect(platform.prompts.save).toBe(1);

    rename(store, 'Renommé');
    expect(isEdited(store.getState())).toBe(true);
    expect(await saveDocument(store, platform)).toMatchObject({ status: 'saved', inPlace: true, name: 'Mon cours.krono' });
    expect(platform.prompts.save).toBe(1);
    expect(isEdited(store.getState())).toBe(false);
    expect(JSON.parse(platform.disk.get('Mon cours.krono')!)).toMatchObject({ meta: { title: 'Renommé' } });
  });

  it('« Enregistrer sous… » redemande toujours, et lie le document au nouveau fichier', async () => {
    const store = readyStore(), platform = createMemoryPlatform();
    await saveDocument(store, platform);
    platform.saveAnswers.push('copie.krono');
    expect(await saveDocument(store, platform, { as: true })).toMatchObject({ inPlace: false, name: 'copie.krono' });
    expect(platform.prompts.save).toBe(2);
    expect(linkedFile(store.getState())?.name).toBe('copie.krono');
  });

  it('ne lie rien quand l’utilisateur renonce', async () => {
    const store = readyStore(), platform = createMemoryPlatform();
    platform.saveAnswers.push(null);
    expect((await saveDocument(store, platform)).status).toBe('cancelled');
    expect(store.getState().file).toBeNull();
  });

  it('sans réécriture possible (téléchargement), chaque ⌘S redemande', async () => {
    const store = readyStore(), platform = createMemoryPlatform({ saveInPlace: false });
    expect(await saveDocument(store, platform)).toMatchObject({ linked: false });
    await saveDocument(store, platform);
    expect(platform.prompts.save).toBe(2);
  });

  it('une modification pendant l’écriture laisse le document marqué modifié', async () => {
    const store = readyStore(), platform = createMemoryPlatform();
    const saving = saveDocument(store, platform);
    rename(store, 'Pendant');
    await saving;
    expect(isEdited(store.getState())).toBe(true);
  });
});

describe('ouvrir un fichier', () => {
  it('lie le document à son .krono, et le compte comme préservé', async () => {
    const store = readyStore(), platform = createMemoryPlatform();
    const doc = createDocument({ title: 'Waterloo' });
    platform.openAnswers.push({ name: 'waterloo.krono', text: serializeFile(doc), file: { name: 'waterloo.krono', handle: 'w' } });
    const opened = await openDocument(store, platform, () => Promise.resolve(true));
    expect(opened?.document.id).toBe(doc.id);
    expect(linkedFile(store.getState())).toMatchObject({ name: 'waterloo.krono', file: { handle: 'w' } });
    expect(isEdited(store.getState())).toBe(false);
    expect(isPreserved(store.getState())).toBe(true);
  });

  it('ne lie pas un import : l’enregistrer ne doit pas écraser le tableau d’origine', async () => {
    const store = readyStore();
    await loadFile(store, { name: 'liste.csv', text: '1789;Prise de la Bastille', file: null }, () => Promise.resolve(true));
    expect(store.getState().file).toBeNull();
  });

  it('ne remplace rien si le travail en cours ne peut pas être mis à l’abri', async () => {
    const store = readyStore(), before = store.getState().document;
    await loadFile(store, { name: 'a.krono', text: serializeFile(createDocument()), file: null }, () => Promise.resolve(false));
    expect(store.getState().document).toBe(before);
  });

  it('rompt le lien quand une autre frise prend la place', async () => {
    const store = readyStore(), platform = createMemoryPlatform();
    await saveDocument(store, platform);
    store.getState().replace(createDocument({ title: 'Autre' }));
    expect(linkedFile(store.getState())).toBeNull();
    expect(isEdited(store.getState())).toBe(false);
  });

  it('rejette un fichier illisible sans toucher au document ouvert', async () => {
    const store = readyStore(), before = store.getState().document;
    await expect(loadFile(store, { name: 'x.krono', text: '{', file: null }, () => Promise.resolve(true))).rejects.toThrow();
    expect(store.getState().document).toBe(before);
  });
});

describe('application de bureau : le fichier du document', () => {
  const file = (store: ReturnType<typeof readyStore>) => ({
    name: 'cours.krono', text: serializeFile(store.getState().document), file: { name: 'cours.krono', handle: '/cours.krono' },
  });

  it('relie au lancement la frise restaurée à son fichier', async () => {
    const store = readyStore(), platform = createMemoryPlatform();
    platform.last = file(store);
    await relinkFile(store, platform);
    expect(linkedFile(store.getState())?.name).toBe('cours.krono');
    expect(isEdited(store.getState())).toBe(false);
    await saveDocument(store, platform);
    expect(platform.prompts.save).toBe(0);
  });

  it('marque « modifié » ce qui n’avait pas été enregistré, et ignore le fichier d’une autre frise', async () => {
    const store = readyStore(), platform = createMemoryPlatform();
    platform.last = file(store);
    rename(store, 'Plus loin');
    await relinkFile(store, platform);
    expect(isEdited(store.getState())).toBe(true);

    const other = readyStore();
    await relinkFile(other, platform);
    expect(linkedFile(other.getState())).toBeNull();
  });

  it('demande avant de quitter un fichier modifié, et respecte chaque réponse', async () => {
    const store = readyStore(), platform = createMemoryPlatform();
    expect(await settleFile(store, platform)).toBe(true);
    await saveDocument(store, platform);
    expect(await settleFile(store, platform)).toBe(true);
    expect(platform.questions).toHaveLength(0);

    rename(store, 'Modifié');
    platform.answers.push('cancel', 'no', 'yes');
    expect(await settleFile(store, platform)).toBe(false);
    expect(await settleFile(store, platform)).toBe(true);
    expect(isEdited(store.getState())).toBe(true);
    expect(await settleFile(store, platform)).toBe(true);
    expect(isEdited(store.getState())).toBe(false);
  });
});
