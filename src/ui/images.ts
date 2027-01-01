import { addItems } from '../core/commands';
import { axisCovering } from '../core/axis';
import { newId } from '../core/ids';
import type { Item, ItemImage, KDate } from '../core/types';
import { editorStore } from '../store/editor';
import { commit, reportError } from './fields';
import { showTab } from './inspectorTabs';
import { EDITOR, M2 } from './strings';

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml'];
/** Grand côté gardé : net à trois fois la plus grande vignette, ou sur une feuille entière. */
const ITEM_SIDE = 512, BACKGROUND_SIDE = 1600;

/** Decode locally, strip metadata, and keep the .krono self-contained. */
export async function importImage(file: File, side = ITEM_SIDE): Promise<ItemImage> {
  if (file.size > 20 * 1024 * 1024) throw new Error(M2.imageTooLarge);
  if (!IMAGE_TYPES.includes(file.type)) throw new Error(M2.invalidImage);
  const { source, width, height, release } = await decode(file);
  try {
    // Un dessin vectoriel s'agrandit sans perte ; une photo, jamais.
    const ratio = file.type === 'image/svg+xml' ? side / Math.max(width, height) : Math.min(1, side / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * ratio)); canvas.height = Math.max(1, Math.round(height * ratio));
    const context = canvas.getContext('2d');
    if (!context) throw new Error(M2.invalidImage);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    // Un blason, un logo, une carte détourée gardent leur transparence.
    if (file.type !== 'image/jpeg' && hasAlpha(context, canvas.width, canvas.height)) return { src: canvas.toDataURL('image/png') };
    return { src: canvas.toDataURL('image/jpeg', .85) };
  } finally { release(); }
}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; release: () => void }> {
  try {
    if (file.type !== 'image/svg+xml') {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    }
    // Chargé comme une image, un SVG n'exécute rien et n'appelle aucun autre fichier.
    const url = URL.createObjectURL(file), image = new Image();
    image.src = url;
    try { await image.decode(); } catch (error) { URL.revokeObjectURL(url); throw error; }
    return { source: image, width: image.naturalWidth || 512, height: image.naturalHeight || 512, release: () => URL.revokeObjectURL(url) };
  } catch { throw new Error(M2.invalidImage); }
}

function hasAlpha(context: CanvasRenderingContext2D, width: number, height: number): boolean {
  const { data } = context.getImageData(0, 0, width, height);
  for (let i = 3; i < data.length; i += 4) if (data[i]! < 250) return true;
  return false;
}

export const importBackground = (file: File): Promise<ItemImage> => importImage(file, BACKGROUND_SIDE);

/** Les images d'un dépôt ou d'un collage, dans leur ordre. */
export function imageFiles(data: DataTransfer | null): File[] {
  return [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'));
}

/** Fait choisir des images ; une liste vide si l'on renonce. */
export function chooseImages(multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = IMAGE_TYPES.join(','); input.multiple = multiple;
    input.addEventListener('change', () => resolve([...(input.files ?? [])])); input.addEventListener('cancel', () => resolve([]));
    input.click();
  });
}

/** L'image d'un élément change ; sa taille, sa forme et son cadrage restent. */
export function setItemImage(itemId: string, file: File): Promise<void> {
  const documentId = editorStore.getState().document.id;
  return importImage(file).then(({ src }) => {
    const { document } = editorStore.getState(), item = document.items.find((entry) => entry.id === itemId);
    // Le décodage prend un instant : la frise a pu changer entre-temps.
    if (document.id === documentId && item) { commit({ name: 'updateItems', label: 'setImage', patches: [{ itemId, patch: { image: { ...item.image, src } } }] }); showTab('image'); }
  }).catch(reportError);
}

/** « serment_des-horaces.jpg » se lit « Serment des horaces ». */
function labelOf(name: string): string {
  const words = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  // Une capture collée s'appelle « image.png » : ce n'est pas un titre.
  return words === '' || /^(image|img|photo|capture)?\s*\d*$/i.test(words) ? EDITOR.event : `${words[0]!.toLocaleUpperCase('fr')}${words.slice(1)}`;
}

/** Des images posées sur le vide : autant d'événements illustrés, à la date visée, nommés d'après leur fichier. */
export async function createFromImages(files: readonly File[], date: KDate, laneId: string): Promise<void> {
  const documentId = editorStore.getState().document.id;
  const results = await Promise.allSettled(files.map(async (file) => ({ file, image: await importImage(file) })));
  const { document, select, ready } = editorStore.getState();
  if (!ready || document.id !== documentId) return;
  const color = document.items.at(-1)?.color ?? 'brique', lane = document.lanes.some((entry) => entry.id === laneId) ? laneId : document.lanes[0]!.id;
  const items = results.flatMap((result): Item[] => result.status === 'rejected' ? [] : [{
    id: newId(), kind: 'event', date, color, laneId: lane, image: { ...result.value.image, size: 'medium' },
    label: labelOf(result.value.file.name),
  }]);
  const failed = results.find((result) => result.status === 'rejected');
  if (items.length > 0) {
    const axis = axisCovering(document.axis, items), add = addItems(document, items);
    try { commit(axis === null ? add : { name: 'batch', label: 'pasteItems', commands: [add, { name: 'setAxis', axis }] }); select(items.map((item) => item.id)); showTab('image'); } catch (error) { reportError(error); }
  }
  if (failed) reportError(failed.reason);
}
