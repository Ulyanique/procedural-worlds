/**
 * The planet's visual parameters, in one place.
 *
 * They used to be an anonymous object literal inside `Planet`. Naming them
 * makes the renderer, the GUI panel and the tests talk about the same shape.
 */
import * as THREE from 'three';

export const DEFAULT_RADIUS = 1000.0;
export const DEFAULT_RESOLUTION = 1024;
/** Cube faces per sphere: the geometry is a box normalised onto a sphere. */
export const CUBE_FACES = 6;

export const BASE_WATER_COLOR = new THREE.Color(0.0, 0.4, 0.9);

export type DisplayMap = 'textureMap' | 'heightMap' | 'moistureMap' | 'normalMap' | 'roughnessMap';

export interface PlanetParams {
  visible: boolean;
  rotate: boolean;
  rotationSpeed: number;
  wireframe: boolean;
  waterLevel: number;
  waterColor: THREE.Color;
  roughness: number;
  metalness: number;
  normalScale: number;
  bumpScale: number;
  displacementScale: number;
  displayMap: DisplayMap;
  showBiomeMap: boolean;
}

export function createPlanetParams(): PlanetParams {
  return {
    visible: true,
    rotate: true,
    rotationSpeed: 0.0005,
    wireframe: false,
    waterLevel: 0.2,
    waterColor: BASE_WATER_COLOR.clone(),
    roughness: 0.8,
    metalness: 0.1,
    normalScale: 4.14,
    bumpScale: 1.0,
    displacementScale: 60.0,
    displayMap: 'textureMap',
    showBiomeMap: false,
  };
}

/** Fractal noise configuration for the height and moisture fields. */
export interface NoiseConfig {
  res1: number;
  res2: number;
  resMix: number;
  mixScale: number;
  ridgesType: number;
}

export function createNoiseConfig(): NoiseConfig {
  return { res1: 1.0, res2: 1.0, resMix: 1.0, mixScale: 0.75, ridgesType: 0 };
}

/** Noise kinds, mirrored by the shader's `ridgesType` uniform. */
export const NOISE_TYPES = { Cloud: 0, Ridged: 1, InvRidged: 2, DomainWarp: 3 } as const;

/**
 * Normal-map strength scales with texture resolution: a 4K map needs a larger
 * multiplier to read the same at distance.
 */
export const NORMAL_SCALE_BY_RESOLUTION: Readonly<Record<number, number>> = {
  256: 0.25,
  512: 0.5,
  1024: 1.0,
  2048: 1.5,
  4096: 3.0,
};

export function normalScaleForResolution(resolution: number): number | undefined {
  return NORMAL_SCALE_BY_RESOLUTION[resolution];
}

/** Every resolution offered by the GUI. */
export const RESOLUTIONS = [128, 256, 512, 1024, 2048] as const;

/** Cloud shell radius relative to the planet. */
export const CLOUD_RADIUS_RATIO = 1.06;
