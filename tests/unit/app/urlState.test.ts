/**
 * `Main` currently carries the URL/seed plumbing as instance methods.
 * These tests document the behaviour that PR 2 extracts into `core/`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// jsdom has no WebGL; Main's only construction-time GPU need is the renderer.
vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class WebGLRendererStub {
    readonly domElement = document.createElement('canvas');
    autoClearColor = true;
    sortObjects = true;
    toneMapping = 0;
    toneMappingExposure = 1;
    capabilities = { isWebGL2: true, getMaxAnisotropy: () => 1, maxTextureSize: 4096 };
    shadowMap = { enabled: false };
    setPixelRatio() {}
    getPixelRatio() {
      return 1;
    }
    setSize() {}
    getSize(target = { x: 0, y: 0 }) {
      target.x = 800;
      target.y = 600;
      return target;
    }
    getDrawingBufferSize(target = { x: 0, y: 0 }) {
      target.x = 800;
      target.y = 600;
      return target;
    }
    setClearColor() {}
    setRenderTarget() {}
    render() {}
    clear() {}
  }
  return { ...actual, WebGLRenderer: WebGLRendererStub };
});

import Main from '@/main/main';
import { installAppGlobals } from '../../helpers/globals';
import type { MainInternals } from '../../helpers/types';

describe('Main URL state', () => {
  let main: MainInternals;

  beforeEach(() => {
    installAppGlobals({ seed: 'url-seed' });
    (window as unknown as { gui: unknown }).gui = {
      addFolder: () => ({
        add: () => ({ onChange: () => {}, listen: () => {}, step: () => ({}), name: () => ({}) }),
        addColor: () => ({ onChange: () => {} }),
      }),
      add: () => ({}),
      domElement: document.createElement('div'),
      open: () => {},
    };
    main = new Main() as unknown as MainInternals;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('getParameterByName', () => {
    it('reads a seed from the query string', () => {
      expect(main.getParameterByName('seed', 'https://example.com/?seed=Hello%20World')).toBe('Hello World');
    });

    it('returns an empty string for a present but empty seed', () => {
      expect(main.getParameterByName('seed', 'https://example.com/?seed=')).toBe('');
    });

    it('returns null when the parameter is absent', () => {
      expect(main.getParameterByName('seed', 'https://example.com/')).toBeNull();
    });

    it('handles "+" as a space', () => {
      expect(main.getParameterByName('seed', 'https://example.com/?seed=Ab+cd')).toBe('Ab cd');
    });

    it('reads a seed followed by a fragment', () => {
      expect(main.getParameterByName('seed', 'https://example.com/?seed=Abc#top')).toBe('Abc');
    });
  });

  describe('updateQueryString', () => {
    it('replaces an existing value', () => {
      expect(main.updateQueryString('seed', 'New', 'https://example.com/?seed=Old')).toBe(
        'https://example.com/?seed=New'
      );
    });

    it('appends to an existing query string', () => {
      expect(main.updateQueryString('seed', 'New', 'https://example.com/?a=1')).toBe(
        'https://example.com/?a=1&seed=New'
      );
    });

    it('creates the query string when missing', () => {
      expect(main.updateQueryString('seed', 'New', 'https://example.com/')).toBe(
        'https://example.com/?seed=New'
      );
    });

    it('removes the parameter when the value is null', () => {
      expect(main.updateQueryString('seed', null, 'https://example.com/?a=1&seed=Old')).toBe(
        'https://example.com/?a=1'
      );
    });

    it('preserves the fragment', () => {
      expect(main.updateQueryString('seed', 'New', 'https://example.com/?seed=Old#frag')).toBe(
        'https://example.com/?seed=New#frag'
      );
    });
  });

  describe('generateNewSeed', () => {
    it('produces 1-3 capitalised words', () => {
      for (let i = 0; i < 200; i += 1) {
        const seed = main.generateNewSeed();
        const words = seed.split(' ');
        expect(words.length).toBeGreaterThanOrEqual(1);
        expect(words.length).toBeLessThanOrEqual(3);
        for (const word of words) {
          expect(word).toMatch(/^[A-Z][a-z]+$/);
        }
      }
    });
  });
});
