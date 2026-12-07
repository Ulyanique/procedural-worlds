/**
 * Shared test setup. Runs before every test file.
 *
 * jsdom ships no 2D canvas implementation, while the texture generators
 * (`BiomeTexture`, `NebulaTexture`, `SunTexture`) paint into one. We back the
 * jsdom <canvas> with the native `@napi-rs/canvas` implementation so those
 * classes can be exercised for real — including pixel readback.
 */
import { createCanvas } from '@napi-rs/canvas';

const originalGetContext = HTMLCanvasElement.prototype.getContext;

HTMLCanvasElement.prototype.getContext = function getContext(
  this: HTMLCanvasElement,
  contextId: string,
  ...args: unknown[]
) {
  if (contextId !== '2d') {
    // jsdom has no WebGL. WebGL-dependent code must be avoided or mocked in tests.
    return null;
  }

  const canvas = this as HTMLCanvasElement & { __napiCanvas?: ReturnType<typeof createCanvas> };
  if (!canvas.__napiCanvas) {
    canvas.__napiCanvas = createCanvas(canvas.width || 1, canvas.height || 1) as unknown as ReturnType<
      typeof createCanvas
    >;
  } else if (canvas.__napiCanvas.width !== canvas.width || canvas.__napiCanvas.height !== canvas.height) {
    canvas.__napiCanvas.width = canvas.width;
    canvas.__napiCanvas.height = canvas.height;
  }

  return canvas.__napiCanvas.getContext('2d', ...args);
} as unknown as typeof HTMLCanvasElement.prototype.getContext;

// jsdom does not implement matchMedia; lil-gui and several libs probe it.
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}

// jsdom lacks ResizeObserver (used by lil-gui in newer versions).
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;

  void originalGetContext;
}
