import * as THREE from 'three';

import type { Rng } from '../core/Rng';
import AbstractCanvasTexture from './AbstractCanvasTexture';

export default class SunTexture extends AbstractCanvasTexture {
  baseColor = new THREE.Color(0xffffff);
  colorAngle = 0;
  baseHue = 0;

  constructor(rng: Rng) {
    super(rng, 'sunCanvas', 1024, '200px');
  }

  generateTexture(_props: Record<string, unknown> = {}): void {
    const h = this.randRange(0.0, 1.0);
    const s = this.randRange(0.0, 0.5);
    const l = this.randRange(0.2, 0.5);
    this.baseColor = new THREE.Color().setHSL(h, s, l);
    this.baseHue = this.randRange(0.0, 1.0);

    this.clear();
    this.drawBaseGradient();
    this.drawStarGradient();
    this.drawBeams();
    this.drawHalo();

    this.refreshTexture();
  }

  drawBaseGradient() {
    const x = this.width / 2;
    const y = this.width / 2;
    const r1 = 0;
    const r2 = this.width / 2;

    // let h = this.baseHue;
    const h = this.baseHue + this.randRange(-0.2, 0.2);
    const s = 0.8;
    const l = 0.1;
    // console.log("h = " + h);

    const gradient = this.ctx.createRadialGradient(x, y, r1, x, y, r2);
    this.addColorToGradient(0, { h: h, s: s, l: l, a: 0.5 }, gradient);
    this.addColorToGradient(0.4, { h: h, s: s, l: l, a: 0.7 }, gradient);
    this.addColorToGradient(0.6, { h: h - 0.05, s: s, l: l, a: 0.3 }, gradient);
    this.addColorToGradient(0.9, { h: h, s: s, l: l, a: 0 }, gradient);
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawStarGradient() {
    const x = this.width / 2;
    const y = this.width / 2;
    const r1 = 0;
    const r2 = this.width / 2;

    const h = this.baseHue + this.randRange(-0.1, 0.1);
    // let h = this.baseHue - 0.1;
    const s = 0.6;
    const l = 0.4;
    // console.log("h = " + h);

    let size = 0.03;
    size = this.randRange(0.03, 0.07);

    const gradient = this.ctx.createRadialGradient(x, y, r1, x, y, r2);
    this.addColorToGradient(0, { h: h, s: s, l: 1.0, a: 1.0 }, gradient);
    this.addColorToGradient(size, { h: h, s: s, l: 0.9, a: 1.0 }, gradient);
    this.addColorToGradient(size * 2, { h: h, s: s, l: 0.6, a: 0.9 }, gradient);
    this.addColorToGradient(size * 6.0, { h: h, s: s, l: 0.4, a: 0.4 }, gradient);
    this.addColorToGradient(size * 11, { h: h, s: s, l: 0.0, a: 0.0 }, gradient);
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawBeams() {
    const x = this.width / 2;
    const y = this.width / 2;
    const r1 = 0;
    const r2 = this.width / 2;

    // let h = this.baseHue;
    const h = this.baseHue + this.randRange(-0.05, 0.05);
    const s = 1.0;
    const l = 0.9;
    // console.log("h = " + h);

    let dist = this.randRange(0.5, 1.0);
    dist = 1;
    let gradient = this.ctx.createRadialGradient(x, y, r1, x, y, r2);
    this.addColorToGradient(0, { h: h, s: s, l: l, a: 0.1 }, gradient);
    this.addColorToGradient(0.15, { h: h, s: s, l: l, a: 0.025 }, gradient);
    this.addColorToGradient(dist, { h: h, s: s, l: l, a: 0.0 }, gradient);

    let numBeams = Math.floor(this.randRange(2, 7));
    numBeams *= 2;
    let size = this.randRange(0.05, 0.2);
    const angleStep = (Math.PI * 2) / numBeams;
    for (let i = 0; i < numBeams; ++i) {
      let a = angleStep * i;

      for (let j = 0; j < 5; j++) {
        a += 0.02;
        this.ctx.beginPath();
        this.ctx.moveTo(x, y);
        this.ctx.arc(x, y, r2, a, a + size);
        this.ctx.lineTo(x, y);
        this.ctx.fillStyle = gradient;
        this.ctx.fill();
      }
    }

    // dist = this.randRange(0.9, 1.0);
    // numBeams = Math.floor(this.randRange(2, 8));
    // numBeams *= 2;
    // l = this.randRange(0.5, 1.0);
    size = this.randRange(0.01, 0.15);
    gradient = this.ctx.createRadialGradient(x, y, r1, x, y, r2);
    this.addColorToGradient(0, { h: h, s: s, l: l, a: 0.1 }, gradient);
    this.addColorToGradient(0.15, { h: h, s: s, l: l, a: 0.025 }, gradient);
    this.addColorToGradient(dist, { h: h, s: s, l: l, a: 0.0 }, gradient);
    const offset = this.randRange(0.1, Math.PI);
    for (let i = 0; i < numBeams; ++i) {
      let a = angleStep * i + offset;

      for (let j = 0; j < 3; j++) {
        a += 0.02;
        this.ctx.beginPath();
        this.ctx.moveTo(x, y);
        this.ctx.arc(x, y, r2, a, a + size);
        this.ctx.lineTo(x, y);
        this.ctx.fillStyle = gradient;
        this.ctx.fill();
      }
    }
  }

  drawHalo() {
    const x = this.width / 2;
    const y = this.width / 2;
    const r1 = 0;
    const r2 = this.width / 2;

    const h = this.baseHue + this.randRange(-0.2, 0.2);
    const s = 1.0;
    const l = 0.7;
    // console.log("h = " + h);

    const pos = this.randRange(0.1, 0.25);
    const width = this.randRange(0.02, 0.07);

    const gradient = this.ctx.createRadialGradient(x, y, r1, x, y, r2);
    this.addColorToGradient(pos - width, { h: h, s: s, l: l, a: 0.0 }, gradient);
    this.addColorToGradient(pos, { h: h, s: s, l: l, a: 0.2 }, gradient);
    this.addColorToGradient(pos + width, { h: h, s: s, l: l, a: 0.0 }, gradient);

    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  addColorToGradient(pos, color, gradient) {
    gradient.addColorStop(pos, this.getRGBAString(color));
  }

  getRGBAString(color) {
    const threeColor = new THREE.Color().setHSL(color.h, color.s, color.l);
    const c = {
      r: Math.round(threeColor.r * 255),
      g: Math.round(threeColor.g * 255),
      b: Math.round(threeColor.b * 255),
    };
    const colorString = 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ',' + color.a + ')';
    return colorString;
  }
}
