/**
 * `Main` is the orchestrator: seed handling, URL contract, post-processing and
 * the render loop. Everything it touches (renderer, GUI) is injected, so the
 * whole class runs under jsdom with a stub renderer and a real seeded RNG.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Main from '@/main/main';
import { Rng } from '@/core/Rng';
import { DEFAULT_SEED } from '@/config/postProcessing';
import { createGuiStub } from '../../helpers/scene';
import type RenderQueue from '@/core/RenderQueue';

interface MainInternals {
  params: { seedString: string; resolution: number; bloom: boolean; autoGenerate: boolean };
  planet: {
    resolution: number;
    resolution2?: number;
    params: { rotate: boolean };
    clouds: { params: { rotate: boolean } };
    atmosphere: { params: { speed: number } };
  };
  nebula: { params: { rotate: boolean } };
  stars: { params: { rotate: boolean }; timeSpeed: number };
  renderQueue: RenderQueue;
  bloomPass: unknown;
  composer: {
    addPass: (pass: unknown) => void;
    removePass: (pass: unknown) => void;
    render: () => void;
    passes: unknown[];
  };
  createRng: (seed: string) => void;
  randomize: () => void;
  render: () => void;
}

/** The slice of `WebGLRenderer` that `EffectComposer` and `Main` actually use. */
function createRendererStub() {
  const canvas = document.createElement('canvas');
  const renderer = {
    domElement: canvas,
    autoClear: true,
    autoClearColor: true,
    sortObjects: false,
    toneMapping: THREE.NoToneMapping,
    toneMappingExposure: 1,
    capabilities: { isWebGL2: true, getMaxAnisotropy: () => 1 },
    shadowMap: { enabled: false },
    setRenderTarget: () => {},
    getRenderTarget: () => null,
    clear: () => {},
    render: () => {},
    setPixelRatio: () => {},
    getPixelRatio: () => 1,
    setSize: () => {},
    getSize: (target: THREE.Vector2) => target.set(800, 600),
    getDrawingBufferSize: (target: THREE.Vector2) => target.set(800, 600),
    setViewport: () => {},
    getClearColor: (target: THREE.Color) => target,
    getClearAlpha: () => 1,
    setClearAlpha: () => {},
    state: { buffers: { depth: { setMask: () => {} } } },
  };
  return renderer as unknown as THREE.WebGLRenderer;
}

function createMain(): Main {
  return new Main({ gui: createGuiStub(), renderer: createRendererStub(), stats: false });
}

describe('Main', () => {
  let app: Main;

  beforeEach(() => {
    document.body.innerHTML = '';
    window.history.replaceState({}, '', '/');
    app = createMain();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.onpopstate = null;
  });

  it('starts from the default seed and resolution', () => {
    const internals = app as unknown as MainInternals;

    expect(internals.params.seedString).toBe(DEFAULT_SEED);
    expect(internals.params.resolution).toBe(1024);
    expect(internals.params.bloom).toBe(false);
    expect(app.controls.autoRotate).toBe(true);
    expect(internals.planet.params.rotate).toBe(true);
    expect(internals.stars.timeSpeed).toBe(0.005);
  });

  it('freezes scene motion and hides stats for visual snapshots', () => {
    const visualApp = new Main({
      gui: createGuiStub(),
      renderer: createRendererStub(),
      visualTest: true,
    });
    const internals = visualApp as unknown as MainInternals;

    expect(visualApp.controls.autoRotate).toBe(false);
    expect(visualApp.stats).toBeNull();
    expect(internals.nebula.params.rotate).toBe(false);
    expect(internals.stars.params.rotate).toBe(false);
    expect(internals.stars.timeSpeed).toBe(0);
    expect(internals.planet.params.rotate).toBe(false);
    expect(internals.planet.clouds.params.rotate).toBe(false);
    expect(internals.planet.atmosphere.params.speed).toBe(0);
  });

  it('builds the planet, nebula, stars and sun plus the GUI folders', () => {
    const gui = createGuiStub();
    const withGui = new Main({ gui, renderer: createRendererStub(), stats: false });

    expect(withGui.scene.children.length).toBeGreaterThanOrEqual(4);
    // Folders come from `Main` itself, `Planet` and the scene shells. The
    // Lighting/Camera folders are only added when `Main` owns a real GUI.
    expect(gui.folders).toEqual(
      expect.arrayContaining(['General', 'Post Processing', 'Planet', 'Clouds', 'Atmosphere'])
    );
  });

  it('mounts the HUD and keeps it in sync with the seed', () => {
    app.init();

    expect(document.getElementById('infoBoxHolder')).not.toBeNull();
    expect(document.getElementById('planetName')?.textContent).toBe(
      (app as unknown as MainInternals).params.seedString
    );
  });

  it('has a New button that rolls a different world', () => {
    app.init();
    const before = (app as unknown as MainInternals).params.seedString;

    (document.getElementById('newPlanetButton') as HTMLButtonElement).click();

    expect((app as unknown as MainInternals).params.seedString).not.toBe(before);
    expect(document.getElementById('planetName')?.textContent).toBe(
      (app as unknown as MainInternals).params.seedString
    );
  });

  it('rebuilds the RNG and generator when the seed changes', () => {
    const internals = app as unknown as MainInternals;
    const before = app.worldGenerator;

    internals.createRng('Another World');

    expect(app.worldGenerator).not.toBe(before);
    expect(app.worldGenerator.rng).toBeInstanceOf(Rng);
  });

  it('reads the seed from the URL on init()', () => {
    window.history.replaceState({}, '', '/?seed=Alpha%20Beta');

    app.init();

    expect((app as unknown as MainInternals).params.seedString).toBe('Alpha Beta');
    expect(document.getElementById('planetName')?.textContent).toBe('Alpha Beta');
  });

  it('generates a new random seed when the URL has none', () => {
    const spy = vi.spyOn(app, 'generateNewSeed');

    app.init();

    expect(spy).toHaveBeenCalled();
    expect((app as unknown as MainInternals).params.seedString).not.toBe('');
  });

  it('pushes the seed into the URL and regenerates on change', () => {
    const pushState = vi.spyOn(window.history, 'pushState');
    const render = vi.spyOn(app as unknown as MainInternals, 'render');

    app.updateUrlAndRegenerate();

    expect(pushState).toHaveBeenCalled();
    expect(window.location.search).toContain('seed=');
    expect(render).toHaveBeenCalled();
  });

  it('queues the bakes for the current resolution and finishes the pass', () => {
    const internals = app as unknown as MainInternals;
    internals.params.resolution = 256;

    app.render();

    expect(internals.planet.resolution).toBe(256);
    // The pass ends with a sentinel callback, so the queue drains eventually.
    expect(internals.renderQueue.callbacks.length).toBeGreaterThan(0);
  });

  it('applies the resolution to the nebula as well', () => {
    const internals = app as unknown as MainInternals;
    const nebula = (app as unknown as { nebula: { resolution: number } }).nebula;
    internals.params.resolution = 512;

    app.render();

    expect(nebula.resolution).toBe(512);
  });

  it('renders the bloom pass only when bloom is enabled', () => {
    const internals = app as unknown as MainInternals;
    const addPass = vi.spyOn(internals.composer, 'addPass');
    const removePass = vi.spyOn(internals.composer, 'removePass');
    const render = vi.spyOn(internals.composer, 'render').mockImplementation(() => {});

    app.update();
    expect(addPass).not.toHaveBeenCalled();
    expect(render).not.toHaveBeenCalled();

    internals.params.bloom = true;
    app.update();

    // The pass is added for a single frame and then removed again, so bloom
    // never accumulates in the composer's pass list.
    expect(addPass).toHaveBeenCalledWith(internals.bloomPass);
    expect(render).toHaveBeenCalled();
    expect(removePass).toHaveBeenCalledWith(internals.bloomPass);
    expect(internals.composer.passes).not.toContain(internals.bloomPass);
  });

  it('randomizes after the auto-generate interval elapses', () => {
    const internals = app as unknown as MainInternals;
    const randomize = vi.spyOn(app, 'randomize');
    internals.params.autoGenerate = true;
    (app as unknown as { autoGenCountMax: number }).autoGenCountMax = 2;

    app.update();
    expect(randomize).not.toHaveBeenCalled();

    app.update();
    app.update();

    expect(randomize).toHaveBeenCalled();
  });

  it('keeps the star field and nebula centred on the camera', () => {
    app.camera.position.set(10, 20, 30);

    app.update();

    const stars = (app as unknown as { stars: THREE.Object3D }).stars;
    const nebula = (app as unknown as { nebula: THREE.Object3D }).nebula;
    expect(stars.position).toEqual(app.camera.position);
    expect(nebula.position).toEqual(app.camera.position);
  });

  it('generates a new seed from the seeded RNG', () => {
    const first = app.generateNewSeed();
    const second = app.generateNewSeed();

    expect(first).not.toBe('');
    expect(second).not.toBe('');
  });

  it('reinitialises on popstate', () => {
    const init = vi.spyOn(app, 'init');

    window.onpopstate?.(new PopStateEvent('popstate'));

    expect(init).toHaveBeenCalled();
  });
});

describe('Main without a GUI', () => {
  it('still boots when the GUI stub returns no folders', () => {
    // `renderContext()` passes `gui` down; a headless run may have none.
    expect(() => new Main({ gui: undefined, renderer: createRendererStub(), stats: false })).not.toThrow();
  });
});

describe('Main GUI panel', () => {
  it('offers the seed, resolution, auto-generate and bloom controls', () => {
    const gui = createGuiStub();
    new Main({ gui, renderer: createRendererStub(), stats: false });

    expect(gui.folders).toEqual(expect.arrayContaining(['General', 'Post Processing']));
    expect(Object.keys(gui.byPath.get('General')!.controllers)).toEqual(
      expect.arrayContaining(['resolution', 'autoGenerate', 'autoGenTime', 'seedString'])
    );
    expect(Object.keys(gui.byPath.get('Post Processing')!.controllers)).toContain('bloom');
  });

  it('regenerates when the resolution changes', () => {
    const gui = createGuiStub();
    const app = new Main({ gui, renderer: createRendererStub(), stats: false });
    const regenerate = vi.spyOn(app, 'regenerate');

    gui.byPath.get('General')!.controllers.resolution.trigger(256);

    expect(app.params.resolution).toBe(256);
    expect(regenerate).toHaveBeenCalled();
  });

  it('keeps the auto-generate interval in sync with the slider', () => {
    const gui = createGuiStub();
    const app = new Main({ gui, renderer: createRendererStub(), stats: false });

    gui.byPath.get('General')!.controllers.autoGenTime.trigger(30);

    expect((app as unknown as { autoGenCountMax: number }).autoGenCountMax).toBe(30 * 60);
  });

  it('rolls a new world when the seed field is edited', () => {
    const gui = createGuiStub();
    const app = new Main({ gui, renderer: createRendererStub(), stats: false });
    const update = vi.spyOn(app, 'updateUrlAndRegenerate');

    gui.byPath.get('General')!.controllers.seedString.trigger('Typed Seed');

    expect(app.params.seedString).toBe('Typed Seed');
    expect(update).toHaveBeenCalled();
    expect(window.location.search).toContain('Typed%20Seed');
  });

  it('rolls a new world on Space', () => {
    const gui = createGuiStub();
    const app = new Main({ gui, renderer: createRendererStub(), stats: false });
    const randomize = vi.spyOn(app, 'randomize');

    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' }));

    expect(randomize).toHaveBeenCalledTimes(1);
  });
});
