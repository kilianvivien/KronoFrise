import { describe, expect, it } from 'vitest';
import { COMMAND_IDS, menuKey } from '../../ui/commands';
import { accelerator, menuPlan, type System } from './menu';

const systems: System[] = ['darwin', 'windows', 'linux'];
const commandsOf = (system: System) => menuPlan(system).flatMap(({ entries }) => entries.flatMap((entry) => entry.kind === 'command' ? [entry.id] : []));

describe('barre de menus', () => {
  it.each(systems)('%s : chaque raccourci avec ⌘ a son article, et aucun n’y est deux fois', (system) => {
    const ids = commandsOf(system);
    expect(new Set(ids).size).toBe(ids.length);
    // Sous macOS la page n'écoute plus ces touches : un oubli les rendrait muettes.
    for (const id of COMMAND_IDS) if (menuKey(id) !== undefined) expect(ids).toContain(id);
  });

  it.each(systems)('%s : deux raccourcis ne se disputent jamais la même touche', (system) => {
    const keys = commandsOf(system).map(accelerator).filter((key) => key !== undefined);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('ne donne pas de raccourci aux touches nues, qui voleraient la saisie', () => {
    expect(accelerator('edit.delete')).toBeUndefined();
    expect(accelerator('tool.event')).toBeUndefined();
    expect(accelerator('file.saveAs')).toBe('CmdOrCtrl+Shift+S');
    expect(accelerator('file.new')).toBe('CmdOrCtrl+N');
  });

  it.each(systems)('%s : ne propose les mises à jour que si elles sont configurées', (system) => {
    expect(commandsOf(system)).not.toContain('help.updates');
    expect(JSON.stringify(menuPlan(system, true)).match(/help\.updates/g)).toHaveLength(1);
  });

  it('garde les articles propres à macOS sur macOS', () => {
    expect(menuPlan('darwin')[0]?.title).toBe('KronoFrise');
    expect(JSON.stringify(menuPlan('windows'))).not.toMatch(/services|hideOthers|closeWindow/);
    for (const system of systems) expect(JSON.stringify(menuPlan(system)).match(/"quit"/g)).toHaveLength(1);
  });
});
