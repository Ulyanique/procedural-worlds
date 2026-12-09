import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createHud, mountGui, updateWorldName } from '@/ui/Hud';

/**
 * `Main` used to build this markup with string concatenation. The contract the
 * rest of the app (and `toggleHud`) relies on is the set of element ids.
 */
describe('HUD', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('mounts the documented element ids', () => {
    const hud = createHud('Ezrohzo Esogam', () => {});

    expect(document.getElementById('infoBoxHolder')).toBe(hud.root);
    expect(document.getElementById('planetName')?.textContent).toBe('Ezrohzo Esogam');
    expect(document.getElementById('newPlanetButton')?.textContent).toBe('New');
    expect(document.getElementById('instructions')?.textContent).toContain('SPACEBAR');
  });

  it('calls back when the New button is pressed', () => {
    const onNewWorld = vi.fn();
    const hud = createHud('seed', onNewWorld);

    hud.newButton?.click();
    hud.newButton?.click();

    expect(onNewWorld).toHaveBeenCalledTimes(2);
  });

  it('updates the visible world name', () => {
    createHud('Old', () => {});

    updateWorldName('New World');

    expect(document.getElementById('planetName')?.textContent).toBe('New World');
  });

  it('ignores name updates when no HUD is mounted', () => {
    expect(() => updateWorldName('Nowhere')).not.toThrow();
  });

  it('removes itself from the DOM', () => {
    const hud = createHud('seed', () => {});

    hud.destroy();

    expect(document.getElementById('infoBoxHolder')).toBeNull();
  });

  it('mounts an external GUI element into a container', () => {
    const container = document.createElement('div');
    const guiElement = document.createElement('div');

    mountGui(container, guiElement);

    expect(container.firstElementChild).toBe(guiElement);
  });
});
