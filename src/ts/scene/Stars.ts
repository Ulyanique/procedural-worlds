import * as THREE from 'three';

import { STARS_DEFAULTS } from '../config/appearance';
import type { Rng } from '../core/Rng';
import type { Folder } from '../ui/gui';
import { createSphereGeometry } from './sphereGeometry';

import vertShader from '!raw-loader!../shaders/stars.vert';
import fragShader from '!raw-loader!../shaders/stars.frag';

const CUBE_FACES = 6;
const GEOMETRY_SEGMENTS = 32;
/** Offset between per-face seeds so neighbouring faces never line up. */
const FACE_SEED_STRIDE = 73.137;

export interface StarsContext {
  rng: Rng;
  gui?: { addFolder(name: string): Folder };
}

/**
 * Star field skybox.
 *
 * The per-face seed was previously generated with `Math.random()`, so the sky
 * was the one thing a shared `?seed=` could not reproduce. It now comes from
 * the seeded RNG.
 */
export default class Stars extends THREE.Object3D {
  radius: number;
  time = 0.0;
  timeSpeed = 0.005;
  seed = 0;

  readonly params = { ...STARS_DEFAULTS };
  readonly materials: THREE.ShaderMaterial[] = [];
  readonly geometry: THREE.BufferGeometry;
  readonly sphere: THREE.Mesh;

  private readonly rng: Rng;

  constructor(ctx: StarsContext) {
    super();

    this.rng = ctx.rng.fork('stars');
    this.radius = this.params.radius;

    for (let i = 0; i < CUBE_FACES; i += 1) {
      this.materials.push(
        new THREE.ShaderMaterial({
          uniforms: {
            seed: { value: i * FACE_SEED_STRIDE },
            time: { value: 0.0 },
          },
          vertexShader: vertShader,
          fragmentShader: fragShader,
          transparent: true,
          depthWrite: false,
          side: THREE.BackSide,
        })
      );
    }

    this.geometry = createSphereGeometry(this.radius, GEOMETRY_SEGMENTS);
    this.sphere = new THREE.Mesh(this.geometry, this.materials);
    this.add(this.sphere);

    this.createControls(ctx);
  }

  private createControls(ctx: StarsContext): void {
    const folder = ctx.gui?.addFolder('Stars');
    if (!folder) return;

    folder.add(this.params, 'visible').onChange((value: boolean) => {
      this.sphere.visible = value;
    });
    folder.add(this.params, 'rotate');
    folder.add(this.params, 'rotationSpeed', -0.01, 0.01);
  }

  update(): void {
    if (this.params.rotate) {
      this.rotation.y += this.params.rotationSpeed;
    }
    this.time += this.timeSpeed;
    for (let i = 0; i < CUBE_FACES; i += 1) {
      this.materials[i].uniforms.time.value = this.time;
    }
  }

  /** Re-seeds the star pattern for the current world (deterministic). */
  render(_props: Record<string, unknown> = {}): void {
    this.seed = this.rng.range(0, 1000);
    for (let i = 0; i < CUBE_FACES; i += 1) {
      this.materials[i].uniforms.seed.value = this.seed + i * FACE_SEED_STRIDE;
    }
  }
}
