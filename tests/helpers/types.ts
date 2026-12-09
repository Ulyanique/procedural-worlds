/**
 * Structural types for classes that are still `// @ts-nocheck` in `src/ts`.
 *
 * Once PR 2 replaces the ambient globals and adds real fields, these interfaces
 * disappear and the tests import the class types directly.
 */
import type * as THREE from 'three';

export interface PlanetInternals extends THREE.Object3D {
  radius: number;
  resolution: number;
  seed: number;
  params: {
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
    displayMap: string;
    normalScaleV2: THREE.Vector2;
  };
  heightNoise: Record<string, number>;
  moistureNoise: Record<string, number>;
  materials: THREE.MeshStandardMaterial[];
  textureMaps: THREE.Texture[];
  normalMaps: THREE.Texture[];
  roughnessMaps: THREE.Texture[];
  heightMaps: THREE.Texture[];
  moistureMaps: THREE.Texture[];
  geometry: THREE.BufferGeometry;
  sphere: THREE.Mesh;
  clouds: THREE.Object3D;
  atmosphere: THREE.Object3D & { params: { color: THREE.Color; opacity: number }; updateMaterial(): void };
  atmosphereRing: THREE.Object3D;
  glow: THREE.Object3D;
  updateMaterial(): void;
  updateNormalScaleForRes(value: number): void;
  update(): void;
  render(): void;
}

export interface AtmosphereInternals extends THREE.Object3D {
  time: number;
  params: {
    visible: boolean;
    speed: number;
    color: THREE.Color;
    opacity: number;
    atmo1: number;
    atmo2: number;
    atmo3: number;
    atmo4: number;
    atmo5: number;
  };
  material: THREE.ShaderMaterial;
  sphere: THREE.Mesh;
  update(): void;
  updateMaterial(): void;
  randomize(): void;
}

export interface AtmosphereRingInternals extends THREE.Object3D {
  params: {
    color: THREE.Color;
    Kr: number;
    Km: number;
    ESun: number;
    g: number;
    innerRadius: number;
    outerRadius: number;
    scaleDepth: number;
    mieScaleDepth: number;
  };
  material: THREE.ShaderMaterial;
  update(): void;
  updateMaterial(): void;
  randomize(): void;
}

export interface GlowInternals extends THREE.Object3D {
  params: { color: THREE.Color; glow: number; c: number; p: number };
  material: THREE.ShaderMaterial;
  update(): void;
  updateMaterial(): void;
  randomize(): void;
}

export interface NebulaInternals extends THREE.Object3D {
  resolution: number;
  seed: number;
  params: {
    visible: boolean;
    rotate: boolean;
    rotationSpeed: number;
    res1: number;
    res2: number;
    resMix: number;
    mixScale: number;
    opacity: number;
  };
  materials: THREE.MeshBasicMaterial[];
  sphere: THREE.Mesh;
  update(): void;
  render(): void;
}

export interface StarsInternals extends THREE.Object3D {
  materials: THREE.ShaderMaterial[];
  sphere: THREE.Mesh;
  time: number;
  update(): void;
  render(props?: Record<string, unknown>): void;
}

export interface SunInternals extends THREE.Object3D {
  params: { sunSize: number; color: THREE.Color };
  sunTexture: { texture: THREE.Texture; generateTexture(props: unknown): void };
  lensFlare: THREE.Object3D | null;
  render(): void;
}

export interface EnvMapInternals {
  materials: THREE.ShaderMaterial[];
  textures: THREE.WebGLRenderTarget[];
  textureCameras: THREE.OrthographicCamera[];
  textureScenes: THREE.Scene[];
  geometries: THREE.BufferGeometry[];
  planes: THREE.Mesh[];
  maps: THREE.Texture[];
  render(props: Record<string, unknown>): void;
  updateMaterials(props: Record<string, unknown>): void;
  visible(isVisible: boolean): void;
}

export interface CanvasTextureInternals {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  baseColor: THREE.Color;
  texture: THREE.Texture;
  generateTexture(props: Record<string, unknown>): void;
  visibleCanvas(value: boolean): void;
  randRange(low: number, high: number): number;
}

export interface MainInternals {
  params: { seedString: string; resolution: number; autoGenerate: boolean };
  generateNewSeed(): string;
  updateQueryString(key: string, value?: string | null, url?: string): string;
  getParameterByName(name: string, url?: string): string | null;
  initSeed(): void;
}

/** Ergonomic cast for `// @ts-nocheck` classes. */
export function internals<T>(value: unknown): T {
  return value as T;
}
