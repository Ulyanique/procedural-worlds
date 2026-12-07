/**
 * `tools/compare-shots.mjs` is the visual-regression gate for the refactor:
 * it must report an identical pair as 0% and a single changed pixel as a
 * difference, and it must refuse to compare images of different sizes.
 */
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';

import { compareShots } from '../../../tools/compare-shots.mjs';

function png(colour: string, size = 8): Buffer {
  const canvas = createCanvas(size, size);
  const context = canvas.getContext('2d');
  context.fillStyle = colour;
  context.fillRect(0, 0, size, size);
  return canvas.toBuffer('image/png');
}

describe('compareShots', () => {
  const dir = mkdtempSync(join(tmpdir(), 'shots-'));

  function file(name: string, colour: string, size = 8) {
    const path = join(dir, `${name}.png`);
    writeFileSync(path, png(colour, size));
    return path;
  }

  it('reports identical images as a perfect match', async () => {
    const a = file('same-a', '#336699');
    const b = file('same-b', '#336699');

    const result = await compareShots(a, b);

    expect(result.differing).toBe(0);
    expect(result.ratio).toBe(0);
    expect(result.total).toBe(64);
  });

  it('counts every pixel of a differently coloured image', async () => {
    const result = await compareShots(file('black', '#000000'), file('white', '#ffffff'));

    expect(result.differing).toBe(result.total);
    expect(result.ratio).toBe(1);
  });

  it('ignores differences below the tolerance', async () => {
    const result = await compareShots(file('grey', '#808080'), file('grey2', '#828282'), {
      tolerance: 5,
    });

    expect(result.differing).toBe(0);
  });

  it('writes a diff image when asked', async () => {
    const diffPath = join(dir, 'diff.png');

    await compareShots(file('red', '#ff0000'), file('blue', '#0000ff'), { writeDiff: diffPath });

    expect(existsSync(diffPath)).toBe(true);
  });

  it('refuses to compare images of different sizes', async () => {
    const a = file('small', '#000000', 4);
    const b = file('large', '#000000', 8);

    await expect(compareShots(a, b)).rejects.toThrow(/Size mismatch/);
  });
});
