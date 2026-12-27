import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { openEditor } from './helpers';

const FIXTURE = 'src/core/fixtures/revolution.krono';
async function openRevolution(page: Page): Promise<void> {
  await openEditor(page);
  // Le raccourci n'est entendu qu'une fois la frise locale chargée.
  await expect(page.getByRole('button', { name: 'Ouvrir…', exact: true })).toBeEnabled();
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('ControlOrMeta+o');
  await (await chooser).setFiles(FIXTURE);
  await expect(page.getByRole('button', { name: 'La Révolution française', exact: true })).toBeVisible();
}
const figure = (page: Page, name: string) => page.getByRole('group', { name: 'Représentation' }).getByRole('button', { name, exact: true });

test('la même frise change de représentation, s’édite et s’annule', async ({ page }) => {
  await openRevolution(page);
  const items = page.locator('[data-tour=canvas] [data-item-id]');
  const count = await items.count();
  for (const name of ['Axe central', 'Colonne', 'Serpentin', 'Cadran', 'Spirale', 'Vignettes']) {
    await figure(page, name).click();
    await expect(figure(page, name)).toHaveAttribute('aria-pressed', 'true');
    await expect(items).toHaveCount(count);
  }
  await figure(page, 'Serpentin').click();
  await expect(figure(page, 'Serpentin')).toHaveAttribute('aria-pressed', 'true');
  const waterloo = page.getByRole('button', { name: /Waterloo, 18 juin 1815/ }).last();
  const box = (await waterloo.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('[data-tour=canvas]').getByRole('button', { name: /Waterloo, 18 juin 1815/ })).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.locator('[data-tour=canvas]').getByRole('button', { name: /Waterloo, 18 juin 1815/ })).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(figure(page, 'Vignettes')).toHaveAttribute('aria-pressed', 'true');
});

test('un film se prévisualise, se crée et s’enregistre', async ({ page }) => {
  test.setTimeout(90_000);
  await openRevolution(page);
  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('créer un film');
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Créer un film' });
  await expect(dialog.getByRole('img', { name: 'Aperçu du film' })).toBeVisible();
  await expect(dialog.getByRole('slider')).toBeEnabled();
  await dialog.getByRole('button', { name: /^Dévoilement/ }).click();
  await dialog.getByRole('button', { name: 'Rapide' }).click();
  await dialog.getByRole('button', { name: 'Vidéo WebM' }).click();
  await dialog.getByRole('button', { name: '720 pixels' }).click();
  await dialog.getByRole('button', { name: 'Créer le film' }).click();
  await expect(dialog.getByText(/^Votre film est prêt/)).toBeVisible({ timeout: 75_000 });
  // Le navigateur relit lui-même le fichier que nous avons écrit.
  await expect.poll(() => dialog.locator('video').evaluate((video: HTMLVideoElement) => [video.videoWidth, video.videoHeight, video.duration > 20, video.error])).toEqual([1280, 720, true, null]);
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Enregistrer le film' }).click();
  const file = await download;
  expect([...(await readFile(await file.path())).subarray(0, 4)]).toEqual([0x1a, 0x45, 0xdf, 0xa3]);
  await expect(dialog).toHaveCount(0);
});

test('interrompre un film rend la main', async ({ page }) => {
  await openRevolution(page);
  await page.keyboard.press('ControlOrMeta+e');
  await page.getByRole('button', { name: /^Créer un film/ }).last().click();
  const dialog = page.getByRole('dialog', { name: 'Créer un film' });
  await dialog.getByRole('button', { name: 'Créer le film' }).click();
  await dialog.getByRole('button', { name: 'Interrompre' }).click();
  await expect(dialog.getByRole('button', { name: 'Créer le film' })).toBeEnabled();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});

test('les guides se cherchent, et montrent le vrai réglage', async ({ page }) => {
  await openEditor(page);
  await page.keyboard.press('?');
  const dialog = page.getByRole('dialog', { name: 'Guides' });
  await expect(dialog.getByRole('searchbox')).toBeFocused();
  await page.keyboard.type('spirale');
  await expect(dialog.getByRole('heading', { name: 'Choisir une représentation' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Montrer le réglage' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-guide=figure]')).toBeInViewport();
  await expect(figure(page, 'Frise à bandes')).toBeFocused();
  await page.locator('body').click({ position: { x: 700, y: 12 } });
  await page.keyboard.press('F1');
  await dialog.getByRole('button', { name: 'Raccourcis clavier' }).click();
  await expect(dialog.getByText('Rétablir')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('un conseil attend le calme, agit, et ne revient pas', async ({ page }) => {
  await page.clock.install();
  await openRevolution(page);
  const advice = page.getByRole('note', { name: 'Conseil' });
  await page.clock.runFor(10_000);
  await expect(advice).toHaveCount(0);
  await page.clock.runFor(20_000);
  await expect(advice).toContainText('La frise se remplit');
  await advice.getByRole('button', { name: 'Fermer ce conseil' }).click();
  await expect(advice).toHaveCount(0);
  await page.clock.runFor(60_000);
  await expect(advice).toHaveCount(0);
  await page.clock.runFor(180_000);
  await expect(advice).toContainText('Et si elle changeait de forme');
  await advice.getByRole('button', { name: 'Ne plus me conseiller' }).click();
  await page.clock.runFor(400_000);
  await expect(advice).toHaveCount(0);
});
