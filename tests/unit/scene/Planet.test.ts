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
import type { PlanetInternals } from '../../helpers/types';
import { createSceneFixture, type SceneFixture } from '../../helpers/scene';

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
});
