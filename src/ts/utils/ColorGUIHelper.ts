import type * as THREE from 'three';

/** Any object holding a `THREE.Color` under `prop`. */
export interface ColorHolder {
  [key: string]: THREE.Color;
}

/**
 * lil-gui adapter: exposes a `THREE.Color` property as a `#rrggbb` string.
 *
 * `addColor()` writes a hex string, while the shader uniforms need a `Color`,
 * so GUI code passes an instance of this class instead of the raw object.
 */
export default class ColorGUIHelper {
  constructor(
    private readonly object: ColorHolder,
    private readonly prop: string
  ) {}

  get color(): string {
    return `#${this.object[this.prop].getHexString()}`;
  }

  set color(hexString: string) {
    this.object[this.prop].set(hexString);
  }
}
