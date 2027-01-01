import { expect, test, type Page } from '@playwright/test';
import { openEditor } from './helpers';

test.beforeEach(async ({ page }) => {
  await openEditor(page);
  await expect(page.getByRole('button', { name: 'Ouvrir…', exact: true })).toBeEnabled();
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('ControlOrMeta+o');
  await (await chooser).setFiles('src/core/fixtures/revolution.krono');
  await expect(sheet(page).getByText('Waterloo')).toBeVisible();
});
const sheet = (page: Page) => page.locator('[data-tour=canvas]');
const item = (page: Page, name: string) => page.getByRole('menuitem', { name }).or(page.getByRole('menuitemcheckbox', { name }));

test('clic droit sur un élément : couleur, sous-menu, renommage', async ({ page }) => {
  await sheet(page).getByText('Waterloo').click({ button: 'right' });
  const menu = page.getByRole('menu', { name: 'Menu contextuel' });
  await menu.getByRole('menuitemradio', { name: 'Forêt' }).click();
  await expect(menu).toBeHidden();
  await sheet(page).getByText('Waterloo').click({ button: 'right' });
  await expect(page.getByRole('menuitemradio', { name: 'Forêt' })).toHaveAttribute('aria-checked', 'true');
  await item(page, 'Remplissage').hover();
  await item(page, 'Hachures').click();
  await expect(menu).toBeHidden();
  await sheet(page).getByText('Waterloo').click({ button: 'right' });
  await item(page, 'Renommer').click();
  await page.keyboard.type('Bataille de Waterloo'); await page.keyboard.press('Enter');
  await expect(sheet(page).getByText('Bataille de Waterloo')).toBeVisible();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ControlOrMeta+z');
  await expect(page.getByRole('button', { name: 'Annuler', exact: false }).first()).toBeDisabled();
});

test('clic droit sur le vide : un événement à cette date, annulé par Échap', async ({ page }) => {
  await sheet(page).getByRole('region').click({ button: 'right', position: { x: 300, y: 120 } });
  await item(page, 'Événement ici').click();
  await expect(page.getByRole('textbox', { name: 'Libellé' })).toBeFocused();
  await page.keyboard.press('Escape');
  await sheet(page).getByRole('region').click({ button: 'right', position: { x: 300, y: 120 } });
  await item(page, 'Événement ici').click();
  await page.keyboard.type('Posé au clic droit'); await page.keyboard.press('Enter');
  await expect(sheet(page).getByText('Posé au clic droit')).toBeVisible();
});

test('au clavier : touche Menu, flèches, sous-menu, retour', async ({ page }) => {
  await sheet(page).getByText('Waterloo').click();
  await page.locator('[data-tour=canvas] [data-item-id][tabindex]').last().focus();
  await page.keyboard.press('Shift+F10');
  const menu = page.getByRole('menu', { name: 'Menu contextuel' });
  await expect(menu).toBeVisible();
  await page.keyboard.press('r'); // Renommer, ou Remplissage
  await page.keyboard.press('r');
  await expect(item(page, 'Remplissage')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('menu', { name: 'Remplissage' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('menu', { name: 'Remplissage' })).toBeHidden();
  await expect(item(page, 'Remplissage')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('bandes et axe ont le leur', async ({ page }) => {
  await page.getByRole('button', { name: 'Politique', exact: false }).first().click({ button: 'right' });
  await item(page, 'Nouvelle bande en dessous').click();
  await expect(page.locator('.laneHeading')).toHaveCount(2);
  const box = (await sheet(page).getByRole('region').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height - 50, { button: 'right' });
  await item(page, 'Couper l’axe').click();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height - 50, { button: 'right' });
  await item(page, 'Réglages de l’axe').click();
  await expect(page.getByRole('heading', { name: /Segment 2/ })).toBeVisible();
});

test('un clic droit dans une sélection multiple la garde', async ({ page }) => {
  await sheet(page).getByRole('region').focus();
  await page.keyboard.press('ControlOrMeta+a');
  await sheet(page).getByText('Waterloo').click({ button: 'right' });
  await expect(page.getByRole('menu').getByText('19 éléments')).toBeVisible();
  await page.getByRole('menuitemradio', { name: 'Forêt' }).click();
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Annuler', exact: true })).toBeDisabled();
});
