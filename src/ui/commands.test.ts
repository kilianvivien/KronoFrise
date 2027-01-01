import { keys } from './keys';
import { describe, expect, it } from 'vitest';
import { COMMAND_IDS, commandForKey, shortcutLabel, spec, type KeyLike } from './commands';

const key = (value: string, { mod = false, shift = false } = {}): KeyLike =>
  ({ key: value, metaKey: mod, ctrlKey: false, shiftKey: shift });

describe('registre des commandes', () => {
  it('reconnaît les raccourcis historiques de l’éditeur', () => {
    expect(commandForKey(key('z', { mod: true }))).toBe('edit.undo');
    expect(commandForKey(key('Z', { mod: true, shift: true }))).toBe('edit.redo');
    expect(commandForKey(key('s', { mod: true }))).toBe('file.save');
    expect(commandForKey(key('S', { mod: true, shift: true }))).toBe('file.saveAs');
    expect(commandForKey(key('e', { mod: true }))).toBe('file.export');
    expect(commandForKey(key('e'))).toBe('tool.event');
    expect(commandForKey(key('E', { shift: true }))).toBe('tool.event');
    expect(commandForKey(key('p'))).toBe('tool.period');
    expect(commandForKey(key('Backspace'))).toBe('edit.delete');
    expect(commandForKey(key('Delete', { mod: true }))).toBe('edit.delete');
    expect(commandForKey(key('+', { mod: true, shift: true }))).toBe('view.zoomIn');
    expect(commandForKey(key('=', { mod: true }))).toBe('view.zoomIn');
    expect(commandForKey(key('ArrowLeft'))).toBe('selection.earlier');
    expect(commandForKey(key('ArrowLeft', { shift: true }))).toBe('selection.earlierFar');
    expect(commandForKey(key('Escape'))).toBe('edit.deselect');
    expect(commandForKey(key('k', { mod: true }))).toBe('view.palette');
    expect(commandForKey(key('f', { mod: true }))).toBe('edit.find');
  });

  it('accepte Ctrl à la place de ⌘', () => {
    expect(commandForKey({ key: 'z', metaKey: false, ctrlKey: true, shiftKey: false })).toBe('edit.undo');
  });

  it('ignore les touches sans commande', () => {
    expect(commandForKey(key('q'))).toBeNull();
    expect(commandForKey(key('o'))).toBeNull();
    expect(commandForKey(key('p', { mod: true }))).toBeNull();
  });

  it('n’attribue jamais une même touche à deux commandes', () => {
    const owners = new Map<string, string>();
    for (const id of COMMAND_IDS) {
      for (const combo of spec(id).keys ?? []) {
        for (const shift of combo.shift === undefined ? [false, true] : [combo.shift]) {
          const signature = `${combo.mod === true ? 'mod+' : ''}${shift ? 'shift+' : ''}${combo.key}`;
          expect(`${signature} → ${owners.get(signature) ?? id}`).toBe(`${signature} → ${id}`);
          owners.set(signature, id);
        }
      }
    }
  });

  it('écrit les raccourcis comme les infobulles d’avant le registre', () => {
    expect(shortcutLabel('edit.undo', true)).toBe('⌘Z');
    expect(shortcutLabel('edit.redo', true)).toBe('⇧⌘Z');
    expect(shortcutLabel('edit.redo', false)).toBe('Ctrl+Maj+Z');
    expect(shortcutLabel('file.saveAs', true)).toBe('⇧⌘S');
    expect(shortcutLabel('edit.delete')).toBe('⌫');
    expect(shortcutLabel('tool.navigate')).toBe('Échap');
    expect(shortcutLabel('tool.event')).toBe('E');
    expect(shortcutLabel('view.zoomOut', true)).toBe('⌘−');
    expect(shortcutLabel('view.zoomIn', true)).toBe('⌘+');
    expect(shortcutLabel('view.inspector', true)).toBe('⌘2');
    expect(shortcutLabel('mode.edit')).toBeUndefined();
  });
});

describe('raccourcis de l’application de bureau', () => {
  it('ne valent que là : un navigateur garde ⌘N et ⌘P', () => {
    expect(commandForKey(key('n', { mod: true }))).toBeNull();
    expect(commandForKey(key('n', { mod: true }), true)).toBe('file.new');
    expect(commandForKey(key('p', { mod: true }), true)).toBe('file.print');
  });
});

it('écrit les touches du clavier qu’on a', () => {
  expect(keys('⌘ + molette, ⇧⌘S, ⌘E, ⌥ en glissant', false)).toBe('Ctrl + molette, Ctrl+Maj+S, Ctrl+E, Alt en glissant');
  expect(keys('⇧⌘S', true)).toBe('⇧⌘S');
});
