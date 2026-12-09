import * as THREE from 'three';

import { ATMOSPHERE_DEFAULTS, ATMOSPHERE_RANGES, SHELL_RADII } from '../config/appearance';
import type { Rng } from '../core/Rng';
import type { Controller, Folder } from '../ui/gui';
import ColorGUIHelper from '../utils/ColorGUIHelper';
import vertShader from '!raw-loader!glslify-loader!../shaders/planet.vert';
import fragShader from '!raw-loader!glslify-loader!../shaders/atmos.frag';

export interface AtmosphereContext {
  rng: Rng;
  gui?: { addFolder(name: string): Folder };
}

type AtmosphereValues = Omit<typeof ATMOSPHERE_DEFAULTS, 'color'>;

export interface AtmosphereParams extends AtmosphereValues {
  color: THREE.Color;
}

/** Rayleigh-style scattering shell wrapped around the planet. */
export default class Atmosphere extends THREE.Object3D {
  radius: number;
  time = 0.0;

  readonly params: AtmosphereParams = {
    ...ATMOSPHERE_DEFAULTS,
    color: new THREE.Color(ATMOSPHERE_DEFAULTS.color),
  };

  readonly material: THREE.ShaderMaterial;
  readonly geometry: THREE.IcosahedronGeometry;
  readonly sphere: THREE.Mesh;

  private readonly rng: Rng;

  constructor(ctx: AtmosphereContext, radius = SHELL_RADII.atmosphere) {
    super();

    this.rng = ctx.rng.fork('atmosphere');
    this.radius = radius;

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: this.time },
        atmo1: { value: this.params.atmo1 },
        atmo2: { value: this.params.atmo2 },
        atmo3: { value: this.params.atmo3 },
        atmo4: { value: this.params.atmo4 },
        atmo5: { value: this.params.atmo5 },
        alpha: { value: this.params.opacity },
        color: { value: this.params.color },
      },
      vertexShader: vertShader,
      fragmentShader: fragShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
    });

    this.geometry = new THREE.IcosahedronGeometry(this.radius, 7);
    this.sphere = new THREE.Mesh(this.geometry, this.material);
    this.add(this.sphere);

    this.createControls(ctx);
  }

  private createControls(ctx: AtmosphereContext): void {
    const folder = ctx.gui?.addFolder('Atmosphere');
    if (!folder) return;

    folder.add(this.params, 'visible').onChange((value: boolean) => {
      this.sphere.visible = value;
    });

    // lil-gui mutates the object it is given; the helper keeps `params.color`
    // in sync instead of writing into a throw-away literal.
    folder
      .addColor(new ColorGUIHelper(this.params, 'color'), 'color')
      .listen()
      .onChange(() => this.updateMaterial());

    folder
      .add(this.params, 'opacity', 0.0, 1.0)
      .step(0.01)
      .listen()
      .onChange(() => this.updateMaterial());

    for (const field of ['atmo1', 'atmo2', 'atmo3', 'atmo4', 'atmo5'] as const) {
      folder
        .add(this.params, field, 0.0, 3.0)
        .step(0.01)
        .listen()
        .onChange(() => this.updateMaterial());
    }
  }

  update(): void {
    this.time += this.params.speed;
    this.material.uniforms.time.value = this.time;
  }

  updateMaterial(): void {
    const uniforms = this.material.uniforms;
    uniforms.time.value = this.time;
    uniforms.atmo1.value = this.params.atmo1;
    uniforms.atmo2.value = this.params.atmo2;
    uniforms.atmo3.value = this.params.atmo3;
    uniforms.atmo4.value = this.params.atmo4;
    uniforms.atmo5.value = this.params.atmo5;
    uniforms.alpha.value = this.params.opacity;
    uniforms.color.value = this.params.color;
  }

  /** Rolls scattering coefficients inside their artist-approved envelope. */
  randomize(): void {
    const rng = this.rng;
    this.params.atmo1 = rng.range(...ATMOSPHERE_RANGES.atmo1);
    this.params.atmo2 = rng.range(...ATMOSPHERE_RANGES.atmo2);
    // Floors keep the limb term and the final multiplier visible.
    this.params.atmo3 = rng.range(...ATMOSPHERE_RANGES.atmo3);
    this.params.atmo4 = rng.range(...ATMOSPHERE_RANGES.atmo4);
    this.params.atmo5 = rng.range(...ATMOSPHERE_RANGES.atmo5);

    this.randomizeColor();
  }

  randomizeColor(): void {
    this.params.color.setRGB(rngChannel(this.rng), rngChannel(this.rng), rngChannel(this.rng));
    this.updateMaterial();
  }

  /** Adopt a parameter block produced by `WorldGenerator`. */
  applyParams(values: { color: number | THREE.Color } & AtmosphereValues): void {
    this.params.atmo1 = values.atmo1;
    this.params.atmo2 = values.atmo2;
    this.params.atmo3 = values.atmo3;
    this.params.atmo4 = values.atmo4;
    this.params.atmo5 = values.atmo5;
    if (values.color instanceof THREE.Color) {
      this.params.color.copy(values.color);
    } else {
      this.params.color.setHex(values.color);
    }
    this.updateMaterial();
  }
}

function rngChannel(rng: Rng): number {
  return rng.range(0.5, 1.0);
}
