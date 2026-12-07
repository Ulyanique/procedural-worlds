/**
 * Installs the ambient globals the application relies on today
 * (`window.rng`, `window.renderQueue`, `window.renderer`, ...).
 *
 * These are the seams the refactor in PR 2 replaces with explicit
 * dependencies; until then tests need them to instantiate scene objects.
 */
import * as THREE from 'three';
import seedrandom from 'seedrandom';

import RenderQueue from '@/utils/RenderQueue';

export interface AppGlobalsOptions {
  seed?: string;
  /** Runs queued render actions immediately instead of one-per-frame. */
  flushRenderQueue?: boolean;
}

export interface AppGlobals {
  rng: () => number;
  renderQueue: RenderQueue;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  light: THREE.DirectionalLight;
  scene: THREE.Scene;
  /** Executes every queued action/callback, including nested ones. */
  flush: () => void;
}

function createRendererStub(): THREE.WebGLRenderer {
  return {
    setRenderTarget: () => {},
    clear: () => {},
    render: () => {},
    setTexture2D: () => {},
    domElement: document.createElement('canvas'),
    capabilities: { isWebGL2: true },
    shadowMap: { enabled: false },
  } as unknown as THREE.WebGLRenderer;
}

/** Drains `RenderQueue` synchronously so texture-bake tests stay deterministic. */
export function flushRenderQueue(queue: RenderQueue, maxIterations = 500): number {
  let iterations = 0;
  const anyQueue = queue as unknown as {
    update: (t?: number) => void;
    callbacks: unknown[];
    actions: unknown[];
  };

  while ((anyQueue.actions.length > 0 || anyQueue.callbacks.length > 0) && iterations < maxIterations) {
    anyQueue.update(0);
    iterations += 1;
  }

  return iterations;
}

export function installAppGlobals(options: AppGlobalsOptions = {}): AppGlobals {
  const rng = seedrandom(options.seed ?? 'test-seed');
  const renderQueue = new RenderQueue();
  const renderer = createRendererStub();
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 100000);
  camera.position.set(0, 0, 2800);
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(-1, 1, 1);
  const scene = new THREE.Scene();

  window.rng = rng;
  window.seedString = options.seed ?? 'test-seed';
  window.renderQueue = renderQueue;
  window.renderer = renderer;
  window.camera = camera;
  window.light = light;

  return {
    rng,
    renderQueue,
    renderer,
    camera,
    light,
    scene,
    flush: () => flushRenderQueue(renderQueue),
  };
}
