import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { AUTO_GENERATE_MINUTES, BLOOM, DEFAULT_RESOLUTION, DEFAULT_SEED } from '../config/postProcessing';
import { RESOLUTIONS } from '../config/planet';
import { Rng } from '../core/Rng';
import { generateSeed } from '../core/Seed';
import { getParameterByName, updateQueryString } from '../core/UrlState';
import { WorldGenerator } from '../core/WorldGenerator';
import AbstractApplication, { type ApplicationOptions } from '../views/AbstractApplication';
import Nebula from '../scene/Nebula';
import Planet from '../scene/Planet';
import Stars from '../scene/Stars';
import Sun from '../scene/Sun';
import { createHud, updateWorldName } from '../ui/Hud';
import type { PlanetContext } from '../scene/Planet';

export interface MainParams {
  seedString: string;
  resolution: number;
  autoGenerate: boolean;
  autoGenTime: number;
  bloom: boolean;
}

export interface MainOptions extends ApplicationOptions {
  /** Disable motion and the FPS overlay for deterministic visual snapshots. */
  visualTest?: boolean;
}

/**
 * The standard WebGL mode: planet + nebula + stars + sun, bloom, and the URL
 * seed contract.
 *
 * Orchestration only — world parameters come from `WorldGenerator`, the HUD
 * from `ui/Hud`, and URL handling from `core/UrlState`.
 */
export default class Main extends AbstractApplication {
  params: MainParams = {
    seedString: DEFAULT_SEED,
    resolution: DEFAULT_RESOLUTION,
    autoGenerate: false,
    autoGenTime: AUTO_GENERATE_MINUTES.default,
    bloom: false,
  };

  autoGenCountCurrent = 0;
  autoGenCountMax = AUTO_GENERATE_MINUTES.default * 60;

  private rng = new Rng(DEFAULT_SEED);
  worldGenerator = new WorldGenerator(DEFAULT_SEED);

  private readonly nebula: Nebula;
  private readonly stars: Stars;
  private readonly sun: Sun;
  private readonly planet: Planet;

  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  constructor(opts: MainOptions = {}) {
    super({ ...opts, stats: opts.visualTest ? false : opts.stats });

    this.createGeneralControls();
    this.setupPostprocessing();

    this.nebula = new Nebula(this.renderContext());
    this.stars = new Stars(this.renderContext());
    this.sun = new Sun(this.renderContext());
    this.planet = new Planet(this.renderContext());

    this.scene.add(this.nebula, this.stars, this.sun, this.planet);
    if (opts.visualTest) this.freezeForVisualTest();
    this.setupHud();
  }

  /** Set a stable initial frame for the pinned headless screenshot. */
  private freezeForVisualTest(): void {
    this.controls.autoRotate = false;
    this.nebula.params.rotate = false;
    this.stars.params.rotate = false;
    this.stars.timeSpeed = 0;
    this.planet.params.rotate = false;
    this.planet.clouds.params.rotate = false;
    this.planet.atmosphere.params.speed = 0;
    this.gui.controllersRecursive?.().forEach((controller) => controller.updateDisplay());
  }

  /**
   * Everything the scene classes need, without touching `window`.
   *
   * `worldGenerator` is exposed through a getter so that a new seed installed
   * by `createRng()` is picked up by the scene objects automatically.
   */
  private renderContext(): PlanetContext & { gui: ApplicationOptions['gui'] } {
    // `app` is captured so the getters close over the instance rather than the
    // object literal (where `this` would point at the literal itself).
    const app = this;
    return {
      renderer: app.renderer,
      renderQueue: app.renderQueue,
      camera: app.camera,
      light: app.directionalLight,
      rng: app.rng,
      // Getters, so a new seed installed by createRng() is picked up live.
      get worldGenerator() {
        return app.worldGenerator;
      },
      get seed() {
        return app.params.seedString;
      },
      gui: app.gui,
    };
  }

  private createGeneralControls(): void {
    const folder = this.gui.addFolder('General');

    folder.add(this.params, 'resolution', [...RESOLUTIONS]).onChange(() => this.regenerate());

    folder.add(this.params, 'autoGenerate');
    folder
      .add(this.params, 'autoGenTime', AUTO_GENERATE_MINUTES.min, AUTO_GENERATE_MINUTES.max)
      .step(AUTO_GENERATE_MINUTES.step)
      .onChange((value: number) => {
        this.autoGenCountMax = value * 60;
      });

    folder
      .add(this.params, 'seedString')
      .listen()
      .onChange(() => this.updateUrlAndRegenerate());

    document.addEventListener('keydown', (event) => {
      if (event.code === 'Space') this.randomize();
    });

    window.onpopstate = () => this.init();
  }

  private setupPostprocessing(): void {
    this.renderer.autoClearColor = true;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(undefined, BLOOM.strength, BLOOM.radius, BLOOM.threshold);

    const folder = this.gui.addFolder('Post Processing');
    folder.add(this.params, 'bloom');
  }

  private setupHud(): void {
    createHud(this.params.seedString, () => this.randomize());
    updateWorldName(this.params.seedString);
  }

  // ------------------------------------------------------------------ seed

  private createRng(seed: string): void {
    this.rng = new Rng(seed);
    this.worldGenerator = new WorldGenerator(seed);
  }

  init(): void {
    super.init();

    const fromUrl = getParameterByName('seed');
    if (fromUrl) {
      this.params.seedString = fromUrl;
      this.regenerate();
    } else {
      this.randomize();
    }
  }

  updateUrlAndRegenerate(): void {
    this.autoGenCountCurrent = 0;
    const url = updateQueryString('seed', encodeURIComponent(this.params.seedString));
    window.history.pushState({ seed: this.params.seedString }, this.params.seedString, url);
    this.regenerate();
  }

  regenerate(): void {
    this.autoGenCountCurrent = 0;
    this.render();
  }

  generateNewSeed(): string {
    return generateSeed(this.rng);
  }

  randomize(): void {
    this.autoGenCountCurrent = 0;
    this.params.seedString = this.generateNewSeed();
    this.updateUrlAndRegenerate();
  }

  /** Rolls one world and queues every bake. */
  render(): void {
    this.createRng(this.params.seedString);
    updateWorldName(this.params.seedString);

    this.planet.resolution = this.params.resolution;
    this.nebula.resolution = this.params.resolution;

    this.renderQueue.start();

    this.nebula.render();
    this.stars.render({ nebulaMap: this.nebula.nebulaTexture.texture });
    this.sun.render();
    this.planet.render();

    this.renderQueue.finish();
  }

  update(): void {
    this.nebula.update();
    this.stars.update();
    this.sun.update();
    this.planet.update();

    if (this.params.autoGenerate) {
      this.autoGenCountCurrent += 1;
      if (this.autoGenCountCurrent > this.autoGenCountMax) this.randomize();
    }

    this.stars.position.copy(this.camera.position);
    this.nebula.position.copy(this.camera.position);

    if (this.params.bloom) {
      this.composer.addPass(this.bloomPass);
      this.composer.render();
      this.composer.removePass(this.bloomPass);
    }
  }
}
