/**
 * The entry point. `Main` is mocked: what matters here is that boot happens
 * once the DOM is ready, that the canvas container exists, and that a missing
 * WebGL context produces the fallback message instead of an exception.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { init, animate, Main } = vi.hoisted(() => {
  const init = vi.fn();
  const animate = vi.fn();
  // `index.ts` calls `new Main(...)`, so the stub has to be a constructor.
  const Main = vi.fn(function StubMain(this: { init: () => void; animate: () => void }) {
    this.init = init;
    this.animate = animate;
  });
  return { init, animate, Main };
});

vi.mock('@/main/main', () => ({ default: Main }));

async function boot() {
  await import('@/index');
  window.dispatchEvent(new Event('DOMContentLoaded'));
}

describe('index boot', () => {
  beforeEach(() => {
    vi.resetModules();
    Main.mockClear();
    init.mockClear();
    animate.mockClear();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates the canvas container when the page has none', async () => {
    await boot();

    const container = document.getElementById('canvas-container');
    expect(container).not.toBeNull();
    expect(container?.className).toBe('container');
  });

  it('reuses an existing container', async () => {
    const existing = document.createElement('div');
    existing.id = 'canvas-container';
    document.body.appendChild(existing);

    await boot();

    expect(document.querySelectorAll('#canvas-container')).toHaveLength(1);
    // WebGL is unavailable under jsdom, so boot stops before creating `Main`;
    // the container is still left untouched for the fallback message.
    expect(document.getElementById('webglmessage')?.parentElement).toBe(existing);
  });

  it('starts the render loop and enables visual-test mode when requested', async () => {
    window.history.replaceState({}, '', '/?visualTest=1');
    // jsdom has no WebGL, so the probe has to be stubbed for the happy path.
    const holder = window as unknown as { WebGLRenderingContext?: unknown };
    const original = holder.WebGLRenderingContext;
    holder.WebGLRenderingContext = function Stub() {};
    const canvasPatch = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation((() => ({})) as unknown as HTMLCanvasElement['getContext']);

    try {
      await boot();

      expect(init).toHaveBeenCalledTimes(1);
      expect(animate).toHaveBeenCalledTimes(1);
      expect(Main).toHaveBeenCalledTimes(1);
      expect(Main).toHaveBeenCalledWith(expect.objectContaining({ visualTest: true }));
    } finally {
      canvasPatch.mockRestore();
      holder.WebGLRenderingContext = original;
    }
  });

  it('shows the WebGL fallback message when WebGL is missing', async () => {
    await boot();

    expect(Main).not.toHaveBeenCalled();
    expect(document.getElementById('webglmessage')).not.toBeNull();
    expect(document.getElementById('canvas-container')?.textContent).toContain('WebGL');
  });

  it('boots immediately when the document is already parsed', async () => {
    // `readyState !== 'loading'` is the fast path for a deferred script.
    const readyState = vi
      .spyOn(document, 'readyState', 'get')
      .mockReturnValue('complete' as DocumentReadyState);

    try {
      await import('@/index');
      // No DOMContentLoaded dispatch: boot has to have run synchronously.
      expect(document.getElementById('canvas-container')).not.toBeNull();
    } finally {
      readyState.mockRestore();
    }
  });
});
