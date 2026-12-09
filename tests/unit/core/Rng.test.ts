import { describe, expect, it } from 'vitest';

import { Rng } from '@/core/Rng';

describe('Rng', () => {
  it('is reproducible for the same seed', () => {
    const a = new Rng('world');
    const b = new Rng('world');
    const first = Array.from({ length: 20 }, () => a.next());
    const second = Array.from({ length: 20 }, () => b.next());
    expect(second).toEqual(first);
  });

  it('differs between seeds', () => {
    const a = new Rng('world-a');
    const b = new Rng('world-b');
    expect(a.next()).not.toBe(b.next());
  });

  it('stays inside [0, 1)', () => {
    const rng = new Rng('bounds');
    for (let i = 0; i < 5000; i += 1) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('range() respects its bounds', () => {
    const rng = new Rng('range');
    for (let i = 0; i < 1000; i += 1) {
      const value = rng.range(-2.5, 7.5);
      expect(value).toBeGreaterThanOrEqual(-2.5);
      expect(value).toBeLessThan(7.5);
    }
  });

  it('int() is inclusive and never overshoots', () => {
    const rng = new Rng('int');
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i += 1) {
      const value = rng.int(1, 3);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(3);
      seen.add(value);
    }
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });

  it('int() handles a single-value range', () => {
    expect(new Rng('single').int(4, 4)).toBe(4);
  });

  it('pick() returns members or undefined', () => {
    const rng = new Rng('pick');
    for (let i = 0; i < 100; i += 1) {
      expect(['a', 'b', 'c']).toContain(rng.pick(['a', 'b', 'c']));
    }
    expect(rng.pick([])).toBeUndefined();
  });

  it('shuffle() keeps the multiset and does not mutate the input', () => {
    const rng = new Rng('shuffle');
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const output = rng.shuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...output].sort((a, b) => a - b)).toEqual(input);
  });

  it('fork() produces independent, reproducible streams', () => {
    const parent = new Rng('parent');
    const cloudsA = parent.fork('clouds');
    const starsA = parent.fork('stars');

    const cloudsB = new Rng('parent').fork('clouds');
    const starsB = new Rng('parent').fork('stars');

    expect(cloudsA.next()).toBe(cloudsB.next());
    expect(starsA.next()).toBe(starsB.next());
  });
});
