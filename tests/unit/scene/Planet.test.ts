/**
 * Behavioural suite for the current `Planet` implementation.
 *
 * These tests pin down what the renderer *does* today (randomisation ranges,
 * seeded determinism, material wiring, resolution-dependent scale) so the
 * decomposition in PR 2 can be verified as behaviour-preserving.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Planet from '@/scene/Planet';
import { CLOUD_RADIUS_RATIO } from '@/config/planet';
import type { PlanetInternals } from '../../helpers/types';
import { createSceneFixture, type RecordingGui, type SceneFixture } from '../../helpers/scene';

describe('Planet', () => {
  let fixture: SceneFixture;
  let planet: Planet;

  beforeEach(() => {
    fixture = createSceneFixture('Ezrohzo Esogam');
    planet = new Planet(fixture.context);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds the inner sphere from six cube-face materials', () => {
    expect(planet.materials).toHaveLength(6);
    expect(planet.sphere.material).toBe(planet.materials);
    // Cube faces are normalised onto a sphere of the configured radius.
    const position = planet.geometry.attributes.position;
    for (let i = 0; i < position.count; i += 337) {
      const v = new THREE.Vector3().fromBufferAttribute(position as THREE.BufferAttribute, i);
      expect(v.length()).toBeCloseTo(planet.radius, 0);
    }
  });

  it('exposes the documented default parameters', () => {
    expect(planet.params.waterLevel).toBeCloseTo(0.2);
    expect(planet.params.rotationSpeed).toBeCloseTo(0.0005);
    expect(planet.params.displacementScale).toBeCloseTo(60);
    expect(planet.resolution).toBe(1024);
  });

  it('randomises water level inside the documented band [0.1, 0.5]', () => {
    for (let i = 0; i < 20; i += 1) {
      planet.render();
      fixture.flush();
      expect(planet.params.waterLevel).toBeGreaterThanOrEqual(0.1);
      expect(planet.params.waterLevel).toBeLessThanOrEqual(0.5);
      expect(planet.seed).toBeGreaterThanOrEqual(0);
      expect(planet.seed).toBeLessThanOrEqual(1000);
    }
  });

  it('is deterministic for a given seed string', () => {
    planet.render();
    fixture.flush();
    const first = {
      seed: planet.seed,
      waterLevel: planet.params.waterLevel,
      waterColor: planet.params.waterColor.getHexString(),
    };

    const twinFixture = createSceneFixture('Ezrohzo Esogam');
    const twin = new Planet(twinFixture.context);
    twin.render();
    fixture.flush();

    expect({
      seed: twin.seed,
      waterLevel: twin.params.waterLevel,
      waterColor: twin.params.waterColor.getHexString(),
    }).toEqual(first);
  });

  it('maps every mesh face to a full PBR texture set in textureMap mode', () => {
    planet.render();
    fixture.flush();

    for (let i = 0; i < 6; i += 1) {
      const material = planet.materials[i];
      expect(material.map).toBe(planet.textureMaps[i]);
      expect(material.normalMap).toBe(planet.normalMaps[i]);
      expect(material.roughnessMap).toBe(planet.roughnessMaps[i]);
      expect(material.displacementMap).toBe(planet.heightMaps[i]);
    }
  });

  it('shows only the selected channel when displayMap changes', () => {
    planet.render();
    fixture.flush();

    planet.params.displayMap = 'heightMap';
    planet.updateMaterial();

    for (let i = 0; i < 6; i += 1) {
      expect(planet.materials[i].map).toBe(planet.heightMaps[i]);
      expect(planet.materials[i].normalMap).toBeNull();
    }
  });

  it('derives normal scale from the render resolution', () => {
    const cases: Array<[number, number]> = [
      [256, 0.25],
      [512, 0.5],
      [1024, 1.0],
      [2048, 1.5],
      [4096, 3.0],
    ];
    for (const [resolution, expected] of cases) {
      planet.updateNormalScaleForRes(resolution);
      expect(planet.params.normalScale).toBeCloseTo(expected);
    }
  });

  it('rotates only when rotation is enabled', () => {
    const initial = planet.sphere.rotation.y;
    planet.params.rotate = false;
    planet.update();
    expect(planet.sphere.rotation.y).toBe(initial);

    planet.params.rotate = true;
    planet.update();
    expect(planet.sphere.rotation.y).toBeCloseTo(initial + planet.params.rotationSpeed);
  });

  it('places the cloud shell outside the surface', () => {
    expect(planet.clouds.radius).toBeCloseTo(planet.radius * CLOUD_RADIUS_RATIO);
  });

  it('applies a generated world to params, noise fields and the shells', () => {
    const world = fixture.worldGenerator.generate('applicable');

    planet.applyWorld(world);

    expect(planet.seed).toBe(world.seedValue);
    expect(planet.seedValue).toBe(world.seedValue);
    expect(planet.params.waterLevel).toBeCloseTo(world.planet.waterLevel);
    expect(planet.heightNoise).toEqual(world.heightNoise);
    expect(planet.moistureNoise).toEqual(world.moistureNoise);
    expect(planet.clouds.params.opacity).toBeCloseTo(world.clouds.opacity);
    expect(planet.atmosphere.params.color.getHex()).toBe(world.atmosphere.color);
  });

  it('derives the water colour from the world generator stream', () => {
    const twin = new Planet(createSceneFixture('Ezrohzo Esogam').context);

    expect(planet.randomWaterColor().getHexString()).toBe(twin.randomWaterColor().getHexString());
  });

  it('exposes the rotation flag for the GUI', () => {
    planet.params.rotate = true;
    expect(planet.rotate).toBe(true);

    planet.params.rotate = false;
    expect(planet.rotate).toBe(false);
  });
});

describe('Planet GUI panel', () => {
  let fixture: SceneFixture;
  let gui: RecordingGui;
  let planet: Planet;

  beforeEach(() => {
    fixture = createSceneFixture('gui-seed');
    gui = fixture.gui as RecordingGui;
    planet = new Planet(fixture.context);
  });

  const folder = (path: string) => {
    const found = gui.byPath.get(path);
    if (!found) throw new Error(`Missing GUI folder: ${path}`);
    return found;
  };

  it('rebuilds the Planet folder with every documented control', () => {
    // A decomposition without this folder shipped once; the panel vanished
    // from the UI while all unit tests stayed green.
    expect(gui.folders).toContain('Planet');

    expect(Object.keys(folder('Planet').controllers).sort()).toEqual(
      [
        'displayMap',
        'metalness',
        'normalScale',
        'rotate',
        'rotationSpeed',
        'roughness',
        'showBiomeMap',
        'visible',
        'waterLevel',
        'wireframe',
        'displacementScale',
        'bumpScale',
        'color',
      ].sort()
    );
  });

  it('offers the five display maps plus the two noise sub-folders', () => {
    expect(folder('Planet').folders).toEqual(['Height Noise', 'Moisture Noise']);
    expect(Object.keys(folder('Planet/Height Noise').controllers).sort()).toEqual([
      'mixScale',
      'res1',
      'res2',
      'resMix',
      'ridgesType',
    ]);
    expect(Object.keys(folder('Planet/Moisture Noise').controllers).sort()).toEqual([
      'mixScale',
      'res1',
      'res2',
      'resMix',
      'ridgesType',
    ]);
  });

  it('toggles sphere visibility from the panel', () => {
    folder('Planet').controllers.visible.trigger(false);
    expect(planet.sphere.visible).toBe(false);

    folder('Planet').controllers.visible.trigger(true);
    expect(planet.sphere.visible).toBe(true);
  });

  it('re-bakes the colour map when the water level or colour changes', () => {
    const render = vi.spyOn(planet.textureMap, 'render');

    folder('Planet').controllers.waterLevel.trigger(0.33);
    folder('Planet').controllers.color.trigger('#123456');

    expect(render).toHaveBeenCalledTimes(2);
    expect(planet.materials[0].map).toBe(planet.textureMaps[0]);
  });

  it('re-bakes the height field and everything downstream of it', () => {
    const height = vi.spyOn(planet.heightMap, 'render');
    const colour = vi.spyOn(planet.textureMap, 'render');
    const roughness = vi.spyOn(planet.roughnessMap, 'render');
    const normal = vi.spyOn(planet.normalMap, 'render');

    folder('Planet/Height Noise').controllers.res1.trigger(2);
    fixture.flush();

    expect(height).toHaveBeenCalledTimes(1);
    // Downstream of the height field: colour + roughness + normals.
    expect(colour).toHaveBeenCalledTimes(1);
    expect(roughness).toHaveBeenCalledTimes(1);
    expect(normal).toHaveBeenCalledTimes(1);
    expect(planet.heightNoise.res1).toBe(2);
  });

  it('re-bakes the moisture field and the colour map', () => {
    const moisture = vi.spyOn(planet.moistureMap, 'render');
    const colour = vi.spyOn(planet.textureMap, 'render');

    folder('Planet/Moisture Noise').controllers.ridgesType.trigger(2);
    fixture.flush();

    expect(moisture).toHaveBeenCalledTimes(1);
    expect(colour).toHaveBeenCalledTimes(1);
  });

  it('switches the displayed map from the panel', () => {
    planet.render();
    fixture.flush();

    folder('Planet').controllers.displayMap.trigger('roughnessMap');

    expect(planet.params.displayMap).toBe('roughnessMap');
    expect(planet.materials[0].map).toBe(planet.roughnessMaps[0]);
  });

  it('shows and hides the biome canvas', () => {
    const visibleCanvas = vi.spyOn(planet.biome, 'visibleCanvas');

    folder('Planet').controllers.showBiomeMap.trigger(true);

    expect(visibleCanvas).toHaveBeenCalledWith(true);
  });

  it('updates PBR scalars without a rebake', () => {
    const render = vi.spyOn(planet.textureMap, 'render');

    for (const property of ['roughness', 'metalness', 'bumpScale', 'displacementScale', 'normalScale']) {
      folder('Planet').controllers[property].trigger(0.5);
    }

    expect(render).not.toHaveBeenCalled();
    expect(planet.materials[0].roughness).toBeCloseTo(planet.params.roughness);
    expect(planet.materials[0].displacementScale).toBeCloseTo(planet.params.displacementScale);
    expect(planet.materials[0].normalScale?.x).toBeCloseTo(planet.params.normalScale);
  });

  it('skips the panel when no GUI is injected', () => {
    const headless = createSceneFixture('no-gui');
    expect(() => new Planet({ ...headless.context, gui: undefined })).not.toThrow();
  });
});
