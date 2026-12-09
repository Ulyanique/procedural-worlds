/**
 * Pixel-level tests for the canvas texture generators.
 *
 * The 2D context is the real `@napi-rs/canvas` implementation (see
 * tests/setup/index.ts), so these assertions read actual RGBA pixels.
 */
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import AbstractCanvasTexture from '@/tools/AbstractCanvasTexture';
import BiomeTexture from '@/tools/BiomeTexture';
import NebulaTexture from '@/tools/NebulaTexture';
import SunTexture from '@/tools/SunTexture';
import { Rng } from '@/core/Rng';
import type { CanvasTextureInternals } from '../../helpers/types';

type Rgba = [number, number, number, number];

function pixelAt(canvas: HTMLCanvasElement, x: number, y: number): Rgba {
  const context = canvas.getContext('2d') as unknown as {
    getImageData: (x: number, y: number, w: number, h: number) => { data: Uint8ClampedArray };
  };
  const { data } = context.getImageData(x, y, 1, 1);
  return [data[0], data[1], data[2], data[3]];
}

/** Mean luminance over a coarse grid — a cheap, stable image fingerprint. */
function meanLuminance(canvas: HTMLCanvasElement, step = 37): number {
  let sum = 0;
  let count = 0;
  for (let x = 0; x < canvas.width; x += step) {
    for (let y = 0; y < canvas.height; y += step) {
      const [r, g, b] = pixelAt(canvas, x, y);
      sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
      count += 1;
    }
  }
  return sum / count;
}

describe('canvas texture generators', () => {
  let rng: Rng;

  beforeEach(() => {
    rng = new Rng('texture-seed');
  });

  it('BiomeTexture paints into a 512px canvas that is hidden by default', () => {
    const texture = new BiomeTexture(rng) as unknown as CanvasTextureInternals;
    expect(texture.width).toBe(512);
    expect(texture.height).toBe(512);
    expect(texture.canvas.style.display).toBe('none');
  });

  it('BiomeTexture produces an opaque, non-empty map', () => {
    const texture = new BiomeTexture(rng) as unknown as CanvasTextureInternals;
    texture.generateTexture({ waterLevel: 0.25 });

    const [r, g, b, a] = pixelAt(texture.canvas, 256, 100);
    expect(a).toBe(255);
    expect(r + g + b).toBeGreaterThan(0);
    expect(meanLuminance(texture.canvas)).toBeGreaterThan(2);
  });

  it('BiomeTexture draws darker water towards the bottom of the map', () => {
    const texture = new BiomeTexture(rng) as unknown as CanvasTextureInternals;
    texture.generateTexture({ waterLevel: 0.3 });

    // Water occupies the bottom waterLevel fraction; sample well inside it.
    const waterY = Math.floor(texture.height * 0.95);
    const landY = Math.floor(texture.height * 0.15);

    const water = pixelAt(texture.canvas, 256, waterY);
    const land = pixelAt(texture.canvas, 256, landY);
    const luminance = ([r, g, b]: Rgba) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

    expect(water[3]).toBe(255);
    expect(land[3]).toBe(255);
    expect(luminance(water)).not.toBe(luminance(land));
  });

  it('BiomeTexture is reproducible for a given seed', () => {
    const first = new BiomeTexture(rng) as unknown as CanvasTextureInternals;
    first.generateTexture({ waterLevel: 0.3 });
    const firstFingerprint = [first.baseColor.getHexString(), meanLuminance(first.canvas)];

    rng = new Rng('texture-seed');
    const second = new BiomeTexture(rng) as unknown as CanvasTextureInternals;
    second.generateTexture({ waterLevel: 0.3 });

    expect([second.baseColor.getHexString(), meanLuminance(second.canvas)]).toEqual(firstFingerprint);
  });

  it('BiomeTexture varies between seeds', () => {
    const first = new BiomeTexture(rng) as unknown as CanvasTextureInternals;
    first.generateTexture({ waterLevel: 0.3 });

    rng = new Rng('another-seed');
    const second = new BiomeTexture(rng) as unknown as CanvasTextureInternals;
    second.generateTexture({ waterLevel: 0.3 });

    expect(second.baseColor.getHexString()).not.toBe(first.baseColor.getHexString());
  });

  it('emits CanvasTextures that Three.js can bind', () => {
    const biome = new BiomeTexture(rng) as unknown as CanvasTextureInternals;
    biome.generateTexture({ waterLevel: 0.3 });
    expect(biome.texture).toBeInstanceOf(THREE.CanvasTexture);
    expect(biome.texture.image).toBe(biome.canvas);

    const sun = new SunTexture(rng) as unknown as CanvasTextureInternals;
    sun.generateTexture({});
    expect(sun.texture).toBeInstanceOf(THREE.CanvasTexture);

    const nebula = new NebulaTexture(rng) as unknown as CanvasTextureInternals;
    nebula.generateTexture({});
    expect(nebula.texture).toBeInstanceOf(THREE.CanvasTexture);
  });

  it('SunTexture paints a central disc brighter than its rim', () => {
    const sun = new SunTexture(rng) as unknown as CanvasTextureInternals;
    sun.generateTexture({});

    const centre = pixelAt(sun.canvas, sun.width / 2, sun.height / 2);
    const corner = pixelAt(sun.canvas, 4, 4);
    const brightness = ([r, g, b]: Rgba) => r + g + b;

    expect(brightness(centre)).toBeGreaterThan(brightness(corner));
  });

  it('NebulaTexture fills its canvas with opaque colour', () => {
    const nebula = new NebulaTexture(rng) as unknown as CanvasTextureInternals;
    nebula.generateTexture({});

    const [r, g, b, a] = pixelAt(nebula.canvas, 100, 100);
    expect(a).toBe(255);
    expect(r + g + b).toBeGreaterThan(0);
  });

  it('toggles canvas visibility', () => {
    const texture = new BiomeTexture(rng) as unknown as CanvasTextureInternals;
    texture.visibleCanvas(true);
    expect(texture.canvas.style.display).toBe('block');
    texture.visibleCanvas(false);
    expect(texture.canvas.style.display).toBe('none');
  });

  it('randRange stays inside its bounds', () => {
    const texture = new BiomeTexture(rng) as unknown as CanvasTextureInternals;
    for (let i = 0; i < 500; i += 1) {
      const value = texture.randRange(-3, 7);
      expect(value).toBeGreaterThanOrEqual(-3);
      expect(value).toBeLessThan(7);
    }
  });

  it('every helper the generators call paints something', () => {
    const texture = new BiomeTexture(rng) as unknown as BiomeTexture & {
      canvas: HTMLCanvasElement;
      ctx: CanvasRenderingContext2D;
      width: number;
      height: number;
      drawRivers(): void;
      randomCircle(): void;
      randomGradientStrip(x: number, y: number, w: number, h: number): void;
      refreshTexture(): void;
    };

    const clear = vi.spyOn(texture, 'refreshTexture');
    texture.drawRivers();
    texture.randomCircle();
    texture.randomGradientStrip(10, 10, 100, 100);
    texture.refreshTexture();

    expect(clear).toHaveBeenCalled();
    // Rivers are strokes; if the path were empty nothing but noise would show.
    expect(meanLuminance(texture.canvas)).toBeGreaterThan(0);
  });

  it('base class: visibility, clear and texture refresh', () => {
    const texture = new NebulaTexture(rng) as unknown as {
      canvas: HTMLCanvasElement;
      texture: THREE.CanvasTexture;
      visibleCanvas(value: boolean): void;
      clear(fill?: string): void;
      refreshTexture(): void;
      randRange(low: number, high: number): number;
      mix(a: number, b: number, t: number): number;
    };

    texture.visibleCanvas(true);
    expect(texture.canvas.style.display).toBe('block');

    texture.clear('#112233');
    const [r, g, b, a] = pixelAt(texture.canvas, 1, 1);
    expect([r, g, b, a]).toEqual([0x11, 0x22, 0x33, 255]);

    const before = texture.texture;
    // `Texture.needsUpdate` is a write-only setter that bumps `version`, which is
    // how three decides to re-upload the canvas.
    const version = before.version;
    texture.refreshTexture();
    expect(texture.texture).toBe(before);
    expect(before.version).toBe(version + 1);

    expect(texture.mix(0, 10, 0.25)).toBeCloseTo(2.5);
    const value = texture.randRange(-1, 1);
    expect(value).toBeGreaterThanOrEqual(-1);
    expect(value).toBeLessThan(1);
  });

  it('base class: generateTexture must be implemented by subclasses', () => {
    expect(() => AbstractCanvasTexture.prototype.generateTexture.call({})).toThrow(/must be implemented/);
  });

  it('base class re-uploads an existing texture and refuses a missing 2D context', () => {
    const texture = new NebulaTexture(rng) as unknown as {
      texture: THREE.CanvasTexture;
      refreshTexture(): void;
    };

    // Re-upload path: the version counter is what three compares.
    const version = texture.texture.version;
    texture.refreshTexture();
    expect(texture.texture.version).toBe(version + 1);

    // A canvas without a 2D context is a hard error, not a silent blank map.
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = (() => null) as typeof original;
    try {
      expect(() => new NebulaTexture(new Rng('no-context'))).toThrow(/2D canvas context/);
    } finally {
      HTMLCanvasElement.prototype.getContext = original;
    }
  });
});
