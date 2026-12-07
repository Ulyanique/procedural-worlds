import * as THREE from 'three';
import { Lensflare, LensflareElement } from 'three/examples/jsm/objects/Lensflare.js';

import { SUN_DEFAULTS } from '../config/appearance';
import type { Rng } from '../core/Rng';
import ColorGUIHelper from '../utils/ColorGUIHelper';
import type { Folder } from '../ui/gui';
import SunTexture from '../tools/SunTexture';

const SUN_COLOR = new THREE.Color(1.0, 1.0, 1.0);
const TEXTURE_ROOT = 'assets/textures/flare';

export interface SunContext {
  rng: Rng;
  gui?: { addFolder(name: string): Folder };
  /** Injectable for tests; defaults to a `THREE.TextureLoader`. */
  textureLoader?: THREE.TextureLoader;
}

/**
 * The sun disc plus its multi-layer lens flare.
 *
 * Every random choice now comes from the seeded RNG, so a shared `?seed=`
 * reproduces the flare exactly.
 */
export default class Sun extends THREE.Object3D {
  readonly params = {
    ...SUN_DEFAULTS,
    color: SUN_COLOR.clone(),
  };

  readonly sunTexture: SunTexture;
  lensFlare: Lensflare | null = null;

  private readonly rng: Rng;
  private readonly textureFlare: THREE.Texture;
  private readonly textureRing: THREE.Texture;
  private readonly textureBlur: THREE.Texture;
  private readonly textureSun: THREE.Texture;

  constructor(ctx: SunContext) {
    super();

    this.rng = ctx.rng.fork('sun');
    const loader = ctx.textureLoader ?? new THREE.TextureLoader();
    this.textureFlare = loader.load(`${TEXTURE_ROOT}/lensFlareSun.jpg`);
    this.textureRing = loader.load(`${TEXTURE_ROOT}/lensFlareRing.jpg`);
    this.textureBlur = loader.load(`${TEXTURE_ROOT}/lensFlareBlur.jpg`);
    this.textureSun = loader.load(`${TEXTURE_ROOT}/lensFlare.jpg`);

    this.sunTexture = new SunTexture(this.rng);
    this.createControls(ctx);
  }

  private createControls(ctx: SunContext): void {
    const folder = ctx.gui?.addFolder('Sun');
    if (!folder) return;

    folder
      // See `ColorGUIHelper`: a literal here silently swallows the edit.
      .addColor(new ColorGUIHelper(this.params, 'color'), 'color')
      .onChange(() => this.updateMaterial());

    folder.add(this.params, 'showTextureMap').onChange((value: boolean) => {
      this.sunTexture.visibleCanvas(value);
    });
  }

  update(): void {
    // Lens flare tracks the light in screen space; nothing per-frame.
  }

  /** Random hue for a flare layer. */
  randomColor(useBase = false): THREE.Color {
    const rng = this.rng;
    if (useBase) {
      const sunColor = this.params.color.getHSL({ h: 0, s: 0, l: 0 });
      return new THREE.Color().setHSL(rng.range(sunColor.h, 1.0), rng.range(0.4, 0.7), 0.3);
    }
    return new THREE.Color().setHSL(rng.range(0, 1), rng.range(0.3, 0.6), 0.25);
  }

  generateTexture(): void {
    this.sunTexture.generateTexture({});
  }

  updateMaterial(): void {
    // The flare owns its colours; nothing to push.
  }

  randomizeColor(): void {
    this.params.color.setHSL(this.rng.range(0.0, 1.0), 0.6, 0.8);
    this.updateMaterial();
  }

  render(): void {
    if (this.lensFlare) {
      this.remove(this.lensFlare);
    }

    this.generateTexture();
    this.createLensFlare();
  }

  private createLensFlare(): void {
    const rng = this.rng;
    const sunColor = this.randomColor();
    this.params.sunSize = Math.round(rng.range(700, 1200));

    const flare = new Lensflare();
    flare.addElement(new LensflareElement(this.sunTexture.texture, this.params.sunSize, 0.0, sunColor));
    flare.addElement(new LensflareElement(this.sunTexture.texture, this.params.sunSize * 0.6, 0.1, sunColor));

    const addLayers = (
      count: number,
      texture: THREE.Texture,
      size: [number, number],
      distance: [number, number],
      useBase: boolean,
      colour: () => THREE.Color
    ) => {
      for (let i = 0; i < count; i += 1) {
        flare.addElement(new LensflareElement(texture, rng.range(...size), rng.range(...distance), colour()));
      }
      void useBase;
    };

    addLayers(rng.int(1, 2), this.textureSun, [200, 500], [-0.1, 0.2], false, () => this.randomColor());
    addLayers(rng.int(2, 5), this.textureFlare, [150, 400], [-0.1, 0.2], true, () => this.randomColor(true));
    addLayers(rng.int(1, 3), this.textureBlur, [200, 500], [0.05, 0.4], false, () => this.randomColor());
    addLayers(rng.int(2, 6), this.textureBlur, [80, 250], [-0.2, -0.05], true, () => this.randomColor(true));
    addLayers(rng.int(4, 10), this.textureRing, [150, 450], [-0.1, 0.3], false, () => this.randomColor());

    flare.position.set(-20000, 20000, 20000);
    this.lensFlare = flare;
    this.add(flare);
  }
}
