/** Any object holding a `THREE.Color` under `prop`. */
export type ColorHolder = Record<string, unknown> | object;

/** The colour-like surface the helper needs (`THREE.Color` fits). */
export interface ColorLike {
  getHexString(): string;
  setHex(value: number): unknown;
  set(value: string | number): unknown;
}

/**
 * lil-gui adapter: exposes a `THREE.Color` property as a `#rrggbb` string.
 *
 * lil-gui writes the hex string straight into the object it is given, so a
 * throw-away literal such as `addColor({ color }, 'color')` silently swallows
 * the edit while the panel still looks alive. Passing this helper instead keeps
 * the real `THREE.Color` in sync.
 *
 * A holder whose value is a plain `{ r, g, b }` in 0..255 (as used for the
 * lights) is supported too.
 */
export default class ColorGUIHelper {
  constructor(
    private readonly object: ColorHolder,
    private readonly prop: string
  ) {}

  get color(): string {
    const value = this.object[this.prop];
    if (isHexColor(value)) return `#${value.getHexString()}`;
    // A light is `{ r, g, b }` in 0..255 and the panel targets one channel, so
    // the holder itself is the colour.
    const rgb = isRgb(value) ? value : isRgb(this.object) ? this.object : null;
    if (rgb) {
      const toHex = (channel: number) =>
        Math.round(Math.min(Math.max(channel, 0), 255))
          .toString(16)
          .padStart(2, '0');
      return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
    }
    return '#000000';
  }

  set color(hexString: string) {
    const value = this.object[this.prop];
    if (isHexColor(value)) {
      value.setHex(parseHex(hexString));
      return;
    }
    const rgb = isRgb(value) ? value : isRgb(this.object) ? this.object : null;
    if (rgb) {
      const hex = parseHex(hexString);
      rgb.r = (hex >> 16) & 255;
      rgb.g = (hex >> 8) & 255;
      rgb.b = hex & 255;
    }
  }
}

function parseHex(hexString: string): number {
  const parsed = Number.parseInt(hexString.replace('#', ''), 16);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function isHexColor(value: unknown): value is ColorLike {
  return typeof (value as ColorLike | undefined)?.getHexString === 'function';
}

function isRgb(value: unknown): value is { r: number; g: number; b: number } {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { r?: unknown }).r === 'number' &&
    typeof (value as { g?: unknown }).g === 'number' &&
    typeof (value as { b?: unknown }).b === 'number'
  );
}
