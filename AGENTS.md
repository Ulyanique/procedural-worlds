# Notes for AI agents and maintainers

Practical, environment-specific knowledge that is easy to rediscover and
expensive to get wrong. Product documentation lives in [README.md](README.md)
and [CONTRIBUTING.md](CONTRIBUTING.md).

---

## Toolchain gotchas

| Symptom                                                                                   | Cause                                                                                                            | Fix                                                                                                                                             |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `eslint` reports `Parsing error: The 'useBuiltIns' option has been removed` on every file | a root `.babelrc` with a Babel 6-era preset. `@babel/eslint-parser` picked it up and it shadowed everything else | keep a single `babel.config.json` (no `.babelrc`) and pass `requireConfigFile: false` in `eslint.config.js`                                     |
| webpack fails with `Can't resolve 'regenerator-runtime/runtime'`                          | same stale `.babelrc` with `useBuiltIns: 'usage'`                                                                | same fix as above                                                                                                                               |
| `typescript-eslint` refuses to load                                                       | it pins `typescript <6.1`, the repo builds with TypeScript 7                                                     | lint uses `@babel/eslint-parser` + prettier; **do not** run `tsc --noEmit` through the lint pipeline, it is a separate `npm run typecheck` step |
| `Cannot find module 'app'` while running `tsc`                                            | TypeScript 7 (tsgo) resolves bare imports inside shaders differently                                             | `src/ts/**` is still `@ts-nocheck`; only `tests/**` is typechecked today                                                                        |
| `import Stats from 'stats.js'` yields `{}`                                                | `stats.js` is UMD; the namespace import has no constructor                                                       | use a **default** import (already done in `AbstractApplication`)                                                                                |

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
- `tests/helpers/**` — `window.*` global installer, structural types for
  `@ts-nocheck` classes, `RenderQueue` flusher
- `tests/tools/glslifyPlugin.ts` — Vite plugin that compiles the webpack inline
  loader syntax (`!raw-loader!glslify-loader!…`) so shader imports work in tests
- `tests/setup/index.ts` — backs jsdom `<canvas>` with `@napi-rs/canvas`, so
  texture generators can be asserted on real pixels

Coverage thresholds only ratchet **upwards**. When you raise one, update
`tests/README.md` in the same commit.

## Visual checks with headless Chromium

`@sparticuz/chromium` + `playwright-core` provide a browser in this sandbox
without the Playwright download CDN. `tools/browser.mjs` wraps them.

```bash
# terminal 1
npm run dev -- --no-open

# terminal 2 — requires LD_LIBRARY_PATH when NSS/NSPR are not system-wide
LD_LIBRARY_PATH=/tmp/nss-dist/Release/lib \
  node tools/browser.mjs \
    --url "http://localhost:8080/?seed=Ezrohzo%20Esogam" \
    --wait-for "#planetName" \
    --screenshot artifacts/planet.png \
    --timeout 240000 --settle 20000
```

The script prints console errors and uncaught page errors as JSON, so it also
works as a smoke test. WebGL 2 runs on SwiftShader — expect single-digit FPS and
give the planet bake 10–20 s before screenshotting (`--settle`).

### Bringing up Chromium from scratch

`@sparticuz/chromium` ships the browser but **not** `libnspr4`/`libnss3`. When
`apt-get` mirrors are unreachable (this sandbox only allows npm, PyPI and
GitHub), build NSS from source:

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
in `$DIST/Release/lib` are complete. Export
`LD_LIBRARY_PATH=/tmp/nss-dist/Release/lib` for Chromium.

The sparse `git checkout` of a large repo can take ~10 minutes; prefer cloning
with `--depth 1` and checking out only the directories listed above.

In GitHub Actions the same problem is solved with plain `apt-get`
(`libnss3 libnspr4 …`) — see `ci/github-actions.yml`. Only this sandbox lacks
the mirrors.

## CI workflow

The workflow lives in `ci/github-actions.yml` because the automation token in
this environment cannot push to `.github/workflows/`. Install it with
`mkdir -p .github/workflows && cp ci/github-actions.yml .github/workflows/ci.yml`
using a token that has the `workflows` scope.

## Conventions introduced by the refactor

- `src/ts/**` is being migrated off ambient `window.*` globals in stages; do not
  add new `window.rng` / `window.gui` / `window.renderer` reads.
- New modules get real types, no `@ts-nocheck`.
- Tests for legacy `@ts-nocheck` classes use the structural interfaces in
  `tests/helpers/types.ts`; delete those interfaces once the class is typed.
- Legacy entry points (`mainVR`, `mainWagner`, `AbstractVRApplication`) are kept
  for reference but excluded from coverage and not part of the shipped bundle.
