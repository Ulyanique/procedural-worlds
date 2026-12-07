/**
 * `Main` orchestrates; the URL contract itself lives in `core/UrlState` and is
 * tested directly (no WebGL application needed).
 */
import { describe, expect, it } from 'vitest';

import { normaliseSeed } from '@/core/Seed';
import { getParameterByName, seedUrl, updateQueryString } from '@/core/UrlState';

describe('getParameterByName', () => {
  it('reads a seed from the query string', () => {
    expect(getParameterByName('seed', 'https://example.com/?seed=Hello%20World')).toBe('Hello World');
  });

  it('returns an empty string for a present but empty seed', () => {
    expect(getParameterByName('seed', 'https://example.com/?seed=')).toBe('');
  });

  it('returns null when the parameter is absent', () => {
    expect(getParameterByName('seed', 'https://example.com/')).toBeNull();
  });

  it('handles "+" as a space', () => {
    expect(getParameterByName('seed', 'https://example.com/?seed=Ab+cd')).toBe('Ab cd');
  });

  it('reads a seed followed by a fragment', () => {
    expect(getParameterByName('seed', 'https://example.com/?seed=Abc#top')).toBe('Abc');
  });

  it('ignores a longer parameter that merely starts with the query', () => {
    expect(getParameterByName('seed', 'https://example.com/?seedling=1&seed=Abc')).toBe('Abc');
  });
});

describe('updateQueryString', () => {
  it('replaces an existing value', () => {
    expect(updateQueryString('seed', 'New', 'https://example.com/?seed=Old')).toBe(
      'https://example.com/?seed=New'
    );
  });

  it('appends to an existing query string', () => {
    expect(updateQueryString('seed', 'New', 'https://example.com/?a=1')).toBe(
      'https://example.com/?a=1&seed=New'
    );
  });

  it('creates the query string when missing', () => {
    expect(updateQueryString('seed', 'New', 'https://example.com/')).toBe('https://example.com/?seed=New');
  });

  it('removes the parameter when the value is null', () => {
    expect(updateQueryString('seed', null, 'https://example.com/?a=1&seed=Old')).toBe(
      'https://example.com/?a=1'
    );
  });

  it('preserves the fragment', () => {
    expect(updateQueryString('seed', 'New', 'https://example.com/?seed=Old#frag')).toBe(
      'https://example.com/?seed=New#frag'
    );
  });

  it('leaves the URL untouched when removing an absent key', () => {
    expect(updateQueryString('seed', null, 'https://example.com/?a=1')).toBe('https://example.com/?a=1');
  });
});

describe('seedUrl', () => {
  it('round-trips a seed with spaces', () => {
    const url = seedUrl('Ezrohzo Esogam', 'https://example.com/');
    expect(getParameterByName('seed', url)).toBe('Ezrohzo Esogam');
  });
});

describe('normaliseSeed', () => {
  it('trims and tolerates null', () => {
    expect(normaliseSeed('  abc ')).toBe('abc');
    expect(normaliseSeed(null)).toBe('');
  });

  it('keeps the fragment when adding a parameter', () => {
    expect(updateQueryString('seed', 'New', 'https://example.com/#frag')).toBe(
      'https://example.com/?seed=New#frag'
    );
  });

  it('keeps the fragment when replacing a parameter', () => {
    expect(updateQueryString('seed', 'New', 'https://example.com/?seed=Old#frag')).toBe(
      'https://example.com/?seed=New#frag'
    );
  });

  it('keeps the fragment when removing a parameter', () => {
    expect(updateQueryString('seed', undefined, 'https://example.com/?seed=Old#frag')).toBe(
      'https://example.com/#frag'
    );
  });
});
