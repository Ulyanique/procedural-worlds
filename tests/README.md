# Tests

```bash
npm run test            # run once
npm run test:watch      # watch mode
npm run test:coverage   # with v8 coverage + thresholds
```

## What is covered today

| Area                    | File                                | Notes                                                                                                           |
| ----------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Seeded RNG              | `unit/core/Rng.test.ts`             | reproducibility per seed, `range`/`int`/`chance`/`pick`/`shuffle` bounds, `fork()` independence from call order |
| World generation        | `unit/core/WorldGenerator.test.ts`  | `generate(seed)` shape and ranges, determinism, water-colour helpers                                            |
| Render queue scheduling | `unit/core/RenderQueue.test.ts`     | one action per frame, callback chaining, progress bar                                                           |
| URL + seed state        | `unit/app/urlState.test.ts`         | query-string round-tripping, `pushState` behaviour, seed-word generator                                         |
| Canvas textures         | `unit/tools/CanvasTextures.test.ts` | real 2D canvas via `@napi-rs/canvas`, pixel readback, seed reproducibility                                      |
| Cube-face env maps      | `unit/tools/EnvMaps.test.ts`        | shared base-class contract, per-face uniforms, render-target lifecycle                                          |
| Shaders                 | `unit/shaders/Shaders.test.ts`      | every `.frag`/`.vert`/`.glsl` compiles through glslify and has a `main`                                         |
| Planet                  | `unit/scene/Planet.test.ts`         | randomised ranges, seeded determinism, material wiring, resolution → normal scale, GUI folder contract          |
| Scene shells            | `unit/scene/SceneObjects.test.ts`   | atmosphere/ring/glow/nebula/stars/sun contracts                                                                 |

## Visual regression

The headless Chromium visual check compares a fixed-seed render against the
tracked baseline in [`visual/README.md`](visual/README.md). It uses the opt-in
`visualTest=1` query to disable animation and the FPS overlay, a 1280×800
viewport, and a 0.2% changed-pixel allowance for software-rasterizer variation.
CI uploads both the candidate and a red/grey diff image; update the baseline
only for a reviewed, intentional visual change.

## Conventions

- Prefer behaviour over implementation: assert on what the renderer does
  (uniforms, materials, pixel colours), not on private call order.
- Use `createSceneFixture(seed)` from `tests/helpers/scene.ts` for scene
  objects; it wires a real `Rng`/`WorldGenerator`, camera, light and a renderer
  stub without touching `window`. `installAppGlobals()` in
  `tests/helpers/globals.ts` is only for the dead legacy classes.
- Use `flushRenderQueue()` / `globals.flush()` to drain queued GPU work
  synchronously instead of waiting for animation frames.
- Known-broken behaviour gets `it.fails(...)` with a comment and a ticket in the
  PR description, never a silent skip.

## Coverage policy

Thresholds in `vitest.config.ts` are a floor and only move up. Current floor:
**statements 96 / branches 85 / functions 90 / lines 96** (actual: 97.5 / 87.9 /
91.8 / 97.9, 333 tests). The remaining gaps are deliberate: WebGL renderer
internals that only exist in a real context, and a couple of defensive
branches in `index.ts` / `utils/WebGL.ts`.

Files listed in the dead-code inventory in `AGENTS.md` are excluded from
coverage: they are not part of the bundle, and counting them only masks the
coverage of live modules. Adding a test that exercises one of them is still
allowed — it just does not move the number.

Update this file whenever a threshold changes.
