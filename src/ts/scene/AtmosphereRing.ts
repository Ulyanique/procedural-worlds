import * as THREE from 'three';

import { SHELL_RADII } from '../config/appearance';
import type { Rng } from '../core/Rng';
import type { Folder } from '../ui/gui';
import ColorGUIHelper from '../utils/ColorGUIHelper';

import vertShader from '!raw-loader!glslify-loader!../shaders/atmosRing.vert';
import fragShader from '!raw-loader!glslify-loader!../shaders/atmosRing.frag';

export interface AtmosphereRingContext {
  rng: Rng;
  camera: THREE.PerspectiveCamera;
  light: THREE.DirectionalLight;
  gui?: { addFolder(name: string): Folder };
}

/** Rayleigh ring variant: a shell with its own Mie phase parameters. */
export default class AtmosphereRing extends THREE.Object3D {
  radius: number;

  readonly params = {
    visible: true,
    color: new THREE.Color(0.65, 0.57, 0.475),
    Kr: 0.0025,
    Km: 0.001,
    ESun: 20.0,
    g: -0.95,
    innerRadius: 1000,
    outerRadius: 0,
    scaleDepth: 0.25,
    mieScaleDepth: 0.1,
  };

  readonly material: THREE.ShaderMaterial;
  readonly geometry: THREE.IcosahedronGeometry;
  readonly sphere: THREE.Mesh;

  private readonly rng: Rng;
  private readonly camera: THREE.PerspectiveCamera;

  constructor(ctx: AtmosphereRingContext, radius = SHELL_RADII.atmosphereRing) {
    super();

    this.rng = ctx.rng.fork('atmosphereRing');
    this.camera = ctx.camera;
    this.radius = radius;
    this.params.outerRadius = radius;

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        v3LightPosition: { value: new THREE.Vector3().copy(ctx.light.position).multiplyScalar(radius) },
        v3InvWavelength: {
          value: new THREE.Vector3(
            1 / Math.pow(this.params.color.r, 4),
            1 / Math.pow(this.params.color.g, 4),
            1 / Math.pow(this.params.color.b, 4)
          ),
        },
        fInnerRadius: { value: this.params.innerRadius },
        fOuterRadius: { value: this.params.outerRadius },
        fKrESun: { value: this.params.Kr * this.params.ESun },
        fKmESun: { value: this.params.Km * this.params.ESun },
        fKr4PI: { value: this.params.Kr * 4.0 * Math.PI },
        fKm4PI: { value: this.params.Km * 4.0 * Math.PI },
        fScale: { value: 1 / (this.params.outerRadius - this.params.innerRadius) },
        fScaleDepth: { value: this.params.scaleDepth },
        fScaleOverScaleDepth: {
          value: 1 / (this.params.outerRadius - this.params.innerRadius) / this.params.scaleDepth,
        },
        g: { value: this.params.g },
        g2: { value: this.params.g * this.params.g },
        fCameraHeight: { value: this.camera.position.length() },
      },
      vertexShader: vertShader,
      fragmentShader: fragShader,
      transparent: true,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
    });

    this.geometry = new THREE.IcosahedronGeometry(this.radius, 7);
    this.sphere = new THREE.Mesh(this.geometry, this.material);
    // this.sphere.scale.set(this.radius, this.radius, this.radius);
    this.add(this.sphere);

    this.createControls(ctx);
  }

  private createControls(ctx: AtmosphereRingContext): void {
    const atmosRingFolder = ctx.gui?.addFolder('Atmosphere Ring');
    if (!atmosRingFolder) return;

    atmosRingFolder.add(this.params, 'visible').onChange((value) => {
      this.sphere.visible = value;
    });

    atmosRingFolder
      // See `ColorGUIHelper`: a literal here silently swallows the edit.
      .addColor(new ColorGUIHelper(this.params, 'color'), 'color')
      .listen()
      .onChange((value) => {
        this.updateMaterial();
      });

    const atmosRingFields = ['Kr', 'Km', 'scaleDepth', 'mieScaleDepth'];
    for (let i = 0; i < atmosRingFields.length; ++i) {
      atmosRingFolder
        .add(this.params, atmosRingFields[i], 0.0, 1.0)
        .step(0.001)
        .listen()
        .onChange((value) => {
          this.updateMaterial();
        });
    }

    atmosRingFolder
      .add(this.params, 'g', -1.0, 1.0)
      .step(0.001)
      .listen()
      .onChange((value) => {
        this.updateMaterial();
      });

    atmosRingFolder
      .add(this.params, 'ESun', -2000.0, 2000.0)
      .listen()
      .onChange((value) => {
        this.updateMaterial();
      });
  }

  update(): void {
    this.material.uniforms.fCameraHeight.value = this.camera.position.length();
  }

  updateMaterial(): void {
    this.material.uniforms.v3InvWavelength.value.set(
      1 / Math.pow(this.params.color.r, 4),
      1 / Math.pow(this.params.color.g, 4),
      1 / Math.pow(this.params.color.b, 4)
    );
    this.material.uniforms.fKrESun.value = this.params.Kr * this.params.ESun;
    this.material.uniforms.fKmESun.value = this.params.Km * this.params.ESun;
    this.material.uniforms.fKr4PI.value = this.params.Kr * 4.0 * Math.PI;
    this.material.uniforms.fKm4PI.value = this.params.Km * 4.0 * Math.PI;
    this.material.uniforms.fScaleDepth.value = this.params.scaleDepth;
    this.material.uniforms.fScaleOverScaleDepth.value =
      1 / (this.params.outerRadius - this.params.innerRadius) / this.params.scaleDepth;
    this.material.uniforms.g.value = this.params.g;
    this.material.uniforms.g2.value = this.params.g * this.params.g;
    this.material.uniforms.fCameraHeight.value = this.camera.position.length();
  }

  randomizeColor(): void {
    this.params.color.setRGB(this.rng.range(0.3, 1.0), this.rng.range(0.3, 1.0), this.rng.range(0.3, 1.0));

    this.updateMaterial();
  }

  randomize(): void {
    this.params.Kr = this.rng.range(0.001, 0.008);
    this.params.Km = this.rng.range(0.0005, 0.003);
    this.params.scaleDepth = this.rng.range(0.1, 0.4);
    this.params.mieScaleDepth = this.rng.range(0.05, 0.3);
    this.params.g = this.rng.range(-0.95, 0.95);
    this.params.ESun = this.rng.range(10.0, 40.0);

    this.randomizeColor();
  }
}
