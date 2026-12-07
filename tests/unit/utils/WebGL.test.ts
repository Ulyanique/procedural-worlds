import { describe, expect, it, vi } from 'vitest';

import WebGL from '@/utils/WebGL';

/**
 * jsdom has no WebGL at all, which makes it a faithful "unsupported browser":
 * the probe must report `false` instead of throwing, and the fallback message
 * must be a usable DOM node.
 */
describe('WebGL probe', () => {
  it('reports no WebGL support instead of throwing', () => {
    expect(WebGL.isWebGLAvailable()).toBe(false);
    expect(WebGL.isWebGL2Available()).toBe(false);
  });

  it('probes with a throwaway canvas instead of a shared one', () => {
    const original = document.createElement.bind(document);
    const canvases: HTMLCanvasElement[] = [];
    const spy = vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const element = original(tag) as HTMLElement;
      if (tag === 'canvas') canvases.push(element as HTMLCanvasElement);
      return element;
    }) as typeof document.createElement);

    WebGL.isWebGLAvailable();
    WebGL.isWebGL2Available();
    spy.mockRestore();

    expect(canvases.length).toBe(2);
    // A fresh canvas per probe, so a cached WebGL1 context cannot mask WebGL2.
    expect(canvases[0]).not.toBe(canvases[1]);
    expect(document.body.contains(canvases[0])).toBe(false);
  });

  it('builds a readable fallback element', () => {
    const element = WebGL.getWebGLErrorMessage();

    expect(element.id).toBe('webglmessage');
    expect(element.textContent).toContain('WebGL');
    expect(element.querySelector('a')?.getAttribute('href')).toContain('khronos.org');
    expect(element.style.textAlign).toBe('center');
  });

  it('names WebGL 2 in the WebGL 2 message', () => {
    expect(WebGL.getWebGL2ErrorMessage().textContent).toContain('WebGL 2');
  });

  it('says "graphics card" when the browser exposes a WebGL constructor', () => {
    const holder = window as unknown as { WebGLRenderingContext?: unknown };
    const original = holder.WebGLRenderingContext;
    holder.WebGLRenderingContext = function Stub() {};

    try {
      expect(WebGL.getErrorMessage(1).textContent).toContain('graphics card');
    } finally {
      holder.WebGLRenderingContext = original;
    }
  });

  it('says "browser" when there is no WebGL constructor at all', () => {
    const holder = window as unknown as { WebGL2RenderingContext?: unknown };
    const original = holder.WebGL2RenderingContext;
    delete holder.WebGL2RenderingContext;

    try {
      expect(WebGL.getErrorMessage(2).textContent).toContain('browser');
    } finally {
      holder.WebGL2RenderingContext = original;
    }
  });

  it('returns false when the canvas throws while probing', () => {
    const canvasPatch = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('context creation failed');
    });

    try {
      expect(WebGL.isWebGLAvailable()).toBe(false);
      expect(WebGL.isWebGL2Available()).toBe(false);
    } finally {
      canvasPatch.mockRestore();
    }
  });
});
