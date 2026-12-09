/**
 * The six `*EnvMap` classes share one base class. These tests pin the shared
 * contract (six render targets, one orthographic camera each, queued GPU work)
 * and the per-class uniforms the shaders depend on.
 */
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import CloudEnvMap from '@/tools/CloudEnvMap';
import NebulaEnvMap from '@/tools/NebulaEnvMap';
import NoiseEnvMap from '@/tools/NoiseEnvMap';
import NormalEnvMap from '@/tools/NormalEnvMap';
import RoughnessEnvMap from '@/tools/RoughnessEnvMap';
import TextureEnvMap from '@/tools/TextureEnvMap';
import { installAppGlobals, type AppGlobals } from '../../helpers/globals';
import type { EnvMapInternals } from '../../helpers/types';

describe('AbstractEnvMap contract', () => {
  let globals: AppGlobals;

  beforeEach(() => {
    globals = installAppGlobals();
  });

  const create = (Ctor: new (renderer: never, queue: never) => unknown) =>
    new (Ctor as unknown as new (r: unknown, q: unknown) => unknown)(
      globals.renderer,
      globals.renderQueue
    ) as unknown as EnvMapInternals;

  it.each([
    ['NoiseEnvMap', NoiseEnvMap],
    ['CloudEnvMap', CloudEnvMap],
    ['NebulaEnvMap', NebulaEnvMap],
    ['NormalEnvMap', NormalEnvMap],
    ['RoughnessEnvMap', RoughnessEnvMap],
    ['TextureEnvMap', TextureEnvMap],
  ])('%s owns six cube faces', (_name, Ctor) => {
    const envMap = create(Ctor as never);

    expect(envMap.materials).toHaveLength(6);
    expect(envMap.textures).toHaveLength(6);
    expect(envMap.textureCameras).toHaveLength(6);
    expect(envMap.textureScenes).toHaveLength(6);
    expect(envMap.maps).toHaveLength(6);

    for (const material of envMap.materials) {
      expect(material).toBeInstanceOf(THREE.ShaderMaterial);
      expect(material.depthWrite).toBe(false);
      expect(material.transparent).toBe(true);
    }
    for (const camera of envMap.textureCameras) {
      expect(camera).toBeInstanceOf(THREE.OrthographicCamera);
    }
  });

  it('queues one render action per face and resizes render targets', () => {
    const envMap = create(NoiseEnvMap);
    const setRenderTarget = vi.spyOn(globals.renderer, 'setRenderTarget');

    envMap.render({ seed: 1, resolution: 32, res1: 1, res2: 1, resMix: 1, mixScale: 1, ridgesType: 0 });

    expect((globals.renderQueue as unknown as { actions: unknown[] }).actions).toHaveLength(6);

    globals.flush();

    expect(setRenderTarget).toHaveBeenCalledTimes(12); // 6 target sets + 6 resets to null
    for (const target of envMap.textures) {
      expect(target.width).toBe(32);
      expect(target.height).toBe(32);
    }
  });

  it('does not leak plane geometries between renders', () => {
    const envMap = create(NoiseEnvMap);
    const props = { seed: 1, resolution: 16, res1: 1, res2: 1, resMix: 1, mixScale: 1, ridgesType: 0 };

    envMap.render(props);
    globals.flush();
    const disposeSpies = envMap.geometries.map((geometry) => vi.spyOn(geometry, 'dispose'));

    envMap.render(props);
    globals.flush();

    for (const spy of disposeSpies) {
      expect(spy).toHaveBeenCalled();
    }
  });

  it('forwards noise uniforms to every face material', () => {
    const envMap = create(NoiseEnvMap);
    envMap.updateMaterials({
      seed: 5,
      resolution: 64,
      res1: 0.1,
      res2: 0.2,
      resMix: 0.3,
      mixScale: 0.4,
      ridgesType: 2,
    });

    for (const material of envMap.materials) {
      const uniforms = material.uniforms;
      expect(uniforms.seed.value).toBe(5);
      expect(uniforms.resolution.value).toBe(64);
      expect(uniforms.ridgesType.value).toBe(2);
    }
    // Face index must remain unique per material, otherwise the cube looks identical on all sides.
    expect(envMap.materials.map((material) => material.uniforms.index.value)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('NormalEnvMap binds per-face height and colour maps', () => {
    const envMap = create(NormalEnvMap);
    const heightMaps = Array.from({ length: 6 }, () => new THREE.Texture());
    const textureMaps = Array.from({ length: 6 }, () => new THREE.Texture());

    envMap.updateMaterials({ resolution: 128, waterLevel: 0.4, heightMaps, textureMaps });

    envMap.materials.forEach((material, index) => {
      expect(material.uniforms.heightMap.value).toBe(heightMaps[index]);
      expect(material.uniforms.textureMap.value).toBe(textureMaps[index]);
      expect(material.uniforms.waterLevel.value).toBeCloseTo(0.4);
    });
  });

  it('TextureEnvMap binds the shared biome map and the water palette', () => {
    const envMap = create(TextureEnvMap);
    const biomeMap = new THREE.Texture();
    const waterColor = new THREE.Color(0.1, 0.2, 0.3);

    envMap.updateMaterials({
      resolution: 128,
      heightMaps: Array.from({ length: 6 }, () => new THREE.Texture()),
      moistureMaps: Array.from({ length: 6 }, () => new THREE.Texture()),
      biomeMap,
      waterLevel: 0.3,
      waterColor,
    });

    for (const material of envMap.materials) {
      expect(material.uniforms.biomeMap.value).toBe(biomeMap);
      expect(material.uniforms.waterColor.value).toBe(waterColor);
    }
  });

  it('NebulaEnvMap binds the nebula colour map', () => {
    const envMap = create(NebulaEnvMap);
    const nebulaMap = new THREE.Texture();
    envMap.updateMaterials({ seed: 1, resolution: 32, res1: 1, res2: 1, resMix: 1, mixScale: 1, nebulaMap });

    for (const material of envMap.materials) {
      expect(material.uniforms.nebulaMap.value).toBe(nebulaMap);
    }
  });

  it('visible() toggles the six bake planes (was a no-op typo)', () => {
    const envMap = create(NoiseEnvMap);

    envMap.visible(false);
    expect(envMap.planes.every((plane) => plane.visible === false)).toBe(true);

    envMap.visible(true);
    expect(envMap.planes.every((plane) => plane.visible === true)).toBe(true);
  });

  it('subclasses must provide setupMaterials()', () => {
    const AbstractEnvMap = (NoiseEnvMap as unknown as { __proto__: { prototype: object } }).__proto__;
    const prototype = AbstractEnvMap.prototype as { setupMaterials: () => void };

    expect(() => prototype.setupMaterials()).toThrow(/must be implemented/);
  });
});
