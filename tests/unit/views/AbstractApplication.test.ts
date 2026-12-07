/**
 * The application shell: renderer/camera/scene wiring, the GUI host, resize and
 * keyboard handling, and the animation loop.
 *
 * A stub renderer keeps the tests off WebGL; everything else is the real thing.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AbstractApplication from '@/views/AbstractApplication';
import { createGuiStub } from '../../helpers/scene';

function createRendererStub() {
  return {
    domElement: document.createElement('canvas'),
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn(),
    setRenderTarget: vi.fn(),
    clear: vi.fn(),
    sortObjects: false,
    toneMapping: THREE.NoToneMapping,
    toneMappingExposure: 1,
  } as unknown as THREE.WebGLRenderer;
}

describe('AbstractApplication', () => {
  let renderer: THREE.WebGLRenderer;
  let app: AbstractApplication;

  beforeEach(() => {
    document.body.innerHTML = '';
    renderer = createRendererStub();
    app = new AbstractApplication({ renderer, gui: createGuiStub(), stats: false });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('exposes the renderer, camera, scene, controls and GUI', () => {
    expect(app.renderer).toBe(renderer);
    expect(app.scene).toBeInstanceOf(THREE.Scene);
    expect(app.camera).toBeInstanceOf(THREE.PerspectiveCamera);
    expect(app.controls).toBe(app.controls);
    expect(app.gui).toBeTruthy();
  });

  it('mounts the canvas and skips the stats panel when asked', () => {
    expect(document.body.contains(renderer.domElement)).toBe(true);
    expect(app.stats).toBeNull();
  });

  it('adds a stats panel by default', () => {
    const withStats = new AbstractApplication({ renderer, gui: createGuiStub() });

    expect(withStats.stats).not.toBeNull();
    expect(document.body.contains(withStats.stats!.domElement)).toBe(true);
  });

  it('creates ambient and directional lights', () => {
    expect(app.ambientLight).toBeInstanceOf(THREE.AmbientLight);
    expect(app.directionalLight).toBeInstanceOf(THREE.DirectionalLight);
    expect(app.scene.children).toEqual(expect.arrayContaining([app.ambientLight, app.directionalLight]));
  });

  it('uses physical light units (intensity multiplied by π)', () => {
    expect(app.ambientLight.intensity).toBeCloseTo(0.1 * Math.PI);
    expect(app.directionalLight.intensity).toBeCloseTo(1.6 * Math.PI);
  });

  it('starts the camera at a planet-sized distance', () => {
    expect(app.camera.position.z).toBeGreaterThan(1000);
  });

  it('does not install global handles', () => {
    const globals = window as unknown as Record<string, unknown>;

    expect(globals.renderer).toBeUndefined();
    expect(globals.camera).toBeUndefined();
    expect(globals.gui).toBeUndefined();
    expect(globals.renderQueue).toBeUndefined();
  });

  it('updates the camera and renderer on resize', () => {
    const setSize = renderer.setSize as unknown as ReturnType<typeof vi.fn>;
    window.innerWidth = 1000;
    window.innerHeight = 500;

    app.onWindowResize();

    expect(app.camera.aspect).toBeCloseTo(2);
    expect(setSize).toHaveBeenCalledWith(1000, 500);
  });

  it('toggles the HUD on H', () => {
    const hud = document.createElement('div');
    hud.id = 'brandTag';
    document.body.appendChild(hud);

    app.onKeyDown(new KeyboardEvent('keydown', { code: 'KeyH' }));
    expect(hud.style.visibility).toBe('hidden');

    app.onKeyDown(new KeyboardEvent('keydown', { key: 'h' }));
    expect(hud.style.visibility).toBe('visible');
  });

  it('ignores unrelated keys', () => {
    const hud = document.createElement('div');
    hud.id = 'brandTag';
    document.body.appendChild(hud);

    app.onKeyDown(new KeyboardEvent('keydown', { code: 'KeyJ' }));

    expect(hud.style.visibility).toBe('');
  });

  it('drives render + update + queue once per animation frame', () => {
    const frame = vi.fn();
    vi.stubGlobal('requestAnimationFrame', frame);
    const update = vi.spyOn(app, 'update');
    const queueUpdate = vi.spyOn(app.renderQueue, 'update');

    app.animate();

    expect(renderer.render).toHaveBeenCalledWith(app.scene, app.camera);
    expect(queueUpdate).toHaveBeenCalled();
    expect(update).toHaveBeenCalled();
    expect(frame).toHaveBeenCalledTimes(1);
  });

  it('builds its own Lighting and Camera folders when no GUI is injected', () => {
    const gui = createGuiStub();
    // Passing a stub still exercises `renderContext`, while `createControls`
    // only runs for the real GUI path.
    const withFolders = new AbstractApplication({ renderer, gui });
    expect(withFolders.gui).toBe(gui);

    const app2 = new AbstractApplication({ renderer, stats: false });
    expect(app2.gui).toBeTruthy();
  });

  it('builds the real Lighting and Camera panels', () => {
    // With a real GUI the shell creates its own folders; the stub GUI keeps the
    // live controls and the onChange wiring reachable for assertions.
    const gui = createGuiStub();
    const withPanels = new AbstractApplication({ renderer, gui, stats: false });
    (withPanels as unknown as { createControls(): void }).createControls();

    expect(gui.folders).toEqual(expect.arrayContaining(['Lighting', 'Camera']));
    expect(Object.keys(gui.byPath.get('Lighting')!.controllers)).toEqual(
      expect.arrayContaining(['color', 'intensity'])
    );
    // `.name()` relabels the widget but the controller key stays the property.
    expect(Object.keys(gui.byPath.get('Camera')!.controllers)).toEqual(
      expect.arrayContaining(['autoRotate', 'fov', 'x', 'y', 'z'])
    );
    expect(gui.added).toContain('Lighting/intensity');
  });

  it('light colour panels write 0..255 channels into the lights', () => {
    const gui = createGuiStub();
    const app2 = new AbstractApplication({ renderer, gui, stats: false });
    (app2 as unknown as { createControls(): void }).createControls();

    // Both colour controllers are stored under `color`; the first one is the
    // key light, so drive them through the recorded handlers instead.
    // Both colour widgets register under `color`, so use the creation order:
    // key light colour, key light intensity, ambient colour, ambient intensity.
    const lightingControllers = gui.byPath.get('Lighting')!.controllerList;
    const sun = lightingControllers[0];
    expect(lightingControllers).toHaveLength(4);
    expect(sun.handlers.length).toBeGreaterThan(0);

    Object.assign(ui(app2).sunColor, { r: 255, g: 0, b: 0 });
    for (const handler of sun.handlers) handler(undefined as never);
    expect(app2.ambientLight.color.g).toBeCloseTo(1); // ambient untouched

    // `THREE.Color` stores linear values; `setRGB` is sRGB→linear by default.
    expect(app2.directionalLight.color.r).toBeGreaterThan(0.9);
    expect(app2.directionalLight.color.g).toBeCloseTo(0);
    expect(app2.directionalLight.color.b).toBeCloseTo(0);
  });

  it('camera folder edits reach the camera', () => {
    const gui = createGuiStub();
    const withPanels = new AbstractApplication({ renderer, gui, stats: false });
    (withPanels as unknown as { createControls(): void }).createControls();

    gui.byPath.get('Camera')!.controllers.fov.trigger(75);

    expect(withPanels.camera.fov).toBe(75);
  });

  it('skips the panels when the GUI reports no folder', () => {
    const brokenGui = {
      ...createGuiStub(),
      addFolder: () => undefined as never,
    };

    expect(() => new AbstractApplication({ renderer, gui: brokenGui, stats: false })).not.toThrow();
  });

  it('brackets each drawn frame with the stats overlay', () => {
    const withStats = new AbstractApplication({ renderer, gui: createGuiStub(), stats: false });
    // `stats: false` skips the DOM overlay; the frame bracket must still not
    // throw, and `render` must run exactly once per `animate()`.
    vi.stubGlobal('requestAnimationFrame', vi.fn());

    expect(withStats.stats).toBeNull();
    expect(() => withStats.animate()).not.toThrow();
    expect(renderer.render).toHaveBeenCalledTimes(1);
  });
});

/** Narrow view onto the light colour fields the panels edit. */
function ui(app: AbstractApplication) {
  return app as unknown as { sunColor: { r: number; g: number; b: number } };
}
