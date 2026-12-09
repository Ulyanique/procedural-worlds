import randomLorem from 'random-lorem';

import { Rng } from './Rng';

const MIN_WORDS = 1;
const MAX_WORDS = 3;
const MIN_SYLLABLES = 2;
const MAX_SYLLABLES = 8;

/** Capitalises the first letter and lower-cases the rest. */
function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/**
 * `random-lorem` draws from `Math.random()`, so it cannot be seeded directly.
 * While the word is built, `Math.random` is temporarily served from the caller's
 * RNG stream and restored afterwards. Without this the words of a seed were
 * random even though the word *count* was seeded — pressing "New" twice from the
 * same seed produced different worlds' names, and no test could pin the result.
 */
function loremWord(rng?: Rng): string {
  if (!rng) return randomLorem({ min: MIN_SYLLABLES, max: MAX_SYLLABLES });

  const original = Math.random;
  Math.random = () => rng.next();
  try {
    return randomLorem({ min: MIN_SYLLABLES, max: MAX_SYLLABLES });
  } finally {
    Math.random = original;
  }
}

/**
 * Generates a human-readable seed such as "Ik Esce".
 *
 * Word count is skewed towards three words via the classic three-bucket split.
 * With an RNG the whole seed — count *and* words — is reproducible.
 */
export function generateSeed(rng?: Rng): string {
  const roll = rng ? rng.next() : Math.random();
  let wordCount: number;
  if (roll > 0.8) {
    wordCount = MIN_WORDS;
  } else if (roll > 0.4) {
    wordCount = 2;
  } else {
    wordCount = MAX_WORDS;
  }

  const words: string[] = [];
  for (let i = 0; i < wordCount; i += 1) {
    words.push(capitalise(loremWord(rng)));
  }

  return words.join(' ');
}

export function normaliseSeed(seed: string | null | undefined): string {
  return (seed ?? '').trim();
}
