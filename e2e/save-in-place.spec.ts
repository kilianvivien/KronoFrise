import { expect, test } from '@playwright/test';
import { createEvent, openEditor } from './helpers';

/**
 * Sortie de la phase 1 (PLAN-v2.md) : avec File System Access, ⌘S réécrit le
 * fichier choisi la première fois, sans rouvrir le sélecteur. Le sélecteur
 * système ne s'automatise pas : on le remplace par un faux qui consigne tout.
 */
test('⌘S réécrit le même fichier, ⇧⌘S en demande un nouveau', async ({ page }) => {
  await page.addInitScript(() => {
    const log = { pickers: 0, writes: [] as { name: string; text: string }[] };
    Object.assign(window, { __files: log });
    const handle = (name: string) => ({
      name,
      createWritable: () => {
        let text = '';
        return Promise.resolve({
          write: (data: string) => { text += data; return Promise.resolve(); },
          close: () => { log.writes.push({ name, text }); return Promise.resolve(); },
        });
      },
    });
    Object.defineProperty(window, 'showSaveFilePicker', {
      configurable: true,
      value: () => { log.pickers++; return Promise.resolve(handle(log.pickers === 1 ? 'cours.krono' : 'copie.krono')); },
    });
  });
  const canvas = await openEditor(page, { fileSystemAccess: true });
  const files = () => page.evaluate(() => (window as unknown as { __files: { pickers: number; writes: { name: string; text: string }[] } }).__files);

  await createEvent(page, canvas, 'Valmy');
  // Pas encore de fichier : rien à marquer comme modifié.
  await expect(page).toHaveTitle(/^[^•].* — KronoFrise$/);
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.getByText('Enregistré dans « cours.krono »')).toBeVisible();
  await expect(page).not.toHaveTitle(/^•/);

  await createEvent(page, canvas, 'Jemmapes', 0.7);
  await expect(page).toHaveTitle(/^• /);
  await page.keyboard.press('ControlOrMeta+s');
  await expect.poll(async () => (await files()).writes.length).toBe(2);
  expect((await files()).pickers).toBe(1);
  const last = (await files()).writes.at(-1)!;
  expect(last.name).toBe('cours.krono');
  expect((JSON.parse(last.text) as { items: { label: string }[] }).items.map((item) => item.label)).toEqual(expect.arrayContaining(['Valmy', 'Jemmapes']));
  await expect(page).not.toHaveTitle(/^•/);

  await page.keyboard.press('ControlOrMeta+Shift+s');
  await expect.poll(async () => (await files()).pickers).toBe(2);
  await expect(page.getByText('Enregistré dans « copie.krono »')).toBeVisible();
});
