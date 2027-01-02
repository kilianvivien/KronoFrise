import { readFile, writeFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createEvent, eventNamed, openEditor } from './helpers';

async function drag(page: Page, from: Locator, to: Locator): Promise<void> {
  const a = await from.boundingBox(), b = await to.boundingBox();
  if (!a || !b) throw new Error('not laid out');
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}
async function threeEvents(page: Page): Promise<Locator> {
  const canvas = await openEditor(page);
  await createEvent(page, canvas, 'Marignan', 0.2);
  await createEvent(page, canvas, 'Pavie', 0.5);
  await createEvent(page, canvas, 'États généraux', 0.8);
  return canvas;
}

test('⌘K lance une commande, ⌘F trouve et cadre un élément', async ({ page }) => {
  await threeEvents(page);
  await page.keyboard.press('ControlOrMeta+k');
  const field = page.getByRole('combobox', { name: 'Commandes et éléments' });
  await field.fill('structure');
  await field.press('Enter');
  await expect(page.getByRole('button', { name: 'Afficher ou masquer la structure' })).toHaveAttribute('aria-pressed', 'false');

  await page.keyboard.press('ControlOrMeta+f');
  await page.getByRole('combobox', { name: 'Commandes et éléments' }).fill('etats gen');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'États généraux' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Tout afficher|^Ajuster/ })).not.toHaveText('100 %');
});

test('un lien rouvre la frise ailleurs, en lecture seule, puis en copie', async ({ page, browser }) => {
  await threeEvents(page);
  await page.getByRole('button', { name: 'Partager par un lien…' }).click();
  const link = page.getByRole('textbox', { name: 'Lien de partage' });
  await expect(link).toHaveValue(/#frise=1\./);
  await expect(page.getByRole('img', { name: 'Code QR du lien' })).toBeVisible();
  const url = await link.inputValue();

  const reader = await (await browser.newContext({ locale: 'fr-FR' })).newPage();
  const requests: string[] = [];
  reader.on('request', (request) => requests.push(request.url()));
  await reader.addInitScript(() => window.localStorage.setItem('kronofrise:tutorial', 'done'));
  await reader.goto(url);
  await eventNamed(reader, 'Pavie').click();
  await expect(reader.getByRole('heading', { name: 'Pavie' })).toBeVisible();
  await reader.keyboard.press('Backspace');
  await expect(eventNamed(reader, 'Pavie')).toBeVisible();
  // Tant que l'adresse porte la frise, aucun script de mesure n'est chargé.
  expect(requests.filter((request) => /vercel|insights/.test(new URL(request).host + new URL(request).pathname) && !request.includes('node_modules'))).toEqual([]);

  await reader.getByRole('button', { name: 'Modifier une copie' }).click();
  await expect(reader).not.toHaveURL(/#frise/);
  await expect(reader.getByRole('status').filter({ hasText: 'Enregistré sur cet appareil' })).toBeVisible();
  await reader.reload();
  await expect(eventNamed(reader, 'Pavie')).toBeVisible();
});

test('la fiche et le quiz partagés ne montrent pas la frise complète', async ({ page, browser }) => {
  await threeEvents(page);
  await page.getByRole('button', { name: 'Partager par un lien…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Partager par un lien' });
  const link = dialog.getByRole('textbox', { name: 'Lien de partage' });
  await expect(dialog.getByRole('region', { name: 'Avant d’envoyer' })).toContainText('Un lien envoyé ne se reprend pas');
  const open = async (): Promise<Page> => {
    const reader = await (await browser.newContext({ locale: 'fr-FR' })).newPage();
    await reader.goto(await link.inputValue());
    return reader;
  };

  await dialog.getByRole('button', { name: 'La fiche élève' }).click();
  await expect(link).toHaveValue(/&fiche$/);
  const worksheet = await open();
  await expect(worksheet.getByText('Fiche élève', { exact: true })).toBeVisible();
  await expect(worksheet.getByRole('button', { name: 'Compléter une copie' })).toBeVisible();
  await expect(worksheet.getByRole('button', { name: 'Quiz' })).toHaveCount(0);
  expect(await worksheet.content()).not.toContain('Pavie');

  await dialog.getByRole('button', { name: 'Le quiz' }).click();
  await expect(link).toHaveValue(/&quiz-seul$/);
  const quiz = await open();
  await expect(quiz.getByRole('group', { name: 'Étiquettes à replacer' }).getByRole('button')).toHaveCount(3);
  await quiz.keyboard.press('Escape');
  await expect(quiz.getByRole('region', { name: /^Quiz/ })).toBeVisible();
  await expect(quiz.getByRole('button', { name: /Modifier une copie|Quitter/ })).toHaveCount(0);
});

test('un lien abîmé s’explique et laisse ouvrir l’application', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('kronofrise:tutorial', 'done'));
  await page.goto('/#frise=1.abc');
  await expect(page.getByRole('alert')).toContainText('incomplet ou abîmé');
  await page.getByRole('button', { name: 'Ouvrir KronoFrise' }).click();
  await expect(page.getByRole('region', { name: 'Frise chronologique' })).toBeVisible();
});

test('quiz : à la souris, au clavier, et compté juste', async ({ page }) => {
  await threeEvents(page);
  await page.getByRole('button', { name: 'Quiz', exact: true }).click();
  const quiz = page.getByRole('region', { name: 'Quiz : replacez les étiquettes' });
  const tray = quiz.getByRole('group', { name: 'Étiquettes à replacer' });
  const blanks = quiz.getByRole('button', { name: /à compléter/ });
  await expect(blanks).toHaveCount(3);

  await drag(page, tray.getByRole('button', { name: 'Pavie' }), blanks.first()); // faux : c'est Marignan
  await expect(quiz.getByRole('status')).toContainText('n’est pas à cet emplacement');
  await drag(page, tray.getByRole('button', { name: 'Marignan' }), blanks.first());
  await expect(quiz.getByRole('button', { name: /^Événement : Marignan,/ })).toBeVisible();
  await expect(tray.getByRole('button')).toHaveCount(2);

  await tray.getByRole('button', { name: 'États généraux' }).press('Enter');
  await blanks.last().press('Enter');
  await tray.getByRole('button', { name: 'Pavie' }).click();
  await blanks.click();
  await expect(quiz.getByRole('status')).toHaveText('Frise complète : 2 sur 3 du premier coup.');
  await page.keyboard.press('Escape');
  await expect(quiz).toHaveCount(0);
});

test('le quiz exporté se corrige tout seul, hors connexion', async ({ page, context }, info) => {
  await threeEvents(page);
  await page.keyboard.press('ControlOrMeta+e');
  await page.getByRole('button', { name: 'Page web interactive' }).click();
  await page.getByRole('checkbox', { name: 'Quiz autocorrigé' }).check();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const file = info.outputPath('quiz.html');
  await writeFile(file, await readFile(await (await download).path()));

  await context.setOffline(true);
  const student = await context.newPage();
  await student.goto(`file://${file}`);
  const blanks = student.getByRole('button', { name: /à compléter/ });
  const label = (name: string) => student.locator('#tray').getByRole('button', { name });
  await drag(student, label('Pavie'), blanks.first());
  await expect(student.locator('#message')).toContainText('n’est pas à cet emplacement');
  await drag(student, label('Marignan'), blanks.first());
  await expect(eventNamed(student, 'Marignan')).toBeVisible();
  await label('Pavie').click();
  await blanks.first().click();
  await label('États généraux').click();
  await blanks.press('Enter');
  await expect(student.locator('#message')).toHaveText('Frise complète : 2 sur 3 du premier coup.');
  await student.getByRole('button', { name: 'Recommencer' }).click();
  await expect(blanks).toHaveCount(3);
});

test('insère un personnage depuis Wikidata (réponses simulées)', async ({ page }) => {
  const date = (time: string) => [{ rank: 'normal', mainsnak: { snaktype: 'value', datavalue: { value: { time, precision: 11 } } } }];
  await page.route('https://www.wikidata.org/**', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: route.request().url().includes('wbsearchentities')
      ? { search: [{ id: 'Q1048', label: 'Jules César', description: 'général romain' }] }
      : { entities: { Q1048: { claims: { P569: date('-0100-07-12T00:00:00Z'), P570: date('-0044-03-15T00:00:00Z') } } } },
  }));
  await openEditor(page);
  await page.getByRole('button', { name: 'Insérer depuis Wikidata…' }).click();
  await page.getByRole('searchbox', { name: /Rechercher un personnage/ }).fill('Jules');
  await page.getByRole('button', { name: /Jules César/ }).click();
  await page.getByRole('button', { name: /^Insérer : Vie/ }).click();
  await expect(page.getByText('« Jules César » ajouté à la frise.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /^Période : Jules César, .*100 av\. J\.-C\..*44 av\. J\.-C\./ })).toBeVisible();
});

test('la relecture suit les corrections', async ({ page }) => {
  await threeEvents(page);
  await createEvent(page, page.getByRole('region', { name: 'Frise chronologique' }), 'Pavie', 0.65);
  await page.getByRole('button', { name: 'Relire la frise' }).click();
  const review = page.getByRole('region', { name: 'Relecture' });
  await expect(review.getByRole('status')).toHaveText('3 points à vérifier');
  await review.getByRole('button', { name: /^Pavie/ }).first().click();
  await page.getByRole('region', { name: 'Frise chronologique' }).press('Delete');
  await expect(review.getByRole('status')).toHaveText('1 point à vérifier');
  await review.getByRole('button', { name: 'Donner un titre' }).click();
  await page.getByRole('textbox', { name: 'Titre de la frise' }).fill('Renaissance');
  await page.keyboard.press('Enter');
  await expect(review.getByRole('status')).toHaveText('Rien à signaler');
});

test('réunit les frises de deux groupes, puis annule d’un coup', async ({ page }) => {
  await openEditor(page);
  const file = (name: string, text: string) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  const files = [
    file('groupe-1.csv', 'date;nom\n1515;Marignan\n1525;Pavie'),
    file('groupe-2.csv', 'date;nom\n1530;Pavie\n1804;Sacre'),
    file('photo.krono', '{"pas":"une frise"}'),
  ];
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('combobox').fill('reunir');
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Réunir des frises' });
  const chooser = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: /Choisir des fichiers/ }).click();
  await (await chooser).setFiles(files);
  await expect(dialog.getByRole('alert')).toContainText('photo.krono');
  await dialog.getByRole('textbox', { name: 'Nom du groupe 2' }).fill('Les arts');
  await dialog.getByRole('button', { name: 'Réunir 2 frises' }).click();
  await expect(eventNamed(page, 'Marignan')).toBeVisible();
  await expect(eventNamed(page, 'Sacre')).toBeVisible();
  // Les deux groupes ne datent pas Pavie de la même année : la relecture s'ouvre là-dessus.
  await expect(page.getByRole('region', { name: 'Même libellé, autres dates' })).toContainText('Les arts');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(eventNamed(page, 'Marignan')).toHaveCount(0);
});

test('exporte un tableau, un texte et des cartes', async ({ page }) => {
  await threeEvents(page);
  const save = async (): Promise<Buffer> => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exporter', exact: true }).last().click();
    return readFile(await (await download).path());
  };
  const dialog = page.getByRole('dialog', { name: 'Exporter la frise' });
  await page.keyboard.press('ControlOrMeta+e');
  await dialog.getByRole('button', { name: 'Tableau' }).click();
  expect((await save()).toString('utf8')).toContain('Date;Fin;Libellé');
  await page.keyboard.press('ControlOrMeta+e');
  await dialog.getByRole('button', { name: 'Texte', exact: true }).click();
  expect((await save()).toString('utf8')).toContain(': Marignan');
  await page.keyboard.press('ControlOrMeta+e');
  await dialog.getByRole('button', { name: 'Cartes à réviser' }).click();
  await expect(dialog.getByRole('status')).toHaveText('2 pages');
  expect((await save()).subarray(0, 5).toString('latin1')).toBe('%PDF-');
});

test('la première visite ouvre l’accueil, qui mène à la prise en main', async ({ page }) => {
  await page.goto('/');
  const dialog = page.getByRole('dialog', { name: 'Découvrir KronoFrise' });
  await expect(dialog.getByRole('heading', { name: 'Bienvenue dans KronoFrise' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Suivant' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('heading', { name: 'Cliquez, nommez, déplacez' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.getByRole('heading', { name: 'Bienvenue dans KronoFrise' })).toBeVisible();
  for (let i = 0; i < 7; i++) await dialog.getByRole('button', { name: 'Suivant' }).click();
  await expect(dialog.getByRole('button', { name: /^Essayer pas à pas/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.modalGhost')).toHaveCount(0);
  expect(await page.evaluate(() => window.localStorage.getItem('kronofrise:tutorial'))).not.toBe('done');
});

test('fermer l’accueil suffit : il ne revient que sur demande', async ({ page }) => {
  await page.goto('/');
  const dialog = page.getByRole('dialog', { name: 'Découvrir KronoFrise' });
  await expect(dialog).toBeVisible();
  await page.mouse.click(4, 300);
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Frise chronologique' })).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Guides et raccourcis' }).click();
  await page.getByRole('button', { name: 'Découvrir KronoFrise' }).click();
  await expect(dialog).toBeVisible();
});

test('des zooms rapides s’additionnent, puis tout afficher revient à 100 %', async ({ page }) => {
  await openEditor(page);
  const zoom = page.getByRole('button', { name: /^Tout afficher|^Ajuster/ });
  const plus = page.getByRole('button', { name: 'Zoomer', exact: true });
  await plus.click();
  await expect(zoom).not.toHaveText('100 %');
  await page.waitForTimeout(400);
  const once = parseFloat((await zoom.innerText()).replace(/\s/g, '')) / 100;
  await zoom.click();
  await expect(zoom).toHaveText('100 %');
  await plus.evaluate((button: HTMLElement) => { button.click(); button.click(); });
  await expect.poll(async () => parseFloat((await zoom.innerText()).replace(/\s/g, '')) / 100).toBeCloseTo(once * once, 1);
});
