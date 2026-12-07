/**
 * Owns the random decisions for one world.
 *
 * Previously every scene object reached into `window.rng`, so the draw order
 * between classes silently changed the world. `WorldGenerator` centralises the
 * draws and hands each subsystem its own parameters; `Rng.fork` keeps the
 * streams independent, so adding a feature to the clouds cannot reshuffle the
 * continents.
 */
import * as THREE from 'three';

import { ATMOSPHERE_DEFAULTS, ATMOSPHERE_RANGES, type AtmosphereParams } from '../config/appearance';
import {
  BASE_WATER_COLOR,
  createNoiseConfig,
  createPlanetParams,
  NOISE_TYPES,
  type NoiseConfig,
  type PlanetParams,
} from '../config/planet';
import { clamp } from './math';
import { Rng } from './Rng';

export interface CloudParameters {
  opacity: number;
  color: THREE.Color;
  seed: number;
  noise: NoiseConfig;
}

export interface WorldParams {
  seed: string;
  planet: PlanetParams;
  heightNoise: NoiseConfig;
  moistureNoise: NoiseConfig;
  atmosphere: AtmosphereParams;
  clouds: CloudParameters;
  sun: { size: number; color: THREE.Color };
  starSeed: number;
  nebulaSeed: number;
  /** Stable identifier for this generation pass. */
  seedValue: number;
}

const RES_MIN = 0.01;
const RES_MAX = 5.0;

function noiseConfig(rng: Rng, min: number, max: number): NoiseConfig {
  const config = createNoiseConfig();
  config.res1 = rng.range(min, max);
  config.res2 = rng.range(min, max);
  config.resMix = rng.range(min, max);
  config.mixScale = rng.range(0.5, 1.0);
  config.ridgesType = rng.int(NOISE_TYPES.Cloud, NOISE_TYPES.DomainWarp);
  return config;
}

/** Water colour: the base hue shifted by up to ±0.2 in saturation and lightness. */
export function randomWaterColor(rng: Rng): THREE.Color {
  const hsl = BASE_WATER_COLOR.getHSL({ h: 0, s: 0, l: 0 });
  return new THREE.Color().setHSL(
    hsl.h,
    clamp(hsl.s + rng.range(-0.2, 0.2), 0, 1),
    clamp(hsl.l + rng.range(-0.2, 0.2), 0, 1)
  );
}

/** Atmosphere tint pulled towards the ocean hue for visual cohesion. */
export function tintAtmosphereTowardWater(water: THREE.Color): THREE.Color {
  const waterHSL = water.getHSL({ h: 0, s: 0, l: 0 });
  return new THREE.Color().setHSL(waterHSL.h, Math.min(waterHSL.s + 0.2, 1.0), 0.6);
}

export class WorldGenerator {
  readonly rng: Rng;

  constructor(seed: string) {
    this.rng = new Rng(seed);
  }

  /** Rolls a complete, self-consistent parameter set. */
  generate(seed: string): WorldParams {
    const rng = this.rng;
    const planet = createPlanetParams();

    planet.waterLevel = rng.range(0.1, 0.5);
    planet.waterColor = randomWaterColor(rng);

    const seedValue = rng.range(0, 1) * 1000;

    const heightNoise = noiseConfig(rng, RES_MIN, RES_MAX);

    // Moisture uses a wider band so the two fields do not correlate.
    const resMod = rng.range(2, 5);
    const moistureNoise = noiseConfig(rng, RES_MIN * resMod, RES_MAX * resMod);

    const atmosphere: AtmosphereParams = { ...ATMOSPHERE_DEFAULTS };
    atmosphere.atmo1 = rng.range(ATMOSPHERE_RANGES.atmo1[0], ATMOSPHERE_RANGES.atmo1[1]);
    atmosphere.atmo2 = rng.range(ATMOSPHERE_RANGES.atmo2[0], ATMOSPHERE_RANGES.atmo2[1]);
    atmosphere.atmo3 = rng.range(ATMOSPHERE_RANGES.atmo3[0], ATMOSPHERE_RANGES.atmo3[1]);
    atmosphere.atmo4 = rng.range(ATMOSPHERE_RANGES.atmo4[0], ATMOSPHERE_RANGES.atmo4[1]);
    atmosphere.atmo5 = rng.range(ATMOSPHERE_RANGES.atmo5[0], ATMOSPHERE_RANGES.atmo5[1]);
    atmosphere.color = tintAtmosphereTowardWater(planet.waterColor).getHex();

    const cloudRng = rng.fork('clouds');
    const clouds: CloudParameters = {
      opacity: cloudRng.range(0.25, 1.0),
      color: new THREE.Color().setRGB(
        cloudRng.range(0.5, 1.0),
        cloudRng.range(0.5, 1.0),
        cloudRng.range(0.5, 1.0)
      ),
      seed: cloudRng.range(0, 1000),
      noise: {
        res1: cloudRng.range(0.1, 1.0),
        res2: cloudRng.range(0.1, 1.0),
        resMix: cloudRng.range(0.1, 1.0),
        mixScale: cloudRng.range(0.1, 1.0),
        ridgesType: 0,
      },
    };

    const sunRng = rng.fork('sun');
    const sun = {
      size: Math.round(sunRng.range(700, 1200)),
      color: new THREE.Color().setHSL(sunRng.range(0, 1), sunRng.range(0.3, 0.6), 0.25),
    };

    return {
      seed,
      planet,
      heightNoise,
      moistureNoise,
      atmosphere,
      clouds,
      sun,
      starSeed: rng.fork('stars').range(0, 1000),
      nebulaSeed: rng.fork('nebula').range(0, 1000),
      seedValue,
    };
  }
}
