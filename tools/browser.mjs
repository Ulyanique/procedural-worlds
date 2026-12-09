#!/usr/bin/env node
/**
 * Minimal Playwright driver for @sparticuz/chromium.
 *
 * @sparticuz/chromium>=140 exposes only `chromium.graphicsMode` and fetches the
 * browser lazily; `executablePath()` is no longer part of the documented API.
 * This wrapper resolves the binary, launches it with a software WebGL backend
 * and can screenshot a page or run an assertion script.
 *
 * Usage:
 *   node tools/browser.mjs --url http://localhost:8080 --screenshot out.png
 *   node tools/browser.mjs --url http://localhost:8080 --wait-for "#planetName"
 *   node tools/browser.mjs --url ... --eval "document.title"
 *
 * See AGENTS.md for the full workflow and known sandbox limitations.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';

import chromium from '@sparticuz/chromium';
import { chromium as playwrightChromium } from 'playwright-core';

const WANTED_FLAGS = [
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-dev-shm-usage',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-gpu-sandbox',
  '--hide-scrollbars',
];

export function parseArgs(argv) {
  const args = {
    url: '',
    screenshot: '',
    waitFor: '',
    waitUntilBaked: false,
    eval: '',
    timeout: 30000,
    settle: 8000,
    width: 1280,
    height: 800,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const value = argv[i + 1];
    switch (key) {
      case '--url':
        args.url = value;
        i += 1;
        break;
      case '--screenshot':
        args.screenshot = value;
        i += 1;
        break;
      case '--wait-for':
        args.waitFor = value;
        i += 1;
        break;
      case '--eval':
        args.eval = value;
        i += 1;
        break;
      case '--timeout':
        args.timeout = Number(value);
        i += 1;
        break;
      case '--wait-until-baked':
        // Boolean flag: no value follows, so do not skip the next argument.
        args.waitUntilBaked = true;
        break;
      case '--settle':
        args.settle = Number(value);
        i += 1;
        break;
      case '--width':
        args.width = Number(value);
        i += 1;
        break;
      case '--height':
        args.height = Number(value);
        i += 1;
        break;
      default:
        break;
    }
  }
  return args;
}

/**
 * The Chromium build needs NSS/NSPR, which the package ships separately in
 * `bin/al2023.tar.br` (the bundle AWS Lambda's AL2023 runtime uses). Unpacking
 * it and pointing `LD_LIBRARY_PATH` at it is enough on any glibc ≥ 2.34 host —
 * no apt packages, no source build.
 */
export function ensureNssLibraries() {
  const target = join(tmpdir(), 'sparticuz-nss');
  const libNSpr = join(target, 'lib', 'libnspr4.so');
  if (existsSync(libNSpr)) return join(target, 'lib');

  try {
    const archive = join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br');
    if (!existsSync(archive)) return null;

    const libDir = join(target, 'lib');
    mkdirSync(libDir, { recursive: true });
    const tar = brotliDecompressSync(readFileSync(archive));
    const tarPath = join(target, 'al2023.tar');
    writeFileSync(tarPath, tar);
    const extracted = spawnSync('tar', ['-xf', tarPath, '-C', target], { encoding: 'utf8' });
    if (extracted.status !== 0) return null;
    return existsSync(libNSpr) ? libDir : null;
  } catch {
    return null;
  }
}

/** Resolves the Chromium binary, or explains why it cannot run. */
export async function resolveExecutable() {
  const path = await chromium.executablePath();
  if (!existsSync(path)) {
    return { ok: false, path, reason: `Chromium binary not found at ${path}` };
  }

  const bundledLibs = ensureNssLibraries();
  if (bundledLibs && !process.env.LD_LIBRARY_PATH?.includes(bundledLibs)) {
    process.env.LD_LIBRARY_PATH = [bundledLibs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }

  const probe = spawnSync(path, ['--version'], {
    encoding: 'utf8',
    env: process.env,
  });
  if (probe.status !== 0) {
    const missing = spawnSync('ldd', [path], { encoding: 'utf8' })
      .stdout.split('\n')
      .filter((line) => line.includes('not found'))
      .map((line) => line.trim().split(' ')[0]);

    return {
      ok: false,
      path,
      reason:
        missing.length > 0
          ? `Missing shared libraries: ${missing.join(', ')}. The bundle normally ships them in bin/al2023.tar.br — see AGENTS.md.`
          : `Binary failed to start: ${probe.stderr || probe.stdout}`,
    };
  }

  return { ok: true, path, version: probe.stdout.trim() };
}

export async function launch(options = {}) {
  const executable = await resolveExecutable();
  if (!executable.ok) {
    throw new Error(`Headless Chromium unavailable: ${executable.reason}`);
  }

  // NSS/NSPR built from source (see AGENTS.md) is picked up through LD_LIBRARY_PATH.
  const libraryPath = process.env.LD_LIBRARY_PATH;
  const browser = await playwrightChromium.launch({
    executablePath: executable.path,
    headless: true,
    args: Array.from(new Set([...chromium.args, ...WANTED_FLAGS])),
    env: libraryPath ? { ...process.env, LD_LIBRARY_PATH: libraryPath } : process.env,
  });

  const context = await browser.newContext({
    viewport: { width: options.width ?? 1280, height: options.height ?? 800 },
    deviceScaleFactor: 1,
    // jsdom-free, real WebGL — but software rasterised, so keep it small.
    reducedMotion: 'reduce',
  });
  return { browser, context };
}

export async function runPage(page, args) {
  const result = { url: args.url, consoleErrors: [], pageErrors: [] };

  page.on('console', (message) => {
    if (message.type() === 'error') result.consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => result.pageErrors.push(String(error)));

  await page.goto(args.url, { waitUntil: 'load', timeout: args.timeout });

  if (args.waitFor) {
    await page.waitForSelector(args.waitFor, { timeout: args.timeout });
  }

  if (args.waitUntilBaked) {
    // The loading bar is removed once RenderQueue drains every queued bake.
    await page.waitForFunction(() => !document.getElementById('loadingBarHolder'), null, {
      timeout: args.timeout,
      polling: 250,
    });
  }

  if (args.eval) {
    // eslint-disable-next-line no-eval
    result.eval = await page.evaluate(args.eval);
  }

  if (args.screenshot) {
    // The render loop is requestAnimationFrame-driven; give the first frames time
    // to complete (the planet bake can take several seconds under SwiftShader).
    await page.waitForTimeout(args.settle ?? 8000);
    await page.screenshot({ path: args.screenshot, timeout: args.timeout, animations: 'disabled' });
    result.screenshot = args.screenshot;
  }

  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.url) {
    console.error('Usage: node tools/browser.mjs --url <url> [--screenshot file] [--wait-for selector]');
    process.exit(2);
  }

  const { browser, context } = await launch(args);
  try {
    const page = await context.newPage();
    const result = await runPage(page, args);
    console.log(JSON.stringify(result, null, 2));
    if (result.pageErrors.length > 0) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
