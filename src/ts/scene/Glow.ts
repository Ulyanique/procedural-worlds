import * as THREE from 'three';

import { SHELL_RADII } from '../config/appearance';
import type { Rng } from '../core/Rng';
import type { Folder } from '../ui/gui';
import ColorGUIHelper from '../utils/ColorGUIHelper';

import vertShader from '!raw-loader!glslify-loader!../shaders/glow.vert';
import fragShader from '!raw-loader!glslify-loader!../shaders/glow.frag';

export interface GlowContext {
  rng: Rng;
  camera: THREE.PerspectiveCamera;
  gui?: { addFolder(name: string): Folder };
}

/** Additive back-side halo hugging the atmosphere shell. */
export default class Glow extends THREE.Object3D {
  radius: number;

  readonly params = {
    visible: true,
    color: new THREE.Color(0x55ffff),
    glow: 1.0,
    c: 0.41,
    p: 0.53,
  };

  readonly material: THREE.ShaderMaterial;
  readonly geometry: THREE.IcosahedronGeometry;
  readonly sphere: THREE.Mesh;

  private readonly rng: Rng;
  private readonly camera: THREE.PerspectiveCamera;

  constructor(ctx: GlowContext, radius = SHELL_RADII.glow) {
    super();

    this.rng = ctx.rng.fork('glow');
    this.camera = ctx.camera;
    this.radius = radius;

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        c: { value: this.params.c },
        p: { value: this.params.p },
        glowColor: { value: this.params.color },
        viewVector: { value: new THREE.Vector3().copy(ctx.camera.position) },
      },
      vertexShader: vertShader,
      fragmentShader: fragShader,
    });

    this.material.transparent = true;
    this.material.blending = THREE.AdditiveBlending;
    this.material.side = THREE.BackSide;

    this.geometry = new THREE.IcosahedronGeometry(this.radius, 7);
    this.sphere = new THREE.Mesh(this.geometry, this.material);
    this.add(this.sphere);

    this.createControls(ctx);
  }

  private createControls(ctx: GlowContext): void {
    const folder = ctx.gui?.addFolder('Glow');
    if (!folder) return;

    folder.add(this.params, 'visible').onChange((value: boolean) => {
      this.sphere.visible = value;
    });

    folder
      .add(this.params, 'glow', 0.0, 1.0)
      .step(0.01)
      .listen()
      .onChange(() => this.updateMaterial());

    folder
      // See `ColorGUIHelper`: a literal here silently swallows the edit.
      .addColor(new ColorGUIHelper(this.params, 'color'), 'color')
      .listen()
      .onChange(() => this.updateMaterial());

    for (const field of ['c', 'p'] as const) {
      folder
        .add(this.params, field, 0, 1)
        .step(0.01)
        .listen()
        .onChange(() => this.updateMaterial());
    }
  }

  update(): void {
    this.material.uniforms.viewVector.value.subVectors(this.camera.position, this.sphere.position);
  }

  updateMaterial(): void {
    this.material.uniforms.c.value = this.params.c;
    this.material.uniforms.p.value = this.params.p;
    this.material.uniforms.glowColor.value = this.params.color;
  }

  randomizeColor(): void {
    this.params.color.setRGB(this.rng.range(0.2, 0.8), this.rng.range(0.2, 0.8), this.rng.range(0.2, 0.8));
    this.updateMaterial();
  }

  randomize(): void {
    this.params.glow = this.rng.range(0.25, 1.0);
    this.params.c = this.rng.range(0.4, 1.0);
    this.params.p = this.rng.range(0.4, 1.0);
    this.randomizeColor();
  }
}
