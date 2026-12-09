import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import ColorGUIHelper from '@/utils/ColorGUIHelper';

describe('ColorGUIHelper', () => {
  it('renders the colour as a lowercase hex string', () => {
    const holder = { tone: new THREE.Color(0x00ffff) };

    expect(new ColorGUIHelper(holder, 'tone').color).toBe('#00ffff');
  });

  it('writes a hex string back into the THREE.Color', () => {
    const holder = { tone: new THREE.Color(0x000000) };
    const helper = new ColorGUIHelper(holder, 'tone');

    helper.color = '#ff8000';

    expect(holder.tone.getHexString()).toBe('ff8000');
  });

  it('round-trips a colour without changing it', () => {
    const original = new THREE.Color(0x123456);
    const holder = { tone: original };
    const helper = new ColorGUIHelper(holder, 'tone');

    helper.color = helper.color;

    expect(helper.color).toBe('#123456');
  });
});

describe('ColorGUIHelper with lil-gui semantics', () => {
  it('writes through to the real THREE.Color, not to a literal', () => {
    const params = { waterColor: new THREE.Color(0x000000) };
    const helper = new ColorGUIHelper(params, 'waterColor');

    // This is what lil-gui's color input does on `input`.
    helper.color = '#44aa88';

    expect(params.waterColor.getHexString()).toBe('44aa88');
    expect(helper.color).toBe('#44aa88');
    expect(params.waterColor).toBeInstanceOf(THREE.Color);
  });

  it('reads and writes 0..255 light channels', () => {
    const light = { r: 255, g: 255, b: 255 };
    const helper = new ColorGUIHelper(light, 'r');

    expect(helper.color).toBe('#ffffff');

    helper.color = '#102030';

    expect(light).toEqual({ r: 16, g: 32, b: 48 });
    expect(helper.color).toBe('#102030');
  });

  it('survives a value it cannot read', () => {
    const helper = new ColorGUIHelper({ weird: 'nope' }, 'weird');

    expect(helper.color).toBe('#000000');
    expect(() => {
      helper.color = '#ffffff';
    }).not.toThrow();
  });
});
