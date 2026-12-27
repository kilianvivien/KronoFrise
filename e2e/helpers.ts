import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Prépare une page neuve : tutoriel déjà vu, et — par défaut — sans l'API
 * File System Access, pour emprunter le chemin de repli (téléchargement,
 * `<input type=file>`) que Safari et Firefox prennent toujours.
 */
export async function openEditor(page: Page, { fileSystemAccess = false } = {}): Promise<Locator> {
  await page.addInitScript((keepPickers) => {
    window.localStorage.setItem('kronofrise:tutorial', 'done');
    if (!keepPickers) {
      for (const name of ['showOpenFilePicker', 'showSaveFilePicker']) {
        Object.defineProperty(window, name, { value: undefined, configurable: true });
      }
    }
  }, fileSystemAccess);
  // Un écouteur dès le départ : Playwright n'intercepte le sélecteur de fichier
  // qu'à partir du premier, et l'arme sans attendre.
  page.on('filechooser', () => {});
  await page.goto('/');
  const canvas = page.getByRole('region', { name: 'Frise chronologique' });
  await expect(canvas).toBeVisible();
  return canvas;
}

/** Arme l'outil au clavier, clique sur la frise et nomme l'événement créé. */
export async function createEvent(page: Page, canvas: Locator, label: string, at = 0.5): Promise<Locator> {
  await page.keyboard.press('e');
  const box = await canvas.boundingBox();
  if (box === null) throw new Error('canvas not laid out');
  await page.mouse.click(box.x + box.width * at, box.y + box.height * 0.3);
  const input = page.getByRole('textbox', { name: 'Libellé' });
  await input.fill(label);
  await input.press('Enter');
  const event = eventNamed(page, label).last();
  await expect(event).toBeVisible();
  return event;
}

export function eventNamed(page: Page, label: string): Locator {
  return page.getByRole('button', { name: new RegExp(`^Événement : ${label},`) });
}

/** La date lue dans le nom accessible de l'événement. */
export async function dateOf(event: Locator): Promise<string> {
  const name = await event.getAttribute('aria-label');
  return name?.split(', ').slice(1).join(', ') ?? '';
}
