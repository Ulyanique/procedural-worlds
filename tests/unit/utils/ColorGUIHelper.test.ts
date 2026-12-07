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
