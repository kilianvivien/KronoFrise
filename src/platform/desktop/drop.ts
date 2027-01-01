/**
 * Déposer un fichier sur la fenêtre.
 *
 * Le système livre un chemin, pas un événement du DOM. Une frise, un tableau
 * ou un export MiCetF lâché sur l'éditeur s'ouvre comme depuis le Finder, et
 * garde son fichier. Tout le reste — une image sur un événement, des copies
 * dans « Réunir » — est rejoué en `drop` ordinaire : les composants n'ont pas
 * à savoir d'où il vient.
 */
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import type { System } from './menu';

const DOCUMENT = /\.(krono|json|csv|tsv|txt)$/i;
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

export async function listenForDrops(system: System, open: (index: number) => void, fail: (cause: unknown) => void): Promise<void> {
  let over: Element | null = null;
  const leave = (): void => { over?.dispatchEvent(new DragEvent('dragleave', { bubbles: true })); over = null; };
  const fire = (type: 'dragover' | 'drop', target: Element, x: number, y: number, files: File[]): void => {
    const dataTransfer = new DataTransfer();
    for (const file of files) dataTransfer.items.add(file);
    target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer }));
  };
  await getCurrentWebview().onDragDropEvent(({ payload }) => {
    if (payload.type === 'leave') { leave(); return; }
    // Annoncée « physique », la position n'est en pixels d'écran que sous Windows.
    const scale = system === 'windows' ? window.devicePixelRatio : 1;
    const x = payload.position.x / scale, y = payload.position.y / scale;
    const target = document.elementFromPoint(x, y) ?? document.body;
    if (payload.type !== 'drop') {
      if (over !== target) leave();
      over = target;
      fire('dragover', target, x, y, [new File([], '')]);
      return;
    }
    leave();
    void (async () => {
      const names = await invoke<string[]>('dropped_files');
      const first = names.findIndex((name) => DOCUMENT.test(name));
      if (first !== -1 && target.closest('dialog') === null) { open(first); return; }
      const files = await Promise.all(names.map(async (name, index) => new File(
        [await invoke<ArrayBuffer>('dropped_bytes', { index })], name, { type: MIME[name.split('.').pop()?.toLowerCase() ?? ''] ?? '' })));
      fire('drop', target, x, y, files);
    })().catch(fail);
  });
}
