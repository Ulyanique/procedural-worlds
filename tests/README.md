# Tests

```bash
npm run test            # run once
npm run test:watch      # watch mode
npm run test:coverage   # with v8 coverage + thresholds
```

## What is covered today

| Area | File | Notes |
| --- | --- | --- |
| Render queue scheduling | `unit/utils/RenderQueue.test.ts` | one action per frame, callback chaining, progress bar |
| Canvas textures | `unit/tools/CanvasTextures.test.ts` | real 2D canvas via `@napi-rs/canvas`, pixel readback, seed reproducibility |
| Cube-face env maps | `unit/tools/EnvMaps.test.ts` | shared base-class contract, per-face uniforms, render-target lifecycle |
| Shaders | `unit/shaders/Shaders.test.ts` | every `.frag`/`.vert`/`.glsl` compiles through glslify and has a `main` |
| Planet | `unit/scene/Planet.test.ts` | randomised ranges, seeded determinism, material wiring, resolution → normal scale |
| Scene shells | `unit/scene/SceneObjects.test.ts` | atmosphere/ring/glow/nebula/stars/sun contracts; contains an `it.fails` for a known determinism defect |
| URL + seed state | `unit/app/urlState.test.ts` | query-string round-tripping and the seed-word generator |

## Conventions

- Prefer behaviour over implementation: assert on what the renderer does
  (uniforms, materials, pixel colours), not on private call order.
- Use `installAppGlobals()` from `tests/helpers/globals.ts` for anything that
  still reads `window.rng`, `window.renderQueue`, etc.
- Use `flushRenderQueue()` / `globals.flush()` to drain queued GPU work
  synchronously instead of waiting for animation frames.
- Known-broken behaviour gets `it.fails(...)` with a comment and a ticket in the
  PR description, never a silent skip.

## Coverage policy

Thresholds in `vitest.config.ts` are a floor and only move up. The refactor
raises them in steps: after the `core/` extraction, after the scene split, and
once the globals are gone. Update this file whenever a threshold changes.
