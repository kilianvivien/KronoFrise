import { expect, test, type Page } from '@playwright/test';
import { openEditor } from './helpers';

/** Styles personnels et images : DESIGN.md §25 et §26. */
async function openRevolution(page: Page): Promise<void> {
  await openEditor(page);
  await expect(page.getByRole('button', { name: 'Ouvrir…', exact: true })).toBeEnabled();
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('ControlOrMeta+o');
  await (await chooser).setFiles('src/core/fixtures/revolution.krono');
  await expect(page.getByRole('button', { name: 'La Révolution française', exact: true })).toBeVisible();
}
/** les volets de l'inspecteur */
const tab = (page: Page, name: string) => page.getByRole('group', { name: /^Réglages de/ }).getByRole('button', { name, exact: true }).click();
const sheet = (page: Page) => page.locator('[data-tour=canvas] > :first-child svg').first();
const paper = (page: Page) => sheet(page).evaluate((svg) => getComputedStyle(svg).backgroundColor);
/** Une image dessinée sur place : aucune à livrer avec les tests. */
async function picture(page: Page, type = 'image/png'): Promise<Buffer> {
  const url = await page.evaluate((mime) => {
    const canvas = document.createElement('canvas'); canvas.width = 300; canvas.height = 200;
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'teal'; context.fillRect(0, 0, 300, 200); context.fillStyle = 'gold'; context.beginPath(); context.arc(150, 100, 70, 0, 7); context.fill();
    return canvas.toDataURL(mime);
  }, type);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}
async function drop(page: Page, name: string, at: { x: number; y: number }): Promise<void> {
  const data = (await picture(page)).toString('base64');
  await page.evaluate(({ data, name, at }) => {
    const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0)), transfer = new DataTransfer();
    transfer.items.add(new File([bytes], name, { type: 'image/png' }));
    document.elementFromPoint(at.x, at.y)!.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer, clientX: at.x, clientY: at.y }));
  }, { data, name, at });
}

test('un style prêt à l’emploi se pose, se retouche, se garde et s’annule', async ({ page }) => {
  await openRevolution(page);
  const before = await paper(page);
  await tab(page, 'Style');
  await page.getByRole('button', { name: 'Néon', exact: true }).first().click();
  await expect.poll(() => paper(page)).toBe('rgb(14, 11, 34)');
  await page.getByText('Personnaliser', { exact: true }).click();
  await page.getByRole('group', { name: 'Fond' }).getByRole('button', { name: 'Vagues' }).click();
  await expect(page.getByRole('group', { name: 'Fond' }).getByRole('button', { name: 'Vagues' })).toHaveAttribute('aria-pressed', 'true');
  const hex = page.getByRole('textbox', { name: 'Papier, code hexadécimal' });
  await hex.fill('#fff4d6'); await hex.press('Enter');
  await expect.poll(() => paper(page)).toBe('rgb(255, 244, 214)');
  // L'encre claire du néon ne se lit plus sur ce papier : l'application le dit, et répare.
  await page.getByRole('button', { name: 'Choisir une encre lisible' }).click();
  await expect(page.getByText('Cette encre se lit mal sur ce papier.')).toHaveCount(0);

  await page.getByText('Mes styles', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Nom du style' }).fill('Ma classe');
  await page.getByRole('button', { name: 'Garder ce style' }).click();
  await page.getByRole('button', { name: 'Revenir au thème', exact: true }).click();
  await expect.poll(() => paper(page)).toBe(before);
  await page.getByRole('button', { name: 'Ma classe', exact: true }).click();
  await expect.poll(() => paper(page)).toBe('rgb(255, 244, 214)');
  for (let i = 0; i < 6; i++) await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => paper(page)).toBe(before);
});

test('un élément prend une couleur hors palette, reprise ensuite d’un clic', async ({ page }) => {
  await openRevolution(page);
  await page.getByRole('button', { name: /Waterloo, 18 juin/ }).getByText('Waterloo').click();
  await tab(page, 'Style');
  const hex = page.getByRole('textbox', { name: 'Autre couleur, code hexadécimal' });
  await hex.fill('ff00aa'); await hex.press('Enter');
  await expect(page.getByRole('button', { name: 'Couleur #FF00AA' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /Campagne de Russie, juin/ }).getByText('Campagne de Russie').click();
  await page.getByRole('button', { name: 'Couleur #FF00AA' }).click();
  await expect(hex).toHaveValue('#FF00AA');
});

test('une image déposée dans le vide crée un événement ; elle s’agrandit et change de forme', async ({ page }) => {
  await openRevolution(page);
  const box = (await page.getByRole('region', { name: 'Frise chronologique' }).boundingBox())!;
  await drop(page, 'serment_des-horaces.png', { x: box.x + box.width * 0.1, y: box.y + 120 });
  const item = page.locator('[data-tour=canvas]').getByRole('button', { name: /Serment des horaces, 177/ });
  await expect(item).toBeVisible();
  const image = item.locator('image');
  await expect(image).toHaveAttribute('width', '72');
  await page.getByRole('group', { name: 'Taille' }).getByRole('button', { name: 'Grande' }).click();
  await expect(image).toHaveAttribute('height', '120');
  await page.getByRole('group', { name: 'Place' }).getByRole('button', { name: 'Au-dessus' }).click();
  await page.getByRole('group', { name: 'Forme' }).getByRole('button', { name: 'Ronde' }).click();
  await expect(image).toHaveAttribute('clip-path', 'inset(0 round 60px)');
  await page.getByLabel('Garder').selectOption('top');
  await expect(image).toHaveAttribute('preserveAspectRatio', 'xMidYMin slice');
  await page.keyboard.press('Escape');
});

test('une période porte une image, et une photo passe derrière la frise', async ({ page }) => {
  await openRevolution(page);
  const empire = page.locator('[data-tour=canvas]').getByRole('button', { name: /Consulat et Empire, / });
  const box = (await empire.boundingBox())!;
  await drop(page, 'aigle.png', { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await expect(empire.locator('image')).toHaveAttribute('width', '40');
  await page.keyboard.press('Escape');
  await page.getByRole('region', { name: 'Frise chronologique' }).click({ position: { x: 30, y: 60 } });
  await tab(page, 'Style');
  const chooser = page.waitForEvent('filechooser');
  await page.locator('section', { has: page.getByRole('heading', { name: 'Image de fond' }) }).getByRole('button', { name: 'Ajouter une image…' }).click();
  await (await chooser).setFiles({ name: 'carte.jpg', mimeType: 'image/jpeg', buffer: await picture(page, 'image/jpeg') });
  await expect(sheet(page).locator('g[aria-hidden] > image')).toHaveAttribute('opacity', '0.16');
  await page.getByRole('group', { name: 'Présence' }).getByRole('button', { name: 'Moyenne' }).click();
  await expect(sheet(page).locator('g[aria-hidden] > image')).not.toHaveAttribute('opacity', '0.16');
});
