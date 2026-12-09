import * as THREE from 'three';

import { NEBULA_DEFAULTS } from '../config/appearance';
import type { Rng } from '../core/Rng';
import type RenderQueue from '../core/RenderQueue';
import type { BakeTarget } from '../core/host/CanvasSurface';
import type { Folder } from '../ui/gui';
import { createSphereGeometry } from './sphereGeometry';
import NebulaEnvMap from '../tools/NebulaEnvMap';
import NebulaTexture from '../tools/NebulaTexture';

export interface NebulaContext {
  renderer: BakeTarget;
  renderQueue: RenderQueue;
  rng: Rng;
  gui?: { addFolder(name: string): Folder };
}

const CUBE_FACES = 6;
const GEOMETRY_SEGMENTS = 64;

/** Full-sky nebula: a baked cube map on a large inverted sphere. */
export default class Nebula extends THREE.Object3D {
  resolution = 1024;
  radius: number;
  seed = 0;

  readonly params = {
    ...NEBULA_DEFAULTS,
    res1: 0,
    res2: 0,
    resMix: 0,
    mixScale: 0,
    showTextureMap: false,
  };

  readonly nebulaTexture: NebulaTexture;
  readonly skyMap: NebulaEnvMap;
  readonly skyMaps: THREE.Texture[];
  readonly materials: THREE.MeshBasicMaterial[] = [];
  readonly geometry: THREE.BufferGeometry;
  readonly sphere: THREE.Mesh;

  private readonly rng: Rng;

  constructor(ctx: NebulaContext) {
    super();

    this.rng = ctx.rng.fork('nebula');
    this.radius = this.params.radius;
    this.params.res1 = this.rng.range(1.0, 3.0);
    this.params.res2 = this.rng.range(1.0, 3.0);
    this.params.resMix = this.rng.range(1.0, 3.0);
    this.params.mixScale = this.rng.range(1.0, 3.0);

    this.nebulaTexture = new NebulaTexture(this.rng);
    this.skyMap = new NebulaEnvMap(ctx.renderer, ctx.renderQueue);
    this.skyMaps = this.skyMap.maps;

    for (let i = 0; i < CUBE_FACES; i += 1) {
      this.materials.push(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0xffffff),
          side: THREE.BackSide,
          transparent: true,
          opacity: this.params.opacity,
          wireframe: this.params.wireframe,
        })
      );
    }

    this.geometry = createSphereGeometry(this.radius, GEOMETRY_SEGMENTS);
    this.sphere = new THREE.Mesh(this.geometry, this.materials);
    this.add(this.sphere);

    this.createControls(ctx);
  }
  private createControls(ctx: NebulaContext): void {
    const nebulaFolder = ctx.gui?.addFolder('Nebula');
    if (!nebulaFolder) return;

    nebulaFolder.add(this.params, 'visible').onChange((value) => {
      this.sphere.visible = value;
    });

    nebulaFolder.add(this.params, 'rotate');
    nebulaFolder.add(this.params, 'rotationSpeed', -0.01, 0.01);

    nebulaFolder
      .add(this.params, 'opacity', 0.0, 1.0)
      .step(0.01)
      .listen()
      .onChange((value) => {
        this.updateMaterial();
      });

    nebulaFolder.add(this.params, 'wireframe').onChange((value) => {
      this.updateMaterial();
    });

    const nebulaFields = ['res1', 'res2', 'resMix', 'mixScale'];
    for (let i = 0; i < nebulaFields.length; ++i) {
      nebulaFolder
        .add(this.params, nebulaFields[i], 1.0, 3.0)
        .step(0.001)
        .listen()
        .onChange((value) => {
          this.updateMaterial();
        });
    }

    nebulaFolder.add(this.params, 'showTextureMap').onChange((value) => {
      if (this.nebulaTexture) {
        this.nebulaTexture.visibleCanvas(value);
      }
    });
  }

  update(): void {
    if (this.params.rotate) {
      this.rotation.y += this.params.rotationSpeed;
    }
  }

  generateTexture(): void {
    this.nebulaTexture.generateTexture({});
  }

  render(_props: Record<string, unknown> = {}): void {
    this.generateTexture();
    this.seed = this.rng.range(0, 1000);
    this.updateMaterial();

    this.skyMap.render({
      seed: this.seed,
      resolution: this.resolution,
      res1: this.params.res1,
      res2: this.params.res2,
      resMix: this.params.resMix,
      mixScale: this.params.mixScale,
      nebulaMap: this.nebulaTexture.texture,
    });
  }

  updateMaterial(): void {
    for (let i = 0; i < CUBE_FACES; i += 1) {
      const material = this.materials[i];
      material.map = this.skyMaps[i];
      material.opacity = this.params.opacity;
      material.wireframe = this.params.wireframe;
      material.needsUpdate = true;
    }
  }
}
