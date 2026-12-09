import seedrandom from 'seedrandom';

/**
 * Seedable random source.
 *
 * Replaces the ambient `window.rng` that four scene objects and every texture
 * generator used to read. One instance is created per world and handed down
 * explicitly, which is what makes `?seed=…` reproducible — including the star
 * field and the lens flare, which previously used `Math.random()`.
 */
export class Rng {
  private readonly source: () => number;
  private readonly key: string;

  constructor(seed: string | number = '') {
    this.key = String(seed);
    this.source = seedrandom(this.key);
    this.source();
  }

  /** Uniform float in [0, 1). */
  next(): number {
    return this.source();
  }

  /** Uniform float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Uniform integer in [min, max]. */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1 - Number.EPSILON));
  }

  /** True with probability `p`. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Random element, or `undefined` for an empty list. */
  pick<T>(items: readonly T[]): T | undefined {
    if (items.length === 0) return undefined;
    return items[this.int(0, items.length - 1)];
  }

  /** Fisher–Yates shuffle returning a new array. */
  shuffle<T>(items: readonly T[]): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = this.int(0, i);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  /**
   * An independent child stream, so subsystems do not disturb each other.
   *
   * Derived from the seed key (not from the current position), so forking twice
   * with the same label yields the same stream regardless of call order.
   */
  fork(label: string): Rng {
    return new Rng(`${this.key}#${label}`);
  }
}
