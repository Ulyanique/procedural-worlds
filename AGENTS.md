# Notes for AI agents and maintainers

Practical, environment-specific knowledge that is easy to rediscover and
expensive to get wrong. Product documentation lives in [README.md](README.md)
and [CONTRIBUTING.md](CONTRIBUTING.md).

---

## Toolchain gotchas

| Symptom                                                                                   | Cause                                                                                                            | Fix                                                                                                                                                     |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `eslint` reports `Parsing error: The 'useBuiltIns' option has been removed` on every file | a root `.babelrc` with a Babel 6-era preset. `@babel/eslint-parser` picked it up and it shadowed everything else | keep a single `babel.config.json` (no `.babelrc`) and pass `requireConfigFile: false` in `eslint.config.js`                                             |
| webpack fails with `Can't resolve 'regenerator-runtime/runtime'`                          | same stale `.babelrc` with `useBuiltIns: 'usage'`                                                                | same fix as above                                                                                                                                       |
| `typescript-eslint` refuses to load                                                       | it pins `typescript <6.1`, the repo builds with TypeScript 7                                                     | lint uses `@babel/eslint-parser` + prettier; **do not** run `tsc --noEmit` through the lint pipeline, it is a separate `npm run typecheck` step         |
| `Cannot find module 'app'` while running `tsc`                                            | TypeScript 7 (tsgo) resolves bare imports inside shaders differently                                             | fix the import (or add the file to `tsconfig`'s `exclude`); the live `src/ts/**` tree is fully typechecked now — only the dead files keep `@ts-nocheck` |
| `import Stats from 'stats.js'` yields `{}`                                                | `stats.js` is UMD; the namespace import has no constructor                                                       | use a **default** import (already done in `AbstractApplication`)                                                                                        |

## Running the tests

```bash
npm run test            # vitest, jsdom
npm run test:coverage   # + v8 coverage, thresholds in vitest.config.ts
npm run typecheck       # tsc --noEmit (tests + types only)
npm run lint            # eslint + prettier check
npm run check           # the full local gate, same as CI
```

Test layout:

- `tests/unit/**` — behaviour tests for the current modules
- `tests/helpers/scene.ts` — `createSceneFixture(seed)`: real `Rng`,
  `WorldGenerator`, camera, light, renderer stub, GUI stub and a `flush()` that
  drains the render queue. Use it for anything in `scene/**` instead of
  installing globals.
- `tests/helpers/globals.ts` — legacy `window.*` installer, only needed by code
  that still reads globals (dead files)
- `tests/helpers/types.ts` — structural interfaces for `@ts-nocheck` classes
- `tests/tools/glslifyPlugin.ts` — Vite plugin that compiles the webpack inline
  loader syntax (`!raw-loader!glslify-loader!…`) so shader imports work in tests
- `tests/setup/index.ts` — backs jsdom `<canvas>` with `@napi-rs/canvas`, so
  texture generators can be asserted on real pixels

Coverage thresholds only ratchet **upwards**. When you raise one, update
`tests/README.md` in the same commit.

## Visual checks with headless Chromium

`@sparticuz/chromium` + `playwright-core` give the sandbox a browser without
touching the Playwright download CDN. `tools/browser.mjs` wraps them.

```bash
# terminal 1
npm run dev -- --no-open

# terminal 2 (no LD_LIBRARY_PATH needed, see below)
node tools/browser.mjs \
  --url "http://localhost:8080/?seed=Ezrohzo%20Esogam" \
  --wait-until-baked \
  --screenshot artifacts/planet.png \
  --timeout 300000 --settle 2500
```

Flags: `--url`, `--screenshot`, `--wait-for <selector>`, `--wait-until-baked`,
`--eval <js>`, `--timeout`, `--settle`, `--width`, `--height`. The script prints
console errors and uncaught page errors as JSON (exit code 1 when a page error
occurred), so it doubles as a smoke test.

Notes:

- `--wait-until-baked` waits for `#loadingBarHolder` to disappear. The planet
  bake takes ~40 s under SwiftShader; screenshotting earlier yields a black or
  half-drawn planet. Prefer it over a large `--settle`.
- WebGL 2 runs on SwiftShader — expect single-digit FPS.
- `fonts.googleapis.com` / `cdnjs.cloudflare.com` are unreachable here, so the
  console shows `net::ERR_CONNECTION_CLOSED` for the Material Icons and Roboto
  stylesheets. That is expected and does not affect the canvas.

### Comparing two screenshots

A pixel diff is the only way to catch "the planet changed" in a refactor:

```bash
node tools/browser.mjs --url "$URL" --wait-until-baked --screenshot artifacts/baseline.png
node tools/browser.mjs --url "$URL" --wait-until-baked --screenshot artifacts/candidate.png
node tools/compare-shots.mjs artifacts/baseline.png artifacts/candidate.png \
  --diff artifacts/diff.png [--threshold 0.001]
```

It exits 1 when the ratio of differing pixels exceeds `--threshold`. Two
captures of the _same_ build differ by a handful of pixels (antialiasing on the
limb and the GUI sliders), so a baseline run is required after any change that
is supposed to be visual-neutral. See `REFACTOR-NOTES.md` for the seed-mapping
change this check caught.

### System libraries (NSS/NSPR): use the bundled archive

The Chromium binary needs `libnspr4`/`libnss3`, which are **not** on this
sandbox image. You do not have to build them: `@sparticuz/chromium` ships them
in `node_modules/@sparticuz/chromium/bin/al2023.tar.br` (the AL2023 Lambda
runtime bundle, documented in that package's README).

`tools/browser.mjs` does this for you in `ensureNssLibraries()`:

1. brotli-decompress `bin/al2023.tar.br` → `$TMPDIR/sparticuz-nss/al2023.tar`
2. `tar -xf` into `$TMPDIR/sparticuz-nss/` (`libnspr4.so`, `libnss3.so`,
   `libfreebl3.so`, `libsoftokn3.so`, `libexpat.so`, … under `lib/`)
3. prepend that `lib/` to `LD_LIBRARY_PATH` before launching

So `node tools/browser.mjs …` just works after `npm install`. If the archive is
missing, the script prints the `ldd` "not found" list instead of failing
silently. It requires glibc ≥ 2.34 (the sandbox has it).

### Alternative: build NSS from source (slow, not needed here)

Only useful if the bundle cannot be used (e.g. blocked network at install time).
It takes ~15–20 minutes and needs gyp + ninja on `PATH`:

```bash
git clone --depth 1 https://github.com/mozilla/nspr.git /tmp/nspr
git clone https://github.com/nss-dev/nss.git /tmp/nss-src
SPARSE="lib nss-tool gtests help.txt mach manifest.mn nss.gyp"
(cd /tmp/nss-src && git checkout HEAD -- $SPARSE)

# NSS needs gyp + ninja on PATH; neither is installable from apt here.
git clone --depth 1 https://codeload.github.com/ninja-build/ninja/zip/refs/heads/master
(cd ninja-master && python3 configure.py --bootstrap)
npm i --no-save node-gyp@13
mkdir -p /tmp/bin
printf '#!/bin/sh\nexec python3 /tmp/node_modules/node-gyp/gyp/gyp_main.py "$@"\n' > /tmp/bin/gyp
chmod +x /tmp/bin/gyp
ln -sf /tmp/ninja-master/ninja /tmp/bin/ninja

cd /tmp/nss-src
DIST=/tmp/nss-dist PATH=/tmp/bin:$PATH ./build.sh --dist=/tmp/nss-dist -o --disable-tests
```

The build finishes with a harmless `sed: can't read …/nss.pc.in`; the libraries
in `$DIST/Release/lib` are complete. Point Chromium at them with
`LD_LIBRARY_PATH=/tmp/nss-dist/Release/lib node tools/browser.mjs …`.

In GitHub Actions the same problem is solved with plain `apt-get`
(`libnss3 libnspr4 …`) — see `ci/github-actions.yml`.

## Reproducibility rules

- A world is a pure function of the seed string, rolled once by
  `core/WorldGenerator`. Do not add randomness outside it; if a subsystem needs
  its own stream, use `rng.fork('<name>')`.
- `Math.random()` is banned in live code. It is only tolerated in dead files.
- The `seed → world` mapping changed in the decomposition PR. The reason, the
  verified-identical list and the options for restoring the old mapping are in
  [REFACTOR-NOTES.md](REFACTOR-NOTES.md). Do not "fix" the difference by
  reintroducing a shared mutable stream.

## Dead code inventory

These files are kept deliberately (they document earlier experiments and are
useful references) but are **not** imported by the shipped bundle. They keep
`@ts-nocheck`, they are excluded from coverage, and they must not be "fixed" as
part of a refactor. Do not delete them without asking.

| File                                                                     | What it is                                                          |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `scene/PlanetEarth.ts`                                                   | the pre-procedural, texture-mapped Earth (406 lines of legacy code) |
| `scene/SimplePlanet.ts`, `scene/SimpleNebula.ts`                         | first `window.renderer`-based prototypes                            |
| `scene/SkyBox.ts`, `scene/SkyStars.ts`                                   | cubemap sky / point-star experiments                                |
| `scene/SpinningBox.ts`                                                   | renderer smoke-test object                                          |
| `scene/Water.ts`                                                         | unused water sphere                                                 |
| `scene/CityLights.ts`, `scene/CloudShadow.ts`                            | unimplemented experiments                                           |
| `tools/StarEnvMap.ts`                                                    | env map whose shaders were never wired to a material                |
| `utils/loadTexture.ts`                                                   | texture-loading helper superseded by `AbstractCanvasTexture`        |
| `main/mainVR.ts`, `main/mainWagner.ts`, `views/AbstractVRApplication.ts` | alternate entry points (VR / Wagner post-processing)                |

Live code path: `index.ts` → `main/main.ts` → `scene/*` (except the table
above), `core/*`, `config/*`, `ui/*`, `tools/*` (except `StarEnvMap`).

## Bundle and external requests

Everything the page needs is bundled or copied; a production build must not make
a single cross-origin request. This is easy to regress by adding a `<link
href="https://…">` to `src/templates/index.html`.

- Baseline before this was fixed: `fonts.googleapis.com` (5 requests) +
  `cdnjs.cloudflare.com` (Material Design Lite) on every load. None of it was
  referenced by the markup; typography is Inter.
- Fonts: `@fontsource/inter` (`latin-400.css` / `latin-700.css`, imported from
  `src/scss/index.scss`). The `woff2?` rule in `webpack.config.cjs` emits them to
  `assets/fonts/`. Do not re-add a Google Fonts `@import`.
- Bootstrap's stylesheet is **not** imported. If you need a component class,
  copy the rule into `_bootstrap-overrides.scss` instead of re-importing the
  framework (221 KiB of CSS for three classes).
- `dist/` weights at the time of writing: runtime 1.3 KiB, vendor 642 KiB
  (Three.js), main 129 KiB, CSS 3.8 KiB, fonts 194 KiB, flare textures 358 KiB.
- No source maps in production (`SOURCE_MAPS=true npm run build`, i.e.
  `npm run build:debug`, when you need them); they used to add 3.5 MiB.
- `performance.maxAssetSize` / `maxEntrypointSize` in `webpack.config.cjs` are
  raised to 800/1200 KiB because Three.js alone exceeds the 244 KiB default.
  A clean build therefore prints **no warnings** — treat any new one as a
  regression.
- Check for stray requests with a headless run: `page.on('request')` and look
  for anything that is not `localhost:8080`.
- JavaScript module formats are explicit: the package is ESM, so Node
  CommonJS configs use `.cjs` (currently `webpack.config.cjs`). ESM TypeScript
  config imports use explicit extensions and derive paths from `import.meta.url`.
- Visual regressions are checked against the tracked baseline in
  `tests/visual/baselines/`. The `visualTest=1` URL flag freezes scene motion;
  see `tests/visual/README.md` for the fixed seed, viewport, 0.2% threshold, and
  reproduction command. CI uploads the render and
  diff on both pass and failure.
- Dependencies: `load-img`, `webvr-polyfill`, `webvr-ui` (only referenced by
  dead-code files) and `core-js` (babel runs without `useBuiltIns`, so nothing
  imports it) were removed. The production bundle is byte-identical with and
  without them — verify by comparing the content hashes after any future
  dependency change. `allowScripts` in `package.json` only lists
  `@parcel/watcher` (sass); stale entries for packages no longer in the tree
  were dropped.

## CI workflow

The workflow lives in `ci/github-actions.yml` because the automation token in
this environment cannot push to `.github/workflows/`. Install it with
`mkdir -p .github/workflows && cp ci/github-actions.yml .github/workflows/ci.yml`
using a token that has the `workflows` scope.

## Conventions introduced by the refactor

- Layers: `core/` (pure logic: `Rng`, `Seed`, `UrlState`, `WorldGenerator`,
  `RenderQueue`, `math`), `config/` (named defaults), `scene/` (three.js
  objects), `tools/` (textures and env maps), `ui/` (GUI types, HUD, loading
  bar), `views/` (application shell).
- No ambient globals: scene objects receive a `*Context` object
  (`PlanetContext` = renderer, render queue, camera, light, rng,
  worldGenerator, seed, gui). Do not add `window.rng` / `window.gui` /
  `window.renderer` reads.
- Randomness comes from `Rng`. `fork(label)` derives a child seed from the
  parent's seed **key**, not from the parent's cursor, so sibling forks are
  independent of call order. `Math.random()` is banned outside dead code — it
  broke seed reproducibility.
- New modules get real types, no `@ts-nocheck`; the live tree is fully
  typechecked.
- Tests for legacy `@ts-nocheck` classes use the structural interfaces in
  `tests/helpers/types.ts`; delete those interfaces once a class is typed.
- Dead files (see the inventory above) stay out of coverage and out of the
  bundle; see `AGENTS.md` before touching them.
