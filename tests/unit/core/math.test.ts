import { describe, expect, it } from 'vitest';

import { clamp, lerp, mapRange, smoothstep } from '@/core/math';

describe('clamp', () => {
  it('keeps values inside the range untouched', () => {
    expect(clamp(0.5, 0, 1)).toBe(0.5);
  });

  it('clamps both ends', () => {
    expect(clamp(-3, 0, 1)).toBe(0);
    expect(clamp(42, 0, 1)).toBe(1);
  });

  it('accepts descending-free equal bounds', () => {
    expect(clamp(5, 2, 2)).toBe(2);
  });
});

describe('mapRange', () => {
  it('maps the end points exactly', () => {
    expect(mapRange(0, 0, 10, 100, 200)).toBe(100);
    expect(mapRange(10, 0, 10, 100, 200)).toBe(200);
  });

  it('interpolates linearly in the middle', () => {
    expect(mapRange(2.5, 0, 10, 0, 100)).toBeCloseTo(25);
  });

  it('supports inverted output ranges', () => {
    expect(mapRange(2.5, 0, 10, 100, 0)).toBeCloseTo(75);
  });

  it('falls back to the output minimum for a degenerate input range', () => {
    // Guards the divide-by-zero that would otherwise produce NaN uniforms.
    expect(mapRange(7, 3, 3, -1, 1)).toBe(-1);
  });
});

describe('lerp', () => {
  it('returns the end points at t = 0 and t = 1', () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 1)).toBe(20);
  });

  it('extrapolates outside [0, 1]', () => {
    expect(lerp(10, 20, 2)).toBe(30);
  });
});

describe('smoothstep', () => {
  it('clamps below the first edge', () => {
    expect(smoothstep(0, 1, -5)).toBe(0);
  });

  it('clamps above the second edge', () => {
    expect(smoothstep(0, 1, 5)).toBe(1);
  });

  it('is 0.5 at the midpoint and monotonic across it', () => {
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);

    const samples = [0.1, 0.3, 0.5, 0.7, 0.9].map((value) => smoothstep(0, 1, value));
    for (let i = 1; i < samples.length; i += 1) {
      expect(samples[i]).toBeGreaterThan(samples[i - 1]);
    }
  });
});
