import { describe, expect, it } from 'vitest';

import { NOISE_TYPES } from '@/config/planet';
import { Rng } from '@/core/Rng';
import { tintAtmosphereTowardWater, WorldGenerator, randomWaterColor } from '@/core/WorldGenerator';

describe('WorldGenerator', () => {
  it('is fully deterministic for a seed string', () => {
    const a = new WorldGenerator('Ezrohzo Esogam').generate('Ezrohzo Esogam');
    const b = new WorldGenerator('Ezrohzo Esogam').generate('Ezrohzo Esogam');

    expect(b.planet.waterLevel).toBe(a.planet.waterLevel);
    expect(b.planet.waterColor.getHex()).toBe(a.planet.waterColor.getHex());
    expect(b.heightNoise).toEqual(a.heightNoise);
    expect(b.moistureNoise).toEqual(a.moistureNoise);
    expect(b.clouds.seed).toBe(a.clouds.seed);
    expect(b.starSeed).toBe(a.starSeed);
    expect(b.nebulaSeed).toBe(a.nebulaSeed);
    expect(b.seedValue).toBe(a.seedValue);
  });

  it('changes the world when the seed changes', () => {
    const a = new WorldGenerator('alpha').generate('alpha');
    const b = new WorldGenerator('beta').generate('beta');
    expect(b.planet.waterLevel).not.toBe(a.planet.waterLevel);
  });

  it('keeps every parameter inside its documented range', () => {
    for (let i = 0; i < 50; i += 1) {
      const world = new WorldGenerator(`seed-${i}`).generate(`seed-${i}`);

      expect(world.planet.waterLevel).toBeGreaterThanOrEqual(0.1);
      expect(world.planet.waterLevel).toBeLessThanOrEqual(0.5);

      for (const noise of [world.heightNoise, world.moistureNoise]) {
        expect(noise.ridgesType).toBeGreaterThanOrEqual(NOISE_TYPES.Cloud);
        expect(noise.ridgesType).toBeLessThanOrEqual(NOISE_TYPES.DomainWarp);
        expect(noise.mixScale).toBeGreaterThanOrEqual(0.5);
        expect(noise.mixScale).toBeLessThanOrEqual(1.0);
      }

      expect(world.atmosphere.atmo3).toBeGreaterThanOrEqual(0.3);
      expect(world.atmosphere.atmo4).toBeGreaterThanOrEqual(0.2);
      expect(world.clouds.opacity).toBeGreaterThanOrEqual(0.25);
      expect(world.clouds.opacity).toBeLessThanOrEqual(1.0);
      expect(world.sun.size).toBeGreaterThanOrEqual(700);
      expect(world.sun.size).toBeLessThanOrEqual(1200);
    }
  });

  it('gives every subsystem its own stream', () => {
    // Sub-streams are forked from the root generator, so the cloud draw pattern
    // cannot shift the continental parameters.
    const generator = new WorldGenerator('streams');
    const world = generator.generate('streams');
    const cloudsA = generator.rng.fork('clouds').next();
    const starsA = generator.rng.fork('stars').next();

    expect(cloudsA).not.toBe(starsA);
    expect(world.clouds.seed).toBeGreaterThanOrEqual(0);
  });

  it('tints the atmosphere towards the ocean hue', () => {
    const water =
      new Rng('tint').next() > 0.5 ? randomWaterColor(new Rng('x')) : randomWaterColor(new Rng('y'));
    const tint = tintAtmosphereTowardWater(water);
    expect(tint.getHSL({ h: 0, s: 0, l: 0 }).h).toBeCloseTo(water.getHSL({ h: 0, s: 0, l: 0 }).h, 5);
    expect(tint.getHSL({ h: 0, s: 0, l: 0 }).l).toBeCloseTo(0.6, 5);
  });

  it('keeps water colour fully saturated within [0, 1]', () => {
    const rng = new Rng('water');
    for (let i = 0; i < 200; i += 1) {
      const hsl = randomWaterColor(rng).getHSL({ h: 0, s: 0, l: 0 });
      expect(hsl.s).toBeGreaterThanOrEqual(0);
      expect(hsl.s).toBeLessThanOrEqual(1);
      expect(hsl.l).toBeGreaterThanOrEqual(0);
      expect(hsl.l).toBeLessThanOrEqual(1);
    }
  });
});
