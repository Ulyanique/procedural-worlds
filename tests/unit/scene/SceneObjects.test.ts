import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';

import Atmosphere from '@/scene/Atmosphere';
import AtmosphereRing from '@/scene/AtmosphereRing';
import Glow from '@/scene/Glow';
import Nebula from '@/scene/Nebula';
import Stars from '@/scene/Stars';
import Sun from '@/scene/Sun';
import { installAppGlobals } from '../../helpers/globals';
import type {
  AtmosphereInternals,
  AtmosphereRingInternals,
  GlowInternals,
  NebulaInternals,
  StarsInternals,
  SunInternals,
} from '../../helpers/types';

function createGuiStub() {
  const controller: () => Record<string, unknown> = () => controllerRef;
  const controllerRef: Record<string, unknown> = {
    onChange: controller,
    listen: controller,
    name: controller,
    step: controller,
    min: controller,
    max: controller,
  };
  const folder: Record<string, unknown> = {};
  folder.add = controller;
  folder.addColor = controller;
  folder.addFolder = () => folder;
  folder.open = () => folder;
  folder.close = () => folder;
  return folder;
}

describe('scene shells', () => {
  beforeEach(() => {
    installAppGlobals({ seed: 'shell-seed' });
    (window as unknown as { gui: unknown }).gui = createGuiStub();
  });

  describe('Atmosphere', () => {
    it('randomises scattering coefficients within their tuning envelope', () => {
      const atmosphere = new Atmosphere() as unknown as AtmosphereInternals;

      for (let i = 0; i < 25; i += 1) {
        atmosphere.randomize();
        expect(atmosphere.params.atmo1).toBeGreaterThanOrEqual(0);
        expect(atmosphere.params.atmo1).toBeLessThanOrEqual(1);
        expect(atmosphere.params.atmo2).toBeGreaterThanOrEqual(0);
        expect(atmosphere.params.atmo2).toBeLessThanOrEqual(1);
        // Floor of 0.3 keeps the limb scattering term visible.
        expect(atmosphere.params.atmo3).toBeGreaterThanOrEqual(0.3);
        expect(atmosphere.params.atmo3).toBeLessThanOrEqual(1.5);
        expect(atmosphere.params.atmo4).toBeGreaterThanOrEqual(0.2);
        expect(atmosphere.params.atmo4).toBeLessThanOrEqual(1);
      }
    });

    it('pushes randomised values into the shader uniforms', () => {
      const atmosphere = new Atmosphere() as unknown as AtmosphereInternals;
      atmosphere.randomize();
      atmosphere.updateMaterial();

      expect(atmosphere.material.uniforms.atmo1.value).toBeCloseTo(atmosphere.params.atmo1);
      expect(atmosphere.material.uniforms.alpha.value).toBeCloseTo(atmosphere.params.opacity);
      expect(atmosphere.material.uniforms.color.value).toBe(atmosphere.params.color);
    });

    it('advances animation time every update', () => {
      const atmosphere = new Atmosphere() as unknown as AtmosphereInternals;
      const start = atmosphere.time;
      atmosphere.update();
      expect(atmosphere.time).toBeCloseTo(start + atmosphere.params.speed);
      expect(atmosphere.material.uniforms.time.value).toBeCloseTo(atmosphere.time);
    });

    it('is deterministically randomised per seed', () => {
      const first = new Atmosphere() as unknown as AtmosphereInternals;
      first.randomize();
      const snapshot = { ...first.params, color: first.params.color.getHexString() };

      installAppGlobals({ seed: 'shell-seed' });
      const second = new Atmosphere() as unknown as AtmosphereInternals;
      second.randomize();
      expect({ ...second.params, color: second.params.color.getHexString() }).toEqual(snapshot);
    });
  });

  describe('AtmosphereRing', () => {
    it('tracks camera height in its shader', () => {
      const ring = new AtmosphereRing() as unknown as AtmosphereRingInternals;
      window.camera.position.set(0, 0, 5000);
      ring.update();
      expect(ring.material.uniforms.fCameraHeight.value).toBeCloseTo(5000);
    });

    it('recomputes scattering uniforms from parameters', () => {
      const ring = new AtmosphereRing() as unknown as AtmosphereRingInternals;
      ring.params.Kr = 0.004;
      ring.params.ESun = 25;
      ring.updateMaterial();

      expect(ring.material.uniforms.fKrESun.value).toBeCloseTo(0.1);
      expect(ring.material.uniforms.fKm4PI.value).toBeCloseTo(ring.params.Km * 4 * Math.PI);
      expect(ring.material.uniforms.fScale.value).toBeCloseTo(
        1 / (ring.params.outerRadius - ring.params.innerRadius)
      );
    });
  });

  describe('Glow', () => {
    it('keeps the view vector in sync with the camera', () => {
      const glow = new Glow() as unknown as GlowInternals;
      window.camera.position.set(10, 20, 30);
      glow.update();
      expect(glow.material.uniforms.viewVector.value.toArray()).toEqual([10, 20, 30]);
    });

    it('uses additive back-side blending', () => {
      const glow = new Glow() as unknown as GlowInternals;
      expect(glow.material.transparent).toBe(true);
      expect(glow.material.blending).toBe(THREE.AdditiveBlending);
      expect(glow.material.side).toBe(THREE.BackSide);
    });
  });

  describe('Nebula', () => {
    it('starts with a deterministic noise envelope', () => {
      const nebula = new Nebula() as unknown as NebulaInternals;
      for (const key of ['res1', 'res2', 'resMix', 'mixScale'] as const) {
        expect(nebula.params[key]).toBeGreaterThanOrEqual(1);
        expect(nebula.params[key]).toBeLessThanOrEqual(3);
      }
    });

    it('queues six cube-face bakes on render', () => {
      const globals = installAppGlobals({ seed: 'shell-seed' });
      const nebula = new Nebula() as unknown as NebulaInternals;
      nebula.render();
      expect((globals.renderQueue as unknown as { actions: unknown[] }).actions).toHaveLength(6);
      globals.flush();
      expect(nebula.seed).toBeGreaterThanOrEqual(0);
      expect(nebula.seed).toBeLessThanOrEqual(1000);
    });

    it('rotates at the configured speed', () => {
      const nebula = new Nebula() as unknown as NebulaInternals;
      const start = nebula.rotation.y;
      nebula.update();
      expect(nebula.rotation.y).toBeCloseTo(start + nebula.params.rotationSpeed);
    });
  });

  describe('Stars', () => {
    it('exposes one material per cube face with distinct seeds', () => {
      const stars = new Stars() as unknown as StarsInternals;
      const seeds = stars.materials.map((material) => material.uniforms.seed.value);
      expect(new Set(seeds).size).toBe(6);
    });

    it('animates the time uniform on every material', () => {
      const stars = new Stars() as unknown as StarsInternals;
      const before = stars.materials[0].uniforms.time.value;
      stars.update();
      expect(stars.materials[0].uniforms.time.value).toBeCloseTo(before + 0.005);
      expect(stars.materials[5].uniforms.time.value).toBeCloseTo(before + 0.005);
    });

    // Known defect (fixed in PR 2): the star field is re-seeded with Math.random,
    // so `?seed=` shares do not reproduce the sky.
    it.fails('is reproducible from the seed string', () => {
      const first = new Stars() as unknown as StarsInternals;
      first.render({});
      const firstSeeds = first.materials.map((material) => material.uniforms.seed.value);

      const second = new Stars() as unknown as StarsInternals;
      second.render({});
      const secondSeeds = second.materials.map((material) => material.uniforms.seed.value);

      expect(secondSeeds).toEqual(firstSeeds);
    });
  });

  describe('Sun', () => {
    it('replaces the lens flare on every render', () => {
      const sun = new Sun() as unknown as SunInternals;
      sun.render();
      const firstFlare = sun.lensFlare;
      expect(sun.children).toContain(firstFlare);

      sun.render();
      expect(sun.lensFlare).not.toBe(firstFlare);
      expect(sun.children.filter((child) => child.type === 'Lensflare')).toHaveLength(1);
    });

    it('generates the sun texture used by the flare', () => {
      const sun = new Sun() as unknown as SunInternals;
      sun.render();
      expect(sun.sunTexture.texture).toBeInstanceOf(THREE.CanvasTexture);
      expect(sun.params.sunSize).toBeGreaterThanOrEqual(700);
      expect(sun.params.sunSize).toBeLessThanOrEqual(1200);
    });
  });
});
