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

/** A controller double that remembers its `onChange` handlers. */
export interface RecordingController extends Controller {
  /** Calls every handler registered through `onChange`, like lil-gui does. */
  trigger(value?: unknown): void;
  handlers: Array<(value: never) => void>;
}

export interface RecordingFolder extends Folder {
  /** Full path of the folder, e.g. `Planet/Height Noise`. */
  path: string;
  controllers: Record<string, RecordingController>;
  /** Same controllers in creation order (two `color` widgets share a key). */
  controllerList: RecordingController[];
  folders: string[];
}

export interface RecordingGui extends GuiLike {
  folders: string[];
  root: RecordingFolder;
  /** Every folder by path, so a test can reach nested controls. */
  byPath: Map<string, RecordingFolder>;
  /** Every `add`/`addColor` target, as `"<folder>/<property>"`. */
  added: string[];
}

/**
 * Mirrors lil-gui: a plain property controller assigns the value to the object
 * before running `onChange`, so tests exercise the real read-modify sequence.
 */
function applyValue(object: object, property: string, value: unknown): void {
  if (value === undefined) return;
  (object as Record<string, unknown>)[property] = value;
}

function recordingController(
  added: string[],
  path: string,
  object: object,
  property: string,
  register: (controller: RecordingController) => void
): RecordingController {
  const handlers: Array<(value: never) => void> = [];
  const controller: RecordingController = {
    handlers,
    onChange: (callback: (value: never) => void) => {
      handlers.push(callback);
      return controller;
    },
    listen: () => controller,
    step: () => controller,
    name: () => controller,
    min: () => controller,
    max: () => controller,
    trigger: (value?: unknown) => {
      applyValue(object, property, value);
      for (const handler of handlers) handler(value as never);
    },
  };
  added.push(`${path}/${property}`);
  register(controller);
  return controller;
}

/**
 * A lil-gui stand-in that records the panel structure: folders by path,
 * controllers by property, and the handlers registered with `onChange`.
 *
 * Tests use it to assert that the GUI still offers the controls the app
 * depends on (the *Planet* folder and its noise sub-folders went missing once),
 * and to fire callbacks without a real panel.
 */
export function createGuiStub(): RecordingGui {
  const added: string[] = [];
  const byPath = new Map<string, RecordingFolder>();

  function makeFolder(path: string): RecordingFolder {
    const controllers: Record<string, RecordingController> = {};
    const controllerList: RecordingController[] = [];
    const folder: RecordingFolder = {
      path,
      controllers,
      controllerList,
      folders: [],
      add: (object: object, property: string, ...rest: unknown[]) => {
        void rest;
        return recordingController(added, path, object, property, (controller) => {
          controllers[property] = controller;
          controllerList.push(controller);
        });
      },
      addColor: (helper: { color: string }) => {
        // lil-gui writes the hex string through the helper's setter, so the
        // helper is the object the controller must drive.
        return recordingController(added, path, helper, 'color', (controller) => {
          controllers.color = controller;
          controllerList.push(controller);
        });
      },
      addFolder: (name: string) => {
        folder.folders.push(name);
        const childPath = path ? `${path}/${name}` : name;
        const child = makeFolder(childPath);
        byPath.set(childPath, child);
        return child;
      },
      open: () => folder,
      close: () => folder,
    } satisfies RecordingFolder as RecordingFolder;
    return folder;
  }

  const root = makeFolder('');

  const gui = {
    folders: root.folders,
    root,
    byPath,
    added,
    add: (object: object, property: string) => {
      void object;
      return recordingController(added, '', object, property, (controller) => {
        root.controllers[property] = controller;
        root.controllerList.push(controller);
      });
    },
    addFolder: (name: string) => {
      root.folders.push(name);
      const folder = makeFolder(name);
      byPath.set(name, folder);
      return folder;
    },
    open: () => gui as unknown as GuiLike,
  };

  return gui as unknown as RecordingGui;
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
