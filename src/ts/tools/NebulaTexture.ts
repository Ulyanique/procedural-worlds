import * as THREE from 'three';

import type { Rng } from '../core/Rng';
import AbstractCanvasTexture from './AbstractCanvasTexture';

export default class NebulaTexture extends AbstractCanvasTexture {
  baseColor = new THREE.Color(0xffffff);
  colorAngle = 0;
  baseHue = 0;

  constructor(rng: Rng) {
    super(rng, 'nebulaeCanvas', 512, '200px');
  }

  generateTexture(_props: Record<string, unknown> = {}): void {
    const h = this.randRange(0.0, 1.0);
    const s = this.randRange(0.2, 0.8);
    const l = this.randRange(0.2, 0.6);
    this.baseColor = new THREE.Color().setHSL(h, s, l);
    this.colorAngle = this.randRange(0.0, 0.5);

    this.fillBaseColor();
    this.drawShapes();

    this.refreshTexture();
  }

  visibleCanvas(value) {
    if (value) {
      this.canvas.style.display = 'block';
    } else {
      this.canvas.style.display = 'none';
    }
  }

  fillBaseColor() {
    this.ctx.fillStyle = this.toCanvasColor(this.baseColor);
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawShapes() {
    const numCircles = Math.round(this.randRange(20, 70));
    for (let i = 0; i < numCircles; ++i) {
      this.randomGradientCircle();
    }
  }

  randomGradientCircle() {
    const x1 = this.randRange(0, this.width);
    const y1 = this.randRange(0, this.height);
    const size = this.randRange(100, 200);
    const x2 = x1;
    const y2 = y1;
    const r1 = 0;
    const r2 = size;

    const gradient = this.ctx.createRadialGradient(x1, y1, r1, x2, y2, r2);

    const c = this.randomColor();
    gradient.addColorStop(0, 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', 1.0)');
    gradient.addColorStop(1, 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', 0.0)');

    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  randomColor(): { r: number; g: number; b: number } {
    const newColor = this.baseColor.clone();

    let hOffset = 0.0;
    const range = 0.1;
    const n = this.randRange(0, 1);
    if (n < 0.33) {
      hOffset = 0.0 + this.randRange(-range, range);
    } else if (n < 0.66) {
      hOffset = this.colorAngle + this.randRange(-range, range);
    } else {
      hOffset = -this.colorAngle + this.randRange(-range, range);
    }

    const sOffset = this.randRange(-0.4, 0.2);
    const lOffset = this.randRange(-0.4, 0.2);

    newColor.offsetHSL(hOffset, sOffset, lOffset);

    return {
      r: Math.round(newColor.r * 255),
      g: Math.round(newColor.g * 255),
      b: Math.round(newColor.b * 255),
    };
  }
}
