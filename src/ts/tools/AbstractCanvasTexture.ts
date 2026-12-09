import * as THREE from 'three';

import type { Rng } from '../core/Rng';

/**
 * Base class for the 2D canvas generators (biome, nebula, sun).
 *
 * The canvas is created detached from the document: it only exists as a source
 * for `THREE.CanvasTexture`, and appending it to `<body>` was leaking one
 * hidden canvas per world regeneration.
 */
export default class AbstractCanvasTexture {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  texture: THREE.CanvasTexture;

  constructor(
    protected readonly rng: Rng,
    id: string,
    size: number,
    styleSize = '200px',
    documentRef: Document = globalThis.document
  ) {
    this.canvas = documentRef.createElement('canvas');
    this.canvas.id = id;
    this.canvas.width = size;
    this.canvas.height = size;
    this.canvas.style.width = styleSize;
    this.canvas.style.height = styleSize;

    this.width = this.canvas.width;
    this.height = this.canvas.height;

    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = context;
    this.texture = new THREE.CanvasTexture(this.canvas);

    this.visibleCanvas(false);
  }

  /** Implemented by subclasses. */
  generateTexture(_props: Record<string, unknown>): void {
    throw new Error('generateTexture() must be implemented by a CanvasTexture subclass');
  }

  visibleCanvas(value: boolean): void {
    this.canvas.style.display = value ? 'block' : 'none';
  }

  clear(fillColor = '#000000'): void {
    this.ctx.fillStyle = fillColor;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  toCanvasColor(color: THREE.Color): string {
    return `rgba(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(
      color.b * 255
    )}, 1.0)`;
  }

  randRange(low: number, high: number): number {
    return this.rng.range(low, high);
  }

  mix(v1: number, v2: number, amount: number): number {
    return v1 + (v2 - v1) * amount;
  }

  protected refreshTexture(): void {
    if (!this.texture) {
      this.texture = new THREE.CanvasTexture(this.canvas);
      return;
    }
    this.texture.needsUpdate = true;
  }
}
