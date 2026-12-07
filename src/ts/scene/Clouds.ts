import * as THREE from 'three';

import { CLOUD_DEFAULTS, CLOUD_RADIUS } from '../config/appearance';
import type { Rng } from '../core/Rng';
import ColorGUIHelper from '../utils/ColorGUIHelper';
import type RenderQueue from '../core/RenderQueue';
import type { BakeTarget } from '../core/host/CanvasSurface';
import { createSphereGeometry } from './sphereGeometry';
import type { Controller, Folder } from '../ui/gui';
import CloudEnvMap from '../tools/CloudEnvMap';

export interface CloudsContext {
  renderer: BakeTarget;
  renderQueue: RenderQueue;
  rng: Rng;
  gui?: { addFolder(name: string): Folder };
}

export interface CloudsRenderProps {
  waterLevel?: number;
}

const CUBE_FACES = 6;
const GEOMETRY_SEGMENTS = 64;

/** Volumetric-looking cloud shell rendered on a slightly larger sphere. */
export default class Clouds extends THREE.Object3D {
  radius: number;
  resolution = 1024;
  seed = 0;

  readonly params = {
    ...CLOUD_DEFAULTS,
    color: new THREE.Color(CLOUD_DEFAULTS.color),
  };

  readonly cloudMap: CloudEnvMap;
  readonly cloudMaps: THREE.Texture[];
  readonly materials: THREE.MeshStandardMaterial[] = [];
  readonly geometry: THREE.BufferGeometry;
  readonly sphere: THREE.Mesh;

  private readonly rng: Rng;

  constructor(ctx: CloudsContext, radius = CLOUD_RADIUS) {
    super();

    this.rng = ctx.rng.fork('clouds');
    this.radius = radius;

    this.cloudMap = new CloudEnvMap(ctx.renderer, ctx.renderQueue);
    this.cloudMaps = this.cloudMap.maps;

    for (let i = 0; i < CUBE_FACES; i += 1) {
      this.materials.push(
        new THREE.MeshStandardMaterial({
          color: this.params.color,
          transparent: true,
          depthWrite: false,
          roughness: this.params.roughness,
          metalness: this.params.metalness,
          opacity: this.params.opacity,
          bumpScale: this.params.bumpScale,
        })
      );
    }

    this.geometry = createSphereGeometry(this.radius, GEOMETRY_SEGMENTS);
    this.sphere = new THREE.Mesh(this.geometry, this.materials);
    this.add(this.sphere);

    this.createControls(ctx);
  }

  private createControls(ctx: CloudsContext): void {
    const folder = ctx.gui?.addFolder('Clouds');
    if (!folder) return;

    folder.add(this.params, 'visible').onChange((value: boolean) => {
      this.sphere.visible = value;
    });

    folder.add(this.params, 'rotate');
    folder.add(this.params, 'rotationSpeed', -0.02, 0.02);

    for (const field of ['opacity', 'roughness', 'bumpScale'] as const) {
      folder
        .add(this.params, field, 0.0, 1.0)
        .step(0.001)
        .listen()
        .onChange(() => this.updateMaterial());
    }

    folder
      // See `ColorGUIHelper`: a literal here silently swallows the edit.
      .addColor(new ColorGUIHelper(this.params, 'color'), 'color')
      .listen()
      .onChange(() => this.updateMaterial());
  }

  update(): void {
    if (this.params.rotate) {
      this.rotation.y += this.params.rotationSpeed;
      this.rotation.z += 0.0001;
    }
  }

  /** Rolls cloud density and queues the cube-face bakes. */
  render(_props: CloudsRenderProps = {}): void {
    this.seed = this.rng.range(0, 1000);
    this.updateMaterial();

    this.cloudMap.render({
      seed: this.seed,
      resolution: this.resolution,
      res1: this.rng.range(0.1, 1.0),
      res2: this.rng.range(0.1, 1.0),
      resMix: this.rng.range(0.1, 1.0),
      mixScale: this.rng.range(0.1, 1.0),
    });
  }

  updateMaterial(): void {
    for (let i = 0; i < CUBE_FACES; i += 1) {
      const material = this.materials[i];
      material.roughness = this.params.roughness;
      material.metalness = this.params.metalness;
      material.opacity = this.params.opacity;
      material.bumpScale = this.params.bumpScale;
      material.color = this.params.color;
      material.map = this.cloudMaps[i];
      material.alphaMap = this.cloudMaps[i];
      material.bumpMap = this.cloudMaps[i];
      material.needsUpdate = true;
    }
  }

  randomizeColor(): void {
    this.params.color.setRGB(this.rng.range(0.5, 1.0), this.rng.range(0.5, 1.0), this.rng.range(0.5, 1.0));
    this.updateMaterial();
  }

  randomize(): void {
    this.params.opacity = this.rng.range(0.25, 1.0);
    this.randomizeColor();
  }

  /** Adopt cloud parameters rolled by `WorldGenerator`. */
  applyWorld(values: { opacity: number; color: THREE.Color }): void {
    this.params.opacity = values.opacity;
    this.params.color.copy(values.color);
    this.updateMaterial();
  }
}
