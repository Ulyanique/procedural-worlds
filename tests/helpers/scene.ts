/**
 * Builds the injected context the scene classes expect.
 *
 * Tests no longer install `window.*` globals: every dependency is passed in
 * explicitly, which is also what makes the classes testable in isolation.
 */
import * as THREE from 'three';

import { Rng } from '@/core/Rng';
import RenderQueue from '@/core/RenderQueue';
import { WorldGenerator } from '@/core/WorldGenerator';
import type { Controller, Folder, GuiLike } from '@/ui/gui';

export interface SceneFixture {
  rng: Rng;
  renderQueue: RenderQueue;
  renderer: {
    setRenderTarget: () => void;
    clear: () => void;
    render: () => void;
    domElement: HTMLCanvasElement;
  };
  camera: THREE.PerspectiveCamera;
  light: THREE.DirectionalLight;
  gui: GuiLike;
  worldGenerator: WorldGenerator;
  /** Context object accepted by Planet / Clouds / Atmosphere / Nebula / … */
  context: {
    renderer: SceneFixture['renderer'];
    renderQueue: RenderQueue;
    camera: THREE.PerspectiveCamera;
    light: THREE.DirectionalLight;
    rng: Rng;
    worldGenerator: WorldGenerator;
    seed: string;
    gui: GuiLike;
  };
  /** Drains the render queue, including nested callbacks. */
  flush: () => void;
}

function stubController(): Controller {
  const controller: Controller = {
    onChange: () => controller,
    listen: () => controller,
    step: () => controller,
    name: () => controller,
    min: () => controller,
    max: () => controller,
  };
  return controller;
}

/** A lil-gui stand-in that accepts every call and returns itself. */
export function createGuiStub(): GuiLike & { folders: string[] } {
  const folders: string[] = [];
  const folder: Folder = {
    add: () => stubController(),
    addColor: () => stubController(),
    addFolder: () => folder,
    open: () => folder,
    close: () => folder,
  };
  return {
    folders,
    add: () => stubController(),
    addFolder: (name: string) => {
      folders.push(name);
      return folder;
    },
    open: () => folder as unknown as GuiLike,
  } as unknown as GuiLike & { folders: string[] };
}

export function createSceneFixture(seed = 'test-seed'): SceneFixture {
  const rng = new Rng(seed);
  const renderQueue = new RenderQueue();
  const renderer = {
    setRenderTarget: () => {},
    clear: () => {},
    render: () => {},
    domElement: document.createElement('canvas'),
  };
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 100000);
  camera.position.set(0, 0, 2800);
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(-1, 1, 1);
  const gui = createGuiStub();
  const worldGenerator = new WorldGenerator(seed);

  const context = {
    renderer,
    renderQueue,
    camera,
    light,
    rng,
    worldGenerator,
    seed,
    gui,
  };

  const flush = () => {
    const queue = renderQueue as unknown as {
      update: () => void;
      actions: unknown[];
      callbacks: unknown[];
    };
    let guard = 0;
    while ((queue.actions.length > 0 || queue.callbacks.length > 0) && guard < 1000) {
      queue.update();
      guard += 1;
    }
  };

  return { rng, renderQueue, renderer, camera, light, gui, worldGenerator, context, flush };
}
