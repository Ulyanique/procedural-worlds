import { afterEach, describe, expect, it, vi } from 'vitest';

import { generateSeed, normaliseSeed } from '@/core/Seed';
import { Rng } from '@/core/Rng';

describe('generateSeed', () => {
  it('produces one to three capitalised words', () => {
    const rng = new Rng('seed-words');
    for (let i = 0; i < 200; i += 1) {
      const seed = generateSeed(rng);
      const words = seed.split(' ');

      expect(words.length).toBeGreaterThanOrEqual(1);
      expect(words.length).toBeLessThanOrEqual(3);
      for (const word of words) {
        // `random-lorem` can emit a two-letter word; capitalisation must hold.
        expect(word).toMatch(/^[A-Z][a-z]+$/);
      }
    }
  });

  it('is reproducible for the same RNG state', () => {
    // `random-lorem` uses `Math.random()` internally; the RNG stream has to
    // drive the words too, otherwise the same seed yields different names.
    expect(generateSeed(new Rng('repeatable'))).toBe(generateSeed(new Rng('repeatable')));
  });

  it('restores Math.random after generating', () => {
    const original = Math.random;

    generateSeed(new Rng('restore'));

    expect(Math.random).toBe(original);
  });

  it('restores Math.random even when word generation throws', () => {
    const original = Math.random;
    const rng = new Rng('boom');
    const realNext = rng.next.bind(rng);
    let calls = 0;
    vi.spyOn(rng, 'next').mockImplementation(() => {
      calls += 1;
      // First call picks the word count; the second feeds `random-lorem`.
      if (calls > 1) throw new Error('boom');
      return realNext();
    });

    expect(() => generateSeed(rng)).toThrow('boom');
    expect(Math.random).toBe(original);
  });

  it('covers all three word counts across many draws', () => {
    const rng = new Rng('distribution');
    const counts = new Set<number>();
    for (let i = 0; i < 300; i += 1) counts.add(generateSeed(rng).split(' ').length);

    // The bucket split is 20% / 40% / 40%, so 300 draws cover every bucket.
    expect([...counts].sort()).toEqual([1, 2, 3]);
  });

  it('uses Math.random when no RNG is supplied', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.9);

    // 0.9 > 0.8 → a single word.
    expect(generateSeed().split(' ')).toHaveLength(1);
    expect(spy).toHaveBeenCalled();
  });
});

describe('normaliseSeed', () => {
  it('trims surrounding whitespace', () => {
    expect(normaliseSeed('  Ezrohzo Esogam  ')).toBe('Ezrohzo Esogam');
  });

  it('maps null, undefined and empty strings to an empty seed', () => {
    expect(normaliseSeed(null)).toBe('');
    expect(normaliseSeed(undefined)).toBe('');
    expect(normaliseSeed('   ')).toBe('');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
});
