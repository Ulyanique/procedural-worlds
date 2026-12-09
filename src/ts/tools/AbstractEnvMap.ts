import * as THREE from 'three';

import type RenderQueue from '../core/RenderQueue';
import type { BakeTarget } from '../core/host/CanvasSurface';

const DEFAULT_TEX_RESOLUTION = 1024;
export const CUBE_FACES = 6;

export interface EnvMapRenderProps {
  resolution: number;
  [key: string]: unknown;
}

/**
 * Base class for the procedural cube maps (height, moisture, colour, normal,
 * roughness, clouds, nebula).
 *
 * Six render targets with one orthographic quad each; `render()` queues one bake
 * per face so the main thread stays responsive. Subclasses only supply
 * shaders/uniforms via `setupMaterials()` and `updateMaterials()`.
 *
 * `renderer` and `renderQueue` are injected — the class no longer reads
 * `window.renderer`.
 */
export default class AbstractEnvMap {
  readonly materials: THREE.ShaderMaterial[] = [];
  readonly maps: THREE.Texture[] = [];
  readonly textures: THREE.WebGLRenderTarget[] = [];
  readonly textureCameras: THREE.OrthographicCamera[] = [];
  readonly textureScenes: THREE.Scene[] = [];
  readonly planes: THREE.Mesh[] = [];
  readonly geometries: THREE.BufferGeometry[] = [];

  constructor(
    protected readonly renderer: BakeTarget,
    protected readonly renderQueue: RenderQueue,
    resolution: number = DEFAULT_TEX_RESOLUTION
  ) {
    this.setupMaterials();

    for (let i = 0; i < CUBE_FACES; i += 1) {
      this.textures.push(
        new THREE.WebGLRenderTarget(resolution, resolution, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
        })
      );

      const half = resolution / 2;
      const camera = new THREE.OrthographicCamera(-half, half, half, -half, -100, 100);
      camera.position.z = 10;
      this.textureCameras.push(camera);

      const scene = new THREE.Scene();
      this.textureScenes.push(scene);

      const geometry = new THREE.PlaneGeometry(1, 1);
      this.geometries.push(geometry);

      const plane = new THREE.Mesh(geometry, this.materials[i]);
      plane.position.z = -10;
      this.planes.push(plane);
      scene.add(plane);

      this.maps.push(this.textures[i].texture);
    }
  }

  /** Toggle plane visibility (debug aid; historically a no-op typo). */
  visible(isVisible: boolean): void {
    for (let i = 0; i < CUBE_FACES; i += 1) {
      this.planes[i].visible = isVisible;
    }
  }

  /** Implemented by subclasses; builds the six face materials. */
  protected setupMaterials(): void {
    throw new Error('setupMaterials() must be implemented by an EnvMap subclass');
  }

  /** Implemented by subclasses; pushes props into the uniform block. */
  updateMaterials(_props: EnvMapRenderProps): void {
    // Abstract
  }

  render(props: EnvMapRenderProps): void {
    this.updateMaterials(props);

    const { resolution } = props;
    for (let i = 0; i < CUBE_FACES; i += 1) {
      this.renderQueue.addAction(() => this.bakeFace(i, resolution));
    }
  }

  private bakeFace(index: number, resolution: number): void {
    const target = this.textures[index];
    target.setSize(resolution, resolution);

    const camera = this.textureCameras[index];
    camera.left = -resolution / 2;
    camera.right = resolution / 2;
    camera.top = resolution / 2;
    camera.bottom = -resolution / 2;
    camera.updateProjectionMatrix();

    this.geometries[index].dispose();
    this.geometries[index] = new THREE.PlaneGeometry(resolution, resolution);
    this.planes[index].geometry = this.geometries[index];

    this.renderer.setRenderTarget(target);
    this.renderer.clear();
    this.renderer.render(this.textureScenes[index], camera);
    this.renderer.setRenderTarget(null);
  }
}
