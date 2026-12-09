# Refactor notes: what changed and what is bit-identical

Companion to PR 2 (decomposition). Everything below was checked on a real
headless Chromium build (see `AGENTS.md` → _Visual checks with headless
Chromium_), not only in unit tests.

## Why the refactor touches randomness at all

Before: one global `window.rng` stream was read by every subsystem in whatever
order the constructors and `render()` calls happened to run, plus `Math.random()`
in `Stars`, `Sun` and `generateNewSeed()`. Consequences:

- adding one draw anywhere silently reshuffles the whole world;
- the star field and the lens flare were **not** reproducible from `?seed=`;
- two runs of the same seed in the same browser tab gave different stars.

After: `core/WorldGenerator` rolls **all** decisions for a world once, and each
subsystem gets its own stream via `Rng.fork('clouds' | 'sun' | 'biome' | …)`.
`fork()` is derived from the seed key, not from the parent's cursor, so the
draws of one subsystem cannot shift another. `Math.random()` is gone from the
live code path.

## Verified identical

| Property                                                                    | How it was checked                                                    |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Sphere construction (`BoxGeometry` → normalised sphere)                     | `scene/sphereGeometry.ts`, same segments/radius as before             |
| Shell radii (clouds 1060 @1.06, atmosphere 1120, ring 1050, glow 1050)      | `config/appearance.ts`, asserted in `Planet.test.ts`                  |
| GUI: every folder and control, incl. Planet / Height Noise / Moisture Noise | screenshot diff of the panel region; `Planet.test.ts` folder contract |
| Bake pipeline order and resolution                                          | `Planet.queueBakes()`, `RenderQueue` action count per pass            |
| Sun/nebula/star/atmosphere _ranges_                                         | unit tests pin the envelopes, not just the types                      |
| URL contract (`?seed=`, `pushState`, `popstate`, Space, `New`)              | `unit/app/Main.test.ts`                                               |
| Determinism of a rolled world                                               | two `WorldGenerator('seed')` instances produce identical params       |

## Fixed in passing (behaviour bugs the tests caught)

- **Every colour picker in the GUI was dead.** The panels called
  `addColor({ color: params.x }, 'color')` — a throw-away object literal — so
  lil-gui wrote the new hex string into the literal and the real `THREE.Color`
  (or the light's `{r,g,b}`) never changed. All seven pickers (planet water,
  atmosphere, ring, clouds, glow, sun, and both light colours) now go through
  `utils/ColorGUIHelper`; verified in the browser by driving the water swatch
  and watching the ocean turn red.
- **The seed's words were not seeded.** `random-lorem` draws from `Math.random()`,
  so only the word _count_ depended on the RNG; `generateSeed(rng)` now routes
  `Math.random` through the stream for the duration of the call and restores it.
- **`H` never toggled the overlay** (`keyCode === '72'` compared a string),
  and the GUI seed field committed on every keystroke instead of `onFinishChange`.

## Not identical: the `seed → world` mapping

A given `?seed=…` now produces a **different planet** than before the refactor.
Both are stable and shareable, but they are not the same world.

Cause: the old code drew from one interleaved stream
(`NebulaTexture` → `Nebula` → `SunTexture` → `Planet` → `BiomeTexture` →
clouds → atmosphere → ring → glow → planet noise → cloud map → cube bakes),
sometimes _inside_ the texture generators. The new code draws a compact,
ordered parameter set up front and gives each subsystem an independent stream,
which is exactly what makes the draws order-insensitive. There is no way to get
both properties at once for an already-published seed.

Also intended fixes that change the result:

- `Stars` and `Sun` used `Math.random()` — now seeded, so their output differs
  from any previous run (they were never reproducible to begin with).
- `Planet` no longer calls `Math.random()` through `randRange` for the water
  colour, so the ocean hue is a pure function of the seed.
- `BiomeTexture`'s stream is `fork('biome')` instead of "wherever the global
  cursor happened to be", so the same palette is drawn from a fresh stream.

Old screenshots still exist for the visual comparison of _composition_ (radius,
framing, GUI, effects), but they cannot be used as a pixel baseline for the
same seed. Any baseline pinned from now on is stable: two consecutive captures
of the current build differ by ~5 pixels out of 1 024 000 (antialiasing).

## The bundle no longer depends on the network

The production bundle was 994 KiB of JS+CSS plus **8.45 MiB of copied textures**,
and every page load made six blocking cross-origin requests to
`fonts.googleapis.com` and `cdnjs.cloudflare.com`.

| Change                                                           | Effect                                                                                                      |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| dropped the unused CDN `<link>`s from `src/templates/index.html` | −6 blocking requests; nothing referenced MDL, Roboto, Lato, Raleway or Material Icons                       |
| self-hosted Inter via `@fontsource/inter`                        | the same font, 194 KiB on disk, zero third-party requests                                                   |
| dropped the full Bootstrap stylesheet                            | −218 KiB CSS; the page only used `.container`, `.text-center`, `.btn`, `.btn-primary`, now four local rules |
| copied only `textures/flare/`                                    | −8.09 MiB of assets that only the reference scenes (`PlanetEarth`, `SkyBox`) imported                       |
| no source maps in production                                     | `dist/` 4.7 MiB → 1.4 MiB; `npm run build:debug` brings them back                                           |
| `performance` limits matched to Three.js                         | build prints zero warnings instead of five unfixable ones                                                   |
| removed `ProvidePlugin` (jQuery) and `ify-loader`                | both were dead: no `$` in `src/`, no browserify-transform glsl packages left                                |

Verified visually against the pinned baseline with
`node tools/compare-shots.mjs artifacts/unit-cov-planet.png artifacts/css-after5.png`
on the same seed: **37 differing pixels out of 1 024 000** (antialiasing), i.e.
the page still renders identically.

## Dependencies that nothing imports

Four packages were either referenced only by code that never reaches the bundle
or unused entirely, and were uninstalled:

| Package          | Only referenced by                                                  |
| ---------------- | ------------------------------------------------------------------- |
| `load-img`       | `utils/loadTexture.ts` (dead code)                                  |
| `webvr-polyfill` | `views/AbstractVRApplication.ts` (dead code)                        |
| `webvr-ui`       | `views/AbstractVRApplication.ts` (dead code)                        |
| `core-js`        | nothing — babel runs without `useBuiltIns`, so it is never imported |

The dead files were **not** touched: they still typecheck via the shims in
`src/types/untyped.d.ts`, and webpack never resolves their imports because
they are unreachable from `src/ts/index.ts`. The production build output is
**byte-identical** before and after the removal — the content hashes
(`main.528e2b3c…`, `vendor.8bf3d91e…`) and 777 KiB entrypoint did not move. A
fresh headless render on the same seed had no console/page errors and differed
from the local reference capture in use at that stage by **38 / 1 024 000
pixels** (0.0037%, within the 0.2% tolerance). `package-lock.json` lost 93 lines,
and the stale `allowScripts`
entries (imagemin binaries and `core-js`, none of which are installed) were
dropped.

## Visual regression is now reproducible

The fixed-seed production render is pinned at
`tests/visual/baselines/planet-seed-ezrohzo-esogam.png` (1280×800). The new
opt-in `visualTest=1` mode disables camera/scene rotation, atmosphere drift,
star twinkle, and the FPS overlay; normal page loads are unchanged. CI waits for
the production bake to finish and compares against this frame with a 0.2%
changed-pixel allowance for cross-environment rasterization. Two consecutive
same-machine captures in visual-test mode were pixel-identical. CI uploads both
the candidate and a diff image whether the comparison passes or fails. The
comparator reports the raw ratio and percent so small differences are not
rounded down to zero. The baseline should only change with a reviewed visual
design update.

## Explicit JavaScript module formats

The gate also exposed Node/Vitest warnings caused by an ESM config being
implicitly reparsed as CommonJS, plus Vite's future native-loader compatibility
warning. The package now declares `"type": "module"`; the CommonJS Webpack
configuration is explicitly `webpack.config.cjs`; and `vitest.config.ts` uses
`import.meta.url`, an explicit `.ts` import, and `allowImportingTsExtensions`.
This removes both the Node module-type warning and Vite config-loader warnings.
The visual-test mode is explicitly opt-in; regular page loads retain the existing
animation settings. `npm run lint`, `npm run typecheck`, and all 333 tests pass
without the configuration warnings. The vendor/runtime/CSS content hashes and
777 KiB entrypoint budget are unchanged; only the app entry adds the test-mode
switch.

## Decision

**Option 1 — accept the change** (confirmed with the project owner after the
visual diff was found). Old `?seed=` links keep working and keep resolving to a
stable world, but that world looks different from the pre-refactor one. Options
2 and 3 below stay on record in case the mapping ever has to be restored.

## Options if old seeds must keep their planets

1. **Accept the change** (chosen). Old links keep working and keep
   producing a stable world; only its appearance differs.
2. **Freeze the legacy stream.** Keep the old interleaved draw order behind a
   `legacy` flag: replay the historical calls (including the draws buried inside
   `NebulaTexture`/`SunTexture`/`BiomeTexture`) in the same order to rebuild the
   parameter set, then feed the new pipeline. Restores old worlds, costs one
   compatibility module and a permanent ordering constraint.
3. **Pin a `v2` marker.** Emit `?seed=…&v=2` from now on, treat links without
   `v` as legacy (option 2) and drop legacy support later.
