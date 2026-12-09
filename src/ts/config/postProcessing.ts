/** Bloom post-processing defaults (see `Main.setupPostprocessing`). */
export const BLOOM = {
  strength: 1.5,
  radius: 0.4,
  threshold: 0.85,
} as const;

/** Time (minutes) between automatic world regenerations. */
export const AUTO_GENERATE_MINUTES = { min: 30, max: 300, step: 1, default: 180 } as const;

/** Default seed string shown on first load. */
export const DEFAULT_SEED = 'Ezrohzo Esogam';

export const DEFAULT_RESOLUTION = 1024;
