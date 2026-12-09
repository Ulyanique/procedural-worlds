import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import Atmosphere from '@/scene/Atmosphere';
import Clouds from '@/scene/Clouds';
import AtmosphereRing from '@/scene/AtmosphereRing';
import Glow from '@/scene/Glow';
import Nebula from '@/scene/Nebula';
import Stars from '@/scene/Stars';
import Sun from '@/scene/Sun';
import { createSceneFixture, type RecordingGui, type SceneFixture } from '../../helpers/scene';
import type {
  AtmosphereInternals,
  AtmosphereRingInternals,
  GlowInternals,
  NebulaInternals,
  StarsInternals,
  SunInternals,
} from '../../helpers/types';

describe('scene shells', () => {
  let fixture: SceneFixture;

  beforeEach(() => {
    fixture = createSceneFixture('shell-seed');
  });

  describe('Atmosphere', () => {
    it('randomises scattering coefficients within their tuning envelope', () => {
      const atmosphere = new Atmosphere(fixture.context);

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
      const atmosphere = new Atmosphere(fixture.context);
      atmosphere.randomize();
      atmosphere.updateMaterial();

      expect(atmosphere.material.uniforms.atmo1.value).toBeCloseTo(atmosphere.params.atmo1);
      expect(atmosphere.material.uniforms.alpha.value).toBeCloseTo(atmosphere.params.opacity);
      expect(atmosphere.material.uniforms.color.value).toBe(atmosphere.params.color);
    });

    it('advances animation time every update', () => {
      const atmosphere = new Atmosphere(fixture.context);
      const start = atmosphere.time;
      atmosphere.update();
      expect(atmosphere.time).toBeCloseTo(start + atmosphere.params.speed);
      expect(atmosphere.material.uniforms.time.value).toBeCloseTo(atmosphere.time);
    });

    it('is deterministically randomised per seed', () => {
      const first = new Atmosphere(fixture.context);
      first.randomize();
      const snapshot = { ...first.params, color: first.params.color.getHexString() };

      const second = new Atmosphere(createSceneFixture('shell-seed').context);
      second.randomize();
      expect({ ...second.params, color: second.params.color.getHexString() }).toEqual(snapshot);
    });
  });

  describe('AtmosphereRing', () => {
    it('tracks camera height in its shader', () => {
      const ring = new AtmosphereRing(fixture.context);
      fixture.camera.position.set(0, 0, 5000);
      ring.update();
      expect(ring.material.uniforms.fCameraHeight.value).toBeCloseTo(5000);
    });

    it('recomputes scattering uniforms from parameters', () => {
      const ring = new AtmosphereRing(fixture.context);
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
      const glow = new Glow(fixture.context);
      fixture.camera.position.set(10, 20, 30);
      glow.update();
      expect(glow.material.uniforms.viewVector.value.toArray()).toEqual([10, 20, 30]);
    });

    it('uses additive back-side blending', () => {
      const glow = new Glow(fixture.context);
      expect(glow.material.transparent).toBe(true);
      expect(glow.material.blending).toBe(THREE.AdditiveBlending);
      expect(glow.material.side).toBe(THREE.BackSide);
    });

    it('randomises glow/c/p inside their ranges and pushes them to uniforms', () => {
      const glow = new Glow(fixture.context);

      for (let i = 0; i < 20; i += 1) {
        glow.randomize();
        expect(glow.params.glow).toBeGreaterThanOrEqual(0.25);
        expect(glow.params.glow).toBeLessThanOrEqual(1);
        expect(glow.params.c).toBeGreaterThanOrEqual(0.4);
        expect(glow.params.c).toBeLessThanOrEqual(1);
        expect(glow.params.p).toBeGreaterThanOrEqual(0.4);
        expect(glow.params.p).toBeLessThanOrEqual(1);
      }

      expect(glow.material.uniforms.c.value).toBeCloseTo(glow.params.c);
      expect(glow.material.uniforms.p.value).toBeCloseTo(glow.params.p);
      expect(glow.material.uniforms.glowColor.value).toBe(glow.params.color);
    });

    it('is deterministically randomised per seed', () => {
      const first = new Glow(fixture.context);
      first.randomize();

      const second = new Glow(createSceneFixture('shell-seed').context);
      second.randomize();

      expect(second.material.uniforms.glowColor.value.getHexString()).toBe(
        first.material.uniforms.glowColor.value.getHexString()
      );
      expect(second.params.c).toBeCloseTo(first.params.c);
      expect(second.params.p).toBeCloseTo(first.params.p);
    });
  });

  describe('Nebula', () => {
    it('starts with a deterministic noise envelope', () => {
      const nebula = new Nebula(fixture.context);
      for (const key of ['res1', 'res2', 'resMix', 'mixScale'] as const) {
        expect(nebula.params[key]).toBeGreaterThanOrEqual(1);
        expect(nebula.params[key]).toBeLessThanOrEqual(3);
      }
    });

    it('queues six cube-face bakes on render', () => {
      const nebula = new Nebula(fixture.context);
      nebula.render();
      expect((fixture.renderQueue as unknown as { actions: unknown[] }).actions).toHaveLength(6);
      fixture.flush();
      expect(nebula.seed).toBeGreaterThanOrEqual(0);
      expect(nebula.seed).toBeLessThanOrEqual(1000);
    });

    it('rotates at the configured speed', () => {
      const nebula = new Nebula(fixture.context);
      const start = nebula.rotation.y;
      nebula.update();
      expect(nebula.rotation.y).toBeCloseTo(start + nebula.params.rotationSpeed);
    });
  });

  describe('Stars', () => {
    it('exposes one material per cube face with distinct seeds', () => {
      const stars = new Stars(fixture.context);
      const seeds = stars.materials.map((material) => material.uniforms.seed.value);
      expect(new Set(seeds).size).toBe(6);
    });

    it('animates the time uniform on every material', () => {
      const stars = new Stars(fixture.context);
      const before = stars.materials[0].uniforms.time.value;
      stars.update();
      expect(stars.materials[0].uniforms.time.value).toBeCloseTo(before + 0.005);
      expect(stars.materials[5].uniforms.time.value).toBeCloseTo(before + 0.005);
    });

    it('is reproducible from the seed string', () => {
      const first = new Stars(createSceneFixture('shell-seed').context);
      first.render({});
      const firstSeeds = first.materials.map((material) => material.uniforms.seed.value);

      const second = new Stars(createSceneFixture('shell-seed').context);
      second.render({});
      const secondSeeds = second.materials.map((material) => material.uniforms.seed.value);

      expect(secondSeeds).toEqual(firstSeeds);
    });
  });

  describe('Sun', () => {
    it('replaces the lens flare on every render', () => {
      const sun = new Sun(fixture.context);
      sun.render();
      const firstFlare = sun.lensFlare;
      expect(sun.children).toContain(firstFlare);

      sun.render();
      expect(sun.lensFlare).not.toBe(firstFlare);
      expect(sun.children.filter((child) => child.type === 'Lensflare')).toHaveLength(1);
    });

    it('generates the sun texture used by the flare', () => {
      const sun = new Sun(fixture.context);
      sun.render();
      expect(sun.sunTexture.texture).toBeInstanceOf(THREE.CanvasTexture);
      expect(sun.params.sunSize).toBeGreaterThanOrEqual(700);
      expect(sun.params.sunSize).toBeLessThanOrEqual(1200);
    });
  });

  describe('GUI panels', () => {
    let gui: RecordingGui;

    beforeEach(() => {
      gui = fixture.gui as RecordingGui;
    });

    const controllers = (path: string) => {
      const found = gui.byPath.get(path);
      if (!found) throw new Error(`Missing GUI folder: ${path}`);
      return found.controllers;
    };

    it('exposes a folder per shell', () => {
      new Atmosphere(fixture.context);
      new AtmosphereRing(fixture.context);
      new Glow(fixture.context);
      new Nebula(fixture.context);
      new Stars(fixture.context);
      new Sun(fixture.context);

      expect(gui.folders).toEqual(
        expect.arrayContaining(['Atmosphere', 'Atmosphere Ring', 'Glow', 'Nebula', 'Stars', 'Sun'])
      );
    });

    it('Atmosphere: colour and scattering controls drive the uniforms', () => {
      const atmosphere = new Atmosphere(fixture.context);
      const panel = controllers('Atmosphere');
      expect(Object.keys(panel).sort()).toEqual([
        'atmo1',
        'atmo2',
        'atmo3',
        'atmo4',
        'atmo5',
        'color',
        'opacity',
        'visible',
      ]);

      panel.color.trigger('#ff0000');
      expect(atmosphere.params.color.getHexString()).toBe('ff0000');
      expect(atmosphere.material.uniforms.color.value.getHexString()).toBe('ff0000');

      panel.visible.trigger(false);
      expect(atmosphere.sphere.visible).toBe(false);
    });

    it('Atmosphere Ring: scattering coefficients feed the shader', () => {
      const ring = new AtmosphereRing(fixture.context);
      const panel = controllers('Atmosphere Ring');
      expect(Object.keys(panel).sort()).toEqual([
        'ESun',
        'Km',
        'Kr',
        'color',
        'g',
        'mieScaleDepth',
        'scaleDepth',
        'visible',
      ]);

      panel.Kr.trigger(0.004);
      panel.ESun.trigger(25);
      expect(ring.material.uniforms.fKrESun.value).toBeCloseTo(0.1);
    });

    it('Clouds: opacity, roughness and colour reach every face', () => {
      const clouds = new Clouds(fixture.context);
      const panel = controllers('Clouds');

      panel.opacity.trigger(0.5);
      panel.color.trigger('#336699');

      expect(clouds.params.opacity).toBeCloseTo(0.5);
      for (const material of clouds.materials) {
        expect(material.opacity).toBeCloseTo(0.5);
        expect((material.color as THREE.Color).getHexString()).toBe('336699');
      }
    });

    it('Glow: colour and falloff feed the halo shader', () => {
      const glow = new Glow(fixture.context);
      const panel = controllers('Glow');

      panel.color.trigger('#00ff88');
      panel.c.trigger(0.7);

      expect(glow.material.uniforms.glowColor.value.getHexString()).toBe('00ff88');
      expect(glow.material.uniforms.c.value).toBeCloseTo(0.7);
    });

    it('Nebula: opacity and noise controls update the materials', () => {
      const nebula = new Nebula(fixture.context);
      const panel = controllers('Nebula');
      expect(Object.keys(panel).sort()).toEqual([
        'mixScale',
        'opacity',
        'res1',
        'res2',
        'resMix',
        'rotate',
        'rotationSpeed',
        'showTextureMap',
        'visible',
        'wireframe',
      ]);

      panel.opacity.trigger(0.25);
      for (const material of nebula.materials) {
        expect(material.opacity).toBeCloseTo(0.25);
      }
    });

    it('Sun: colour control updates the flare material', () => {
      const sun = new Sun(fixture.context);
      const panel = controllers('Sun');

      panel.color.trigger('#ffcc00');

      expect(sun.params.color.getHexString()).toBe('ffcc00');
    });
  });

  describe('randomisation helpers', () => {
    it('AtmosphereRing.randomize() stays inside its tuning envelope', () => {
      const ring = new AtmosphereRing(fixture.context);

      for (let i = 0; i < 20; i += 1) {
        ring.randomize();
        expect(ring.params.Kr).toBeGreaterThanOrEqual(0.001);
        expect(ring.params.Kr).toBeLessThanOrEqual(0.008);
        expect(ring.params.Km).toBeGreaterThanOrEqual(0.0005);
        expect(ring.params.Km).toBeLessThanOrEqual(0.003);
        expect(ring.params.scaleDepth).toBeGreaterThanOrEqual(0.1);
        expect(ring.params.scaleDepth).toBeLessThanOrEqual(0.4);
        expect(ring.params.mieScaleDepth).toBeGreaterThanOrEqual(0.05);
        expect(ring.params.mieScaleDepth).toBeLessThanOrEqual(0.3);
        expect(Math.abs(ring.params.g)).toBeLessThanOrEqual(0.95);
        expect(ring.params.ESun).toBeGreaterThanOrEqual(10);
        expect(ring.params.ESun).toBeLessThanOrEqual(40);
      }
    });

    it('AtmosphereRing randomises its colour and pushes it into the uniforms', () => {
      const ring = new AtmosphereRing(fixture.context);
      ring.randomizeColor();

      for (const channel of ['r', 'g', 'b'] as const) {
        expect(ring.params.color[channel]).toBeGreaterThanOrEqual(0.3);
        expect(ring.params.color[channel]).toBeLessThanOrEqual(1);
      }
      expect(ring.material.uniforms.v3InvWavelength.value.x).toBeCloseTo(
        1 / Math.pow(ring.params.color.r, 4)
      );
    });

    it('Clouds.randomize() and applyWorld() write through to the faces', () => {
      const clouds = new Clouds(fixture.context);

      clouds.randomize();
      expect(clouds.params.opacity).toBeGreaterThanOrEqual(0.25);
      expect(clouds.params.opacity).toBeLessThanOrEqual(1);
      for (const material of clouds.materials) {
        expect(material.opacity).toBeCloseTo(clouds.params.opacity);
      }

      clouds.applyWorld({ opacity: 0.4, color: new THREE.Color(0xff0000) });
      expect(clouds.params.opacity).toBeCloseTo(0.4);
      expect((clouds.materials[0].color as THREE.Color).getHexString()).toBe('ff0000');
    });

    it('Clouds stop rotating when `rotate` is off', () => {
      const clouds = new Clouds(fixture.context);
      const start = clouds.rotation.y;

      clouds.params.rotate = false;
      clouds.update();
      expect(clouds.rotation.y).toBe(start);

      clouds.params.rotate = true;
      clouds.update();
      expect(clouds.rotation.y).toBeCloseTo(start + clouds.params.rotationSpeed);
    });

    it('Glow hides its sphere from the panel', () => {
      const glow = new Glow(fixture.context);
      const gui = fixture.gui as RecordingGui;

      gui.byPath.get('Glow')!.controllers.visible.trigger(false);

      expect(glow.sphere.visible).toBe(false);
    });
  });

  it('Nebula regenerates its canvas texture and reseeds per render', () => {
    const nebula = new Nebula(fixture.context);
    const generate = vi.spyOn(nebula, 'generateTexture');

    nebula.render();
    const first = nebula.seed;
    nebula.render();

    expect(generate).toHaveBeenCalledTimes(2);
    expect(nebula.seed).toBeGreaterThanOrEqual(0);
    expect(nebula.seed).toBeLessThanOrEqual(1000);
    expect(nebula.seed).not.toBe(first);
  });

  it('Nebula can hide its sphere and its debug canvas', () => {
    const nebula = new Nebula(fixture.context);
    const gui = fixture.gui as RecordingGui;
    const panel = gui.byPath.get('Nebula')!.controllers;
    const visibleCanvas = vi.spyOn(nebula.nebulaTexture, 'visibleCanvas');

    panel.visible.trigger(false);
    panel.showTextureMap.trigger(true);

    expect(nebula.sphere.visible).toBe(false);
    expect(visibleCanvas).toHaveBeenCalledWith(true);
  });

  it('Sun hides the texture canvas from the panel', () => {
    const sun = new Sun(fixture.context);
    const gui = fixture.gui as RecordingGui;
    const visibleCanvas = vi.spyOn(sun.sunTexture, 'visibleCanvas');

    gui.byPath.get('Sun')!.controllers.showTextureMap.trigger(true);

    expect(visibleCanvas).toHaveBeenCalledWith(true);
  });
});
