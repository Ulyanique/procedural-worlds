#!/usr/bin/env node
/**
 * Compares two screenshots pixel-by-pixel (PNG in, report out).
 *
 * Visual regressions in this project are usually "the planet changed", which a
 * unit test cannot see. Capture a baseline with `tools/browser.mjs`, capture the
 * candidate after the change, then compare:
 *
 *   node tools/browser.mjs --url ... --wait-until-baked --screenshot baseline.png
 *   node tools/browser.mjs --url ... --wait-until-baked --screenshot candidate.png
 *   node tools/compare-shots.mjs baseline.png candidate.png
 *
 * Exit code is 1 when the number of differing pixels exceeds `--threshold`
 * (a fraction, default 0). Intended for images of equal size; a size mismatch
 * is always an error, because it means the viewport changed.
 */
import { readFileSync } from 'node:fs';

import { createCanvas, loadImage } from '@napi-rs/canvas';

function parseArgs(argv) {
  const args = { baseline: '', candidate: '', threshold: 0, diff: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const value = argv[i + 1];
    if (argv[i] === '--threshold') {
      args.threshold = Number(value);
      i += 1;
    } else if (argv[i] === '--diff') {
      args.diff = value;
      i += 1;
    } else if (!args.baseline) {
      args.baseline = argv[i];
    } else if (!args.candidate) {
      args.candidate = argv[i];
    }
  }
  return args;
}

async function pixels(path) {
  const image = await loadImage(readFileSync(path));
  const canvas = createCanvas(image.width, image.height);
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0);
  return {
    width: image.width,
    height: image.height,
    data: context.getImageData(0, 0, image.width, image.height).data,
  };
}

export async function compareShots(baselinePath, candidatePath, options = {}) {
  const tolerance = options.tolerance ?? 0;
  const a = await pixels(baselinePath);
  const b = await pixels(candidatePath);

  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(`Size mismatch: ${a.width}x${a.height} vs ${b.width}x${b.height}`);
  }

  const total = a.width * a.height;
  let differing = 0;
  const diffCanvas = options.writeDiff ? createCanvas(a.width, a.height) : null;
  const diffContext = diffCanvas?.getContext('2d');
  const diffImage = diffContext ? diffContext.createImageData(a.width, a.height) : null;

  for (let i = 0; i < a.data.length; i += 4) {
    const delta = Math.max(
      Math.abs(a.data[i] - b.data[i]),
      Math.abs(a.data[i + 1] - b.data[i + 1]),
      Math.abs(a.data[i + 2] - b.data[i + 2])
    );
    const changed = delta > tolerance;
    if (changed) differing += 1;

    if (diffImage) {
      // Red where the images differ, dark grey where they agree.
      const shade = changed ? 255 : 24;
      diffImage.data[i] = shade;
      diffImage.data[i + 1] = changed ? 0 : 24;
      diffImage.data[i + 2] = changed ? 0 : 24;
      diffImage.data[i + 3] = 255;
    }
  }

  if (diffCanvas && diffContext) {
    diffContext.putImageData(diffImage, 0, 0);
    const { writeFileSync } = await import('node:fs');
    writeFileSync(options.writeDiff, diffCanvas.toBuffer('image/png'));
  }

  return {
    width: a.width,
    height: a.height,
    total,
    differing,
    ratio: differing / total,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.baseline || !args.candidate) {
    console.error(
      'Usage: node tools/compare-shots.mjs <baseline.png> <candidate.png> [--threshold 0.01] [--diff diff.png]'
    );
    process.exit(2);
  }

  const result = await compareShots(args.baseline, args.candidate, { writeDiff: args.diff });
  console.log(
    JSON.stringify(
      {
        ...result,
        ratio: result.ratio,
        percent: Number((result.ratio * 100).toFixed(4)),
        limit: args.threshold,
        limitPercent: Number((args.threshold * 100).toFixed(4)),
      },
      null,
      2
    )
  );

  if (result.ratio > args.threshold) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
