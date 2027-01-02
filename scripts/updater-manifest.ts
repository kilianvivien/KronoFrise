/**
 * Écrit `latest.json`, le fichier que l'application interroge pour savoir s'il
 * existe une version plus récente (docs/updates.md). Lancé par release.yml :
 *
 *   node scripts/updater-manifest.ts <dossier> <version> <propriétaire/dépôt>
 *
 * Chaque installeur y figure avec sa signature. Il en manque une ? On s'arrête :
 * une publication incomplète laisserait un système sans mise à jour, en silence.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Le nom des cibles vient du greffon : il cherche `système-processeur-format`,
 * puis `système-processeur`. On ne donne que la forme complète sous Linux, pour
 * qu'un paquet .deb ne reçoive jamais une AppImage.
 */
const TARGETS: readonly { suffix: string; targets: readonly string[] }[] = [
  { suffix: '.app.tar.gz', targets: ['darwin-aarch64', 'darwin-x86_64'] },
  { suffix: '-setup.exe', targets: ['windows-x86_64'] },
  { suffix: '.AppImage', targets: ['linux-x86_64-appimage'] },
  { suffix: '.deb', targets: ['linux-x86_64-deb'] },
  { suffix: '.rpm', targets: ['linux-x86_64-rpm'] },
];

export interface Manifest { version: string; pub_date: string; platforms: Record<string, { url: string; signature: string }> }

export function manifest(files: readonly string[], signatureOf: (file: string) => string, version: string, repository: string, now = new Date()): Manifest {
  const platforms: Manifest['platforms'] = {};
  for (const { suffix, targets } of TARGETS) {
    const found = files.filter((file) => file.endsWith(suffix));
    if (found.length !== 1) throw new Error(`Un seul fichier « ${suffix} » attendu, ${found.length} trouvé(s).`);
    const [file] = found as [string];
    if (!files.includes(`${file}.sig`)) throw new Error(`Signature absente : ${file}.sig`);
    const entry = { url: `https://github.com/${repository}/releases/download/v${version}/${encodeURIComponent(file)}`, signature: signatureOf(`${file}.sig`).trim() };
    for (const target of targets) platforms[target] = entry;
  }
  return { version, pub_date: now.toISOString(), platforms };
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [folder, version, repository] = process.argv.slice(2);
  if (folder === undefined || version === undefined || repository === undefined) throw new Error('Usage : updater-manifest.ts <dossier> <version> <propriétaire/dépôt>');
  const result = manifest(readdirSync(folder), (file) => readFileSync(join(folder, file), 'utf8'), version, repository);
  writeFileSync(join(folder, 'latest.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(`latest.json : ${Object.keys(result.platforms).join(', ')}`);
}
