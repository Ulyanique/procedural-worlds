/**
 * Texture-generation surface.
 *
 * Every `*EnvMap` bakes its six cube faces by rendering a full-screen quad into
 * a `WebGLRenderTarget`. Historically the class reached for `window.renderer`
 * and `window.renderQueue` directly; it now depends on this narrow interface,
 * so bakes can be unit-tested with a stub and later moved to a worker or an
 * offscreen context without touching the generators.
 */
import type * as THREE from 'three';

import type RenderQueue from '../RenderQueue';

export interface BakeTarget {
  setRenderTarget(target: THREE.WebGLRenderTarget | null): void;
  clear(): void;
  render(scene: THREE.Scene, camera: THREE.Camera): void;
}

export interface RenderContext {
  readonly renderer: BakeTarget;
  readonly camera: THREE.PerspectiveCamera;
  readonly light: THREE.DirectionalLight;
  readonly renderQueue: RenderQueue;
}

export interface Surface extends RenderContext {
  readonly scene: THREE.Scene;
  readonly container: HTMLElement;
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
}
