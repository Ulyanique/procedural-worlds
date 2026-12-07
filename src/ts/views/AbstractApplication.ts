import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import GUI from 'lil-gui';
import Stats from 'stats.js';

import RenderQueue from '../core/RenderQueue';
import ColorGUIHelper from '../utils/ColorGUIHelper';
import type { GuiLike } from '../ui/gui';

export interface ApplicationOptions {
  container?: HTMLElement | null;
  /** Show the FPS panel; off in tests and headless runs. */
  stats?: boolean;
  /** Custom GUI instance (tests pass a stub). */
  gui?: GuiLike;
  /** Injected renderer (tests substitute a stub); defaults to a real one. */
  renderer?: THREE.WebGLRenderer;
}

/**
 * Renderer, camera, lights, controls and the GUI host.
 *
 * Previously published everything on `window` (`window.camera`,
 * `window.renderer`, `window.gui`, `window.light`, `window.renderQueue`) so the
 * scene classes could find it. Those handles are now passed down explicitly via
 * `PlanetContext`; nothing is registered globally.
 */
export default class AbstractApplication {
  readonly renderQueue = new RenderQueue();
  readonly stats: Stats | null;

  private readonly _scene = new THREE.Scene();
  private readonly _camera: THREE.PerspectiveCamera;
  private readonly _renderer: THREE.WebGLRenderer;
  private readonly _controls: OrbitControls;
  private readonly _gui: GuiLike;

  readonly ambientLight: THREE.AmbientLight;
  readonly directionalLight: THREE.DirectionalLight;

  sunColor = { r: 255, g: 255, b: 255 };
  ambientColor = { r: 255, g: 255, b: 255 };

  constructor(opts: ApplicationOptions = {}) {
    this.stats = opts.stats === false ? null : createStats();
    if (this.stats) document.body.appendChild(this.stats.domElement);

    this._camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 1, 100000);
    this._camera.position.z = 2800;
    this._camera.lookAt(new THREE.Vector3(0, 0, 0));

    this._renderer = opts.renderer ?? new THREE.WebGLRenderer({ antialias: false, alpha: true });
    this._renderer.setPixelRatio(window.devicePixelRatio);
    this._renderer.sortObjects = false;
    this._renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this._renderer.toneMappingExposure = 0.9;
    this._renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(this._renderer.domElement);

    // Intensities multiplied by π: three r162+ uses physical light units, so the
    // legacy values need ×π to produce the same apparent brightness.
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.1 * Math.PI);
    this._scene.add(this.ambientLight);

    this.directionalLight = new THREE.DirectionalLight(0xffffff, 1.6 * Math.PI);
    this.directionalLight.position.set(-1, 1.0, 1);
    this._scene.add(this.directionalLight);

    this._controls = new OrbitControls(this._camera, this._renderer.domElement);
    this._controls.enabled = true;
    this._controls.enableDamping = true;
    this._controls.dampingFactor = 0.1;
    this._controls.rotateSpeed = 0.1;
    this._controls.autoRotate = true;
    this._controls.autoRotateSpeed = 0.02;
    this._controls.zoomSpeed = 0.5;
    this._controls.enableZoom = true;

    this._gui = opts.gui ?? (new GUI({ closeFolders: true }) as unknown as GuiLike);
    if (opts.gui === undefined) {
      this.createControls();
      (this._gui as unknown as GUI).open?.();
    }

    window.addEventListener('resize', this.onWindowResize.bind(this), false);
    window.addEventListener('keydown', (event) => this.onKeyDown(event), false);
  }

  init(): void {
    // No-op
  }

  update(): void {
    // Abstract
  }

  private createControls(): void {
    const lightFolder = this._gui.addFolder('Lighting');
    if (!lightFolder) return;

    lightFolder.addColor(new ColorGUIHelper(this.sunColor, 'r'), 'color').onChange(() => {
      this.directionalLight.color.setRGB(this.sunColor.r / 255, this.sunColor.g / 255, this.sunColor.b / 255);
    });
    lightFolder.add(this.directionalLight, 'intensity', 0.0, 3.0);

    lightFolder.addColor(new ColorGUIHelper(this.ambientColor, 'r'), 'color').onChange(() => {
      this.ambientLight.color.setRGB(
        this.ambientColor.r / 255,
        this.ambientColor.g / 255,
        this.ambientColor.b / 255
      );
    });
    lightFolder.add(this.ambientLight, 'intensity', 0.0, 2.0);

    const cameraFolder = this._gui.addFolder('Camera');
    cameraFolder.add({ autoRotate: this._controls.autoRotate }, 'autoRotate').name('rotate');
    cameraFolder.add(this._camera.position, 'x').name('Camera X').min(-10000).max(10000).step(0.5);
    cameraFolder.add(this._camera.position, 'y').name('Camera Y').min(-10000).max(10000).step(0.5);
    cameraFolder.add(this._camera.position, 'z').name('Camera Z').min(-10000).max(10000).step(0.5);

    cameraFolder.add(this._camera, 'fov', 20, 120).onChange(() => {
      this._camera.updateProjectionMatrix();
    });
  }

  get renderer(): THREE.WebGLRenderer {
    return this._renderer;
  }

  get camera(): THREE.PerspectiveCamera {
    return this._camera;
  }

  get scene(): THREE.Scene {
    return this._scene;
  }

  get controls(): OrbitControls {
    return this._controls;
  }

  get gui(): GuiLike {
    return this._gui;
  }

  onKeyDown(event: KeyboardEvent): void {
    // `H` toggles the overlay UI. The old check compared a code point to a
    // string, so the shortcut never fired.
    if (event.code === 'KeyH' || event.key === 'h' || event.key === 'H') {
      toggleHud();
    }
  }

  onWindowResize(): void {
    this._camera.aspect = window.innerWidth / window.innerHeight;
    this._camera.updateProjectionMatrix();
    this._renderer.setSize(window.innerWidth, window.innerHeight);
  }

  animate(): void {
    this.stats?.begin();

    this._controls.update();
    this._renderer.render(this._scene, this._camera);
    this.renderQueue.update();
    this.update();

    requestAnimationFrame(() => this.animate());
    this.stats?.end();
  }
}

function createStats(): Stats {
  const stats = new Stats();
  stats.setMode(0);
  stats.domElement.style.position = 'absolute';
  stats.domElement.style.left = '10px';
  stats.domElement.style.top = '0px';
  return stats;
}

/** Hides or reveals the HUD elements created by `Main`. */
export function toggleHud(): void {
  const elements = ['brandTag', 'infoBoxHolder'].map((id) => document.getElementById(id));
  const anyVisible = elements.some((element) => element && element.style.visibility !== 'hidden');

  for (const element of elements) {
    if (!element) continue;
    element.style.visibility = anyVisible ? 'hidden' : 'visible';
  }
}
