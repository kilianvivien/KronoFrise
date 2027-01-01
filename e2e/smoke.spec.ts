import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createEvent, dateOf, eventNamed, openEditor } from './helpers';

test('crée un événement sur la frise, au clavier et à la souris', async ({ page }) => {
  const canvas = await openEditor(page);
  await createEvent(page, canvas, 'Prise de la Bastille');
  await expect(page.getByRole('status').filter({ hasText: 'Prise de la Bastille' })).toBeVisible();
});

test('déplace un événement, puis annule et rétablit le déplacement', async ({ page }) => {
  const canvas = await openEditor(page);
  const event = await createEvent(page, canvas, 'Sacre');
  const before = await dateOf(event);
  const box = await event.boundingBox();
  if (box === null) throw new Error('event not laid out');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 200, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => dateOf(event)).not.toBe(before);
  const after = await dateOf(event);

  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => dateOf(event)).toBe(before);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(() => dateOf(event)).toBe(after);
});

test('enregistre un .krono par téléchargement et le rouvre par le sélecteur de fichier', async ({ page }) => {
  const canvas = await openEditor(page);
  await createEvent(page, canvas, 'Waterloo');

  const download = page.waitForEvent('download');
  await page.keyboard.press('ControlOrMeta+s');
  const file = await (await download).path();
  const saved = JSON.parse(await readFile(file, 'utf8')) as { schema: string; items: { label: string }[] };
  expect(saved.schema).toBe('krono/1');
  expect(saved.items.map((item) => item.label)).toContain('Waterloo');

  // On efface l'événement, puis le fichier le ramène.
  await eventNamed(page, 'Waterloo').click();
  await page.keyboard.press('Backspace');
  await expect(eventNamed(page, 'Waterloo')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Enregistré sur cet appareil' })).toBeVisible();

  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('ControlOrMeta+o');
  await (await chooser).setFiles(file);
  await expect(eventNamed(page, 'Waterloo')).toBeVisible();
});

test('exporte un PDF', async ({ page }) => {
  const canvas = await openEditor(page);
  await createEvent(page, canvas, 'Édit de Nantes');
  await page.keyboard.press('ControlOrMeta+e');
  const dialog = page.getByRole('dialog', { name: 'Exporter la frise' });
  await dialog.getByRole('button', { name: 'PDF' }).click();
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Exporter', exact: true }).click();
  const pdf = await readFile(await (await download).path());
  expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  expect(pdf.length).toBeGreaterThan(1000);
});

test('présente la frise pas à pas, puis revient à l’édition', async ({ page }) => {
  const canvas = await openEditor(page);
  await createEvent(page, canvas, 'Marignan', 0.3);
  await createEvent(page, canvas, 'Pavie', 0.7);
  await page.getByRole('button', { name: 'Présentation' }).click();
  const controls = page.getByRole('navigation', { name: 'Commandes de la présentation' });
  await expect(controls.getByRole('status')).toHaveText('Vue d’ensemble');
  await page.keyboard.press('ArrowRight');
  await expect(controls.getByRole('status')).toHaveText('1 / 2');
  await page.keyboard.press('ArrowRight');
  await expect(controls.getByRole('status')).toHaveText('2 / 2');
  await page.keyboard.press('Escape');
  await expect(controls).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Édition' })).toHaveAttribute('aria-pressed', 'true');
});

test('la barre d’outils et son menu étroit annoncent les commandes du registre', async ({ page }) => {
  await openEditor(page);
  await expect(page.getByRole('button', { name: 'Annuler', exact: true })).toHaveAttribute('data-tip', /^Annuler · (⌘|Ctrl\+)Z$/);
  await expect(page.getByRole('button', { name: 'Afficher ou masquer la structure' })).toHaveAttribute('data-tip', /· (⌘|Ctrl\+)1$/);

  await page.setViewportSize({ width: 600, height: 900 });
  await page.getByRole('button', { name: 'Autres commandes' }).click();
  const menu = page.getByRole('dialog', { name: 'Autres commandes' });
  for (const name of ['Mes frises', 'Ouvrir…', 'Enregistrer', 'Enregistrer sous…', 'Exporter…']) {
    await expect(menu.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await expect(menu.getByRole('button', { name: 'Édition', exact: true })).toHaveAttribute('aria-pressed', 'true');
});
