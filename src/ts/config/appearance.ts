/**
 * Default knobs for the atmosphere, cloud, star, nebula and sun shells.
 *
 * These mirror the values the scene classes used at construction time, so the
 * refactored classes produce the same first frame as before.
 */

export interface AtmosphereParams {
  visible: boolean;
  speed: number;
  /** Hex colour of the Rayleigh tint. */
  color: number;
  opacity: number;
  atmo1: number;
  atmo2: number;
  atmo3: number;
  atmo4: number;
  atmo5: number;
}

export const ATMOSPHERE_DEFAULTS: AtmosphereParams = {
  visible: true,
  speed: 0.1,
  color: 0x00ffff,
  opacity: 0.31,
  atmo1: 0.5,
  atmo2: 0.5,
  atmo3: 1.0,
  atmo4: 0.25,
  atmo5: 0.01,
};

export const ATMOSPHERE_RANGES = {
  atmo1: [0, 1],
  atmo2: [0, 1],
  // Floors keep the limb scattering term and the final multiplier visible.
  atmo3: [0.3, 1.5],
  atmo4: [0.2, 1.0],
  atmo5: [0.1, 2.0],
} as const;

export interface CloudParams {
  visible: boolean;
  rotate: boolean;
  rotationSpeed: number;
  color: number;
  opacity: number;
  roughness: number;
  metalness: number;
  bumpScale: number;
}

export const CLOUD_DEFAULTS: CloudParams = {
  visible: true,
  rotate: true,
  rotationSpeed: 0.0009,
  color: 0xffffff,
  opacity: 1.0,
  roughness: 0.9,
  metalness: 0.0,
  bumpScale: 1.0,
};

export const CLOUD_RADIUS = 1060.0;

export interface StarsParams {
  visible: boolean;
  rotate: boolean;
  rotationSpeed: number;
  radius: number;
}

export const STARS_DEFAULTS: StarsParams = {
  visible: true,
  rotate: true,
  rotationSpeed: 0.0003,
  radius: 50000,
};

export interface NebulaParams {
  visible: boolean;
  rotate: boolean;
  rotationSpeed: number;
  wireframe: boolean;
  opacity: number;
  radius: number;
}

export const NEBULA_DEFAULTS: NebulaParams = {
  visible: true,
  rotate: true,
  rotationSpeed: 0.0002,
  wireframe: false,
  opacity: 1.0,
  radius: 45000,
};

export interface SunParams {
  sunSize: number;
  showTextureMap: boolean;
}

export const SUN_DEFAULTS: SunParams = {
  sunSize: 1500,
  showTextureMap: false,
};

/** Atmosphere / ring shell radii, in world units. */
export const SHELL_RADII = {
  atmosphere: 1120,
  atmosphereRing: 1050,
  glow: 1050,
  planetInner: 1000,
} as const;
