import * as THREE from 'three';

import {
  type NoiseConfig,
  type PlanetParams,
  createPlanetParams,
  normalScaleForResolution,
  NOISE_TYPES,
  CLOUD_RADIUS_RATIO,
} from '../config/planet';
import { randomWaterColor, WorldGenerator, type WorldParams } from '../core/WorldGenerator';
import type { Rng } from '../core/Rng';
import type RenderQueue from '../core/RenderQueue';
import type { BakeTarget } from '../core/host/CanvasSurface';
import type { Folder, GuiLike } from '../ui/gui';
import Atmosphere from './Atmosphere';
import AtmosphereRing from './AtmosphereRing';
import Clouds from './Clouds';
import Glow from './Glow';
import BiomeTexture from '../tools/BiomeTexture';
import NoiseEnvMap from '../tools/NoiseEnvMap';
import TextureEnvMap from '../tools/TextureEnvMap';
import NormalEnvMap from '../tools/NormalEnvMap';
import RoughnessEnvMap from '../tools/RoughnessEnvMap';
import { createSphereGeometry } from './sphereGeometry';
import ColorGUIHelper from '../utils/ColorGUIHelper';

export const CUBE_FACES = 6;
export const DEFAULT_PLANET_RADIUS = 1000.0;
export const DEFAULT_PLANET_RESOLUTION = 1024;
/** Grid subdivision of the sphere-forming box geometry. */
export const PLANET_GEOMETRY_SEGMENTS = 192;

export interface PlanetContext {
  renderer: BakeTarget;
  renderQueue: RenderQueue;
  rng: Rng;
  /** Source of the rolled world parameters; defaults to a private RNG. */
  worldGenerator?: WorldGenerator;
  /** Seed string used when no generator is supplied. */
  seed?: string;
  camera: THREE.PerspectiveCamera;
  light: THREE.DirectionalLight;
  /** Root GUI; every shell adds its own folder. */
  gui?: GuiLike;
}

/**
 * The planet: six cube-face PBR textures on a sphere, plus the cloud,
 * atmosphere, ring and glow shells.
 *
 * Responsibilities are split so each can be tested and tuned alone:
 *
 * | member | concern |
 * | --- | --- |
 * | `render()` | roll the world (delegates to `WorldGenerator`) and queue bakes |
 * | `updateMaterial()` | map textures/uniforms onto the six face materials |
 * | `update()` | per-frame animation |
 * | `bakeChannel()` | rebake a single channel after a GUI tweak |
 *
 * Renderer, render queue and RNG are injected instead of read from `window`.
 */
export default class Planet extends THREE.Object3D {
  radius: number;
  resolution = DEFAULT_PLANET_RESOLUTION;

  params: PlanetParams;
  heightNoise: NoiseConfig;
  moistureNoise: NoiseConfig;

  seed = 0;
  seedValue = 0;

  biome: BiomeTexture;
  heightMap: NoiseEnvMap;
  moistureMap: NoiseEnvMap;
  textureMap: TextureEnvMap;
  normalMap: NormalEnvMap;
  roughnessMap: RoughnessEnvMap;

  heightMaps: THREE.Texture[];
  moistureMaps: THREE.Texture[];
  textureMaps: THREE.Texture[];
  normalMaps: THREE.Texture[];
  roughnessMaps: THREE.Texture[];

  materials: THREE.MeshStandardMaterial[] = [];
  geometry: THREE.BufferGeometry;
  sphere: THREE.Mesh;
  normalScaleV2: THREE.Vector2;

  clouds: Clouds;
  atmosphere: Atmosphere;
  atmosphereRing: AtmosphereRing;
  glow: Glow;

  private readonly ctx: PlanetContext;
  private readonly worldGenerator: WorldGenerator;

  constructor(ctx: PlanetContext, radius = DEFAULT_PLANET_RADIUS) {
    super();

    this.ctx = ctx;
    this.worldGenerator = ctx.worldGenerator ?? new WorldGenerator(ctx.seed ?? 'planet');
    this.radius = radius;
    this.params = createPlanetParams();
    this.heightNoise = { res1: 1, res2: 1, resMix: 1, mixScale: 0.75, ridgesType: 0 };
    this.moistureNoise = { res1: 1, res2: 1, resMix: 1, mixScale: 0.75, ridgesType: 0 };
    this.normalScaleV2 = new THREE.Vector2(this.params.normalScale, this.params.normalScale);

    this.biome = new BiomeTexture(this.worldGenerator.rng.fork('biome'));
    this.heightMap = new NoiseEnvMap(ctx.renderer, ctx.renderQueue);
    this.moistureMap = new NoiseEnvMap(ctx.renderer, ctx.renderQueue);
    this.textureMap = new TextureEnvMap(ctx.renderer, ctx.renderQueue);
    this.normalMap = new NormalEnvMap(ctx.renderer, ctx.renderQueue);
    this.roughnessMap = new RoughnessEnvMap(ctx.renderer, ctx.renderQueue);

    this.heightMaps = this.heightMap.maps;
    this.moistureMaps = this.moistureMap.maps;
    this.textureMaps = this.textureMap.maps;
    this.normalMaps = this.normalMap.maps;
    this.roughnessMaps = this.roughnessMap.maps;

    this.geometry = createSphereGeometry(this.radius, PLANET_GEOMETRY_SEGMENTS);
    this.materials = this.createMaterials();
    this.sphere = new THREE.Mesh(this.geometry, this.materials);
    this.add(this.sphere);

    this.clouds = new Clouds(ctx, this.radius * CLOUD_RADIUS_RATIO);
    this.atmosphere = new Atmosphere(ctx);
    this.atmosphereRing = new AtmosphereRing(ctx);
    this.glow = new Glow(ctx);
    this.add(this.clouds, this.atmosphere, this.atmosphereRing, this.glow);

    this.createControls();
  }

  /** Water hue jittered around the base ocean colour. */
  randomWaterColor(): THREE.Color {
    return randomWaterColor(this.worldGenerator.rng);
  }

  get rotate(): boolean {
    return this.params.rotate;
  }

  private createMaterials(): THREE.MeshStandardMaterial[] {
    const materials: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < CUBE_FACES; i += 1) {
      materials.push(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(0xffffff),
          wireframe: this.params.wireframe,
          roughness: this.params.roughness,
          metalness: this.params.metalness,
          normalScale: this.normalScaleV2,
          bumpScale: this.params.bumpScale,
          displacementScale: this.params.displacementScale,
        })
      );
    }
    return materials;
  }

  // ---------------------------------------------------------------- generate

  /**
   * Rolls a fresh world and queues every bake.
   *
   * Parameter selection lives in `WorldGenerator`; this method only applies the
   * result and schedules the GPU work.
   */
  render(): void {
    const world = this.worldGenerator.generate(this.lastSeed);
    this.applyWorld(world);
    this.queueBakes();
  }

  private get lastSeed(): string {
    return this.ctx.seed ?? 'planet';
  }

  /** Schedules every cube-face bake for the current parameters. */
  private queueBakes(): void {
    this.clouds.resolution = this.resolution;
    this.updateNormalScaleForRes(this.resolution);

    this.biome.generateTexture({ waterLevel: this.params.waterLevel });

    this.heightMap.render({ seed: this.seedValue, resolution: this.resolution, ...this.heightNoise });
    this.bakeColourMaps();

    this.moistureMap.render({
      seed: this.seedValue * this.seedValue,
      resolution: this.resolution,
      ...this.moistureNoise,
    });

    this.normalMap.render({
      resolution: this.resolution,
      waterLevel: this.params.waterLevel,
      heightMaps: this.heightMaps,
      textureMaps: this.textureMaps,
    });

    this.clouds.render({ waterLevel: this.params.waterLevel });

    this.ctx.renderQueue.addCallback(() => this.updateMaterial());
  }

  /** Texture + roughness bakes that depend on the height field. */
  private bakeColourMaps(): void {
    this.textureMap.render({
      resolution: this.resolution,
      heightMaps: this.heightMaps,
      moistureMaps: this.moistureMaps,
      biomeMap: this.biome.texture,
      waterLevel: this.params.waterLevel,
      waterColor: this.params.waterColor,
    });

    this.roughnessMap.render({
      seed: this.seedValue,
      resolution: this.resolution,
      heightMaps: this.heightMaps,
      waterLevel: this.params.waterLevel,
    });
  }

  // ----------------------------------------------------------------- rebakes

  /** Re-bakes everything downstream of the height field (GUI noise tweaks). */
  reRenderHeight(): void {
    this.heightMap.render({ seed: this.seedValue, resolution: this.resolution, ...this.heightNoise });
    this.ctx.renderQueue.addCallback(() => {
      this.bakeColourMaps();
      this.normalMap.render({
        resolution: this.resolution,
        waterLevel: this.params.waterLevel,
        heightMaps: this.heightMaps,
        textureMaps: this.textureMaps,
      });
      this.ctx.renderQueue.addCallback(() => this.updateMaterial());
    });
  }

  reRenderMoisture(): void {
    this.moistureMap.render({
      seed: this.seedValue * this.seedValue,
      resolution: this.resolution,
      ...this.moistureNoise,
    });
    this.ctx.renderQueue.addCallback(() => {
      this.textureMap.render({
        resolution: this.resolution,
        heightMaps: this.heightMaps,
        moistureMaps: this.moistureMaps,
        biomeMap: this.biome.texture,
        waterLevel: this.params.waterLevel,
        waterColor: this.params.waterColor,
      });
      this.ctx.renderQueue.addCallback(() => this.updateMaterial());
    });
  }

  /** Re-bake only the colour map (water level / water colour changes). */
  updateTexture(): void {
    this.textureMap.render({
      resolution: this.resolution,
      heightMaps: this.heightMaps,
      moistureMaps: this.moistureMaps,
      biomeMap: this.biome.texture,
      waterLevel: this.params.waterLevel,
      waterColor: this.params.waterColor,
    });
    this.updateMaterial();
  }

  // ---------------------------------------------------------------- material

  updateMaterial(): void {
    this.normalScaleV2.set(this.params.normalScale, this.params.normalScale);

    for (let i = 0; i < CUBE_FACES; i += 1) {
      const material = this.materials[i];
      material.wireframe = this.params.wireframe;
      material.roughness = this.params.roughness;
      material.metalness = this.params.metalness;
      material.normalScale = this.normalScaleV2;
      material.bumpScale = this.params.bumpScale;
      material.displacementScale = this.params.displacementScale;

      material.map = null;
      material.normalMap = null;
      material.roughnessMap = null;
      material.metalnessMap = null;
      material.displacementMap = null;
      material.bumpMap = null;

      switch (this.params.displayMap) {
        case 'textureMap':
          material.map = this.textureMaps[i];
          material.normalMap = this.normalMaps[i];
          material.roughnessMap = this.roughnessMaps[i];
          material.metalnessMap = this.roughnessMaps[i];
          material.displacementMap = this.heightMaps[i];
          material.bumpMap = this.heightMaps[i];
          break;
        case 'heightMap':
          material.map = this.heightMaps[i];
          break;
        case 'moistureMap':
          material.map = this.moistureMaps[i];
          break;
        case 'normalMap':
          material.map = this.normalMaps[i];
          break;
        case 'roughnessMap':
          material.map = this.roughnessMaps[i];
          break;
        default:
          break;
      }

      material.needsUpdate = true;
    }
  }

  updateNormalScaleForRes(value: number): void {
    const scale = normalScaleForResolution(value);
    if (scale !== undefined) {
      this.params.normalScale = scale;
    }
  }

  // -------------------------------------------------------------- controls

  /** Rebuilds the "Planet" panel: display options and the noise sub-folders. */
  createControls(): void {
    const gui = this.ctx.gui;
    if (!gui) return;

    const folder = gui.addFolder('Planet');
    folder.open();

    folder.add(this.params, 'visible').onChange((value: boolean) => {
      this.sphere.visible = value;
    });
    folder.add(this.params, 'rotate');
    folder.add(this.params, 'rotationSpeed', -0.01, 0.01);

    folder.add(this.params, 'wireframe').onChange(() => this.updateMaterial());
    folder
      .add(this.params, 'waterLevel', 0, 1.0)
      .listen()
      .onChange(() => this.updateTexture());
    // `addColor` needs a `{ color: '#rrggbb' }` accessor. Passing a fresh
    // literal made lil-gui write the hex string into the literal, so the water
    // colour never changed (the panel looked alive but did nothing).
    folder
      .addColor(new ColorGUIHelper(this.params, 'waterColor'), 'color')
      .listen()
      .onChange(() => this.updateTexture());

    for (const field of ['roughness', 'metalness', 'bumpScale'] as const) {
      folder
        .add(this.params, field, 0.0, 1.0)
        .listen()
        .onChange(() => this.updateMaterial());
    }
    folder
      .add(this.params, 'displacementScale', 0.0, 200.0)
      .listen()
      .onChange(() => this.updateMaterial());
    folder
      .add(this.params, 'normalScale', -6.0, 6.0)
      .listen()
      .onChange(() => this.updateMaterial());

    folder
      .add(this.params, 'displayMap', ['textureMap', 'heightMap', 'moistureMap', 'normalMap', 'roughnessMap'])
      .onChange(() => this.updateMaterial());

    folder.add(this.params, 'showBiomeMap').onChange((value: boolean) => {
      this.biome.visibleCanvas(value);
    });

    const noiseTypes = NOISE_TYPES;
    const heightFolder = folder.addFolder('Height Noise');
    heightFolder
      .add(this.heightNoise, 'ridgesType', noiseTypes)
      .name('type')
      .onChange(() => this.reRenderHeight());
    for (const field of ['res1', 'res2', 'resMix'] as const) {
      heightFolder
        .add(this.heightNoise, field, 0.01, 25.0)
        .name(field)
        .onChange(() => this.reRenderHeight());
    }
    heightFolder
      .add(this.heightNoise, 'mixScale', 0.1, 5.0)
      .name('mixScale')
      .onChange(() => this.reRenderHeight());

    const moistureFolder = folder.addFolder('Moisture Noise');
    moistureFolder
      .add(this.moistureNoise, 'ridgesType', noiseTypes)
      .name('type')
      .onChange(() => this.reRenderMoisture());
    for (const field of ['res1', 'res2', 'resMix'] as const) {
      moistureFolder
        .add(this.moistureNoise, field, 0.01, 25.0)
        .name(field)
        .onChange(() => this.reRenderMoisture());
    }
    moistureFolder
      .add(this.moistureNoise, 'mixScale', 0.1, 5.0)
      .name('mixScale')
      .onChange(() => this.reRenderMoisture());
  }

  // ------------------------------------------------------------- animation

  update(): void {
    if (this.params.rotate) {
      this.sphere.rotation.y += this.params.rotationSpeed;
      this.clouds.update();
    }

    this.atmosphere.update();
    this.atmosphereRing.update();
    this.glow.update();
  }

  /** Apply a freshly generated world from `WorldGenerator`. */
  applyWorld(world: WorldParams): void {
    Object.assign(this.params, world.planet);
    this.heightNoise = { ...world.heightNoise };
    this.moistureNoise = { ...world.moistureNoise };
    this.seed = world.seedValue;
    this.seedValue = world.seedValue;

    this.atmosphere.applyParams(world.atmosphere);
    this.clouds.applyWorld(world.clouds);
    this.updateMaterial();
  }
}
