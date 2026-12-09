# Procedural Worlds — Design & Architecture

Technical reference for contributors. For a user-facing overview see [README.md](README.md).

---

## Tech Stack

| Layer       | Technology                                             | Version |
| ----------- | ------------------------------------------------------ | ------- |
| Rendering   | [Three.js](https://threejs.org/), WebGL                | r186+   |
| Shaders     | GLSL via [glslify](https://github.com/glslify/glslify) | 7.x     |
| Noise (CPU) | `simplex-noise`, `alea`, `seedrandom`                  | —       |
| Noise (GPU) | `glsl-noise`, `glsl-worley`, `glsl-atmosphere`         | —       |
| UI          | `lil-gui`, Bootstrap 5                                 | —       |
| Build       | Webpack 5, Babel 8, TypeScript 7                       | —       |
| Dev server  | webpack-dev-server 6                                   | —       |

---

## Source Layout

```
src/ts/
  index.ts            — entry point; DOM-ready boot + WebGL probe, starts main/main.ts
  core/               — engine-free logic: Rng, Seed, UrlState, WorldGenerator,
                        RenderQueue, math, host/CanvasSurface (BakeTarget types)
  config/             — named defaults (planet, appearance, post-processing)
  main/               — top-level modes
    main.ts           — standard WebGL mode (the shipped one)
    mainVR.ts         — archived WebVR prototype — kept, dependencies removed, not bundled
    mainWagner.ts     — post-processing variant — kept, not bundled
  scene/              — Three.js scene objects (one class per visual element)
  shaders/            — GLSL shader pairs (.frag / .vert) + glslify partials
  tools/              — GPU texture generators (AbstractCanvasTexture, env maps)
  ui/                 — DOM and GUI: LoadingBar, Hud, gui types
  utils/              — small helpers (WebGL probe, ColorGUIHelper, loadTexture)
  views/              — application shell (AbstractApplication)
```

Dependency direction is one-way: `core` ← `config` ← `scene`/`tools` ← `main`.
Nothing reads `window.rng`/`window.gui` any more: scene classes receive a
context object (`PlanetContext` in `scene/Planet.ts`) with the renderer, render
queue, camera, light, RNG, world generator, seed and GUI.

Files that are **not** part of the shipped bundle (kept for reference) are
listed in the dead-code inventory in [AGENTS.md](AGENTS.md).

---

## Generation Pipeline

Each new seed runs the following sequence, orchestrated by `RenderQueue` to serialise async GPU uploads:

1. **Seed initialisation** — a seed string (e.g. `"Ezrohzo Esogam"`) initialises a seeded PRNG chain via `seedrandom` + `Alea`. All downstream random choices (biome palette, water level, atmosphere tint, cloud density, nebula colours) derive from this chain, making every world fully deterministic and shareable via `?seed=…`.

2. **Cube-face texture bake** — six cube-face render targets are drawn onto a `WebGLCubeRenderTarget`. Each face runs noise (Simplex FBM with selectable fractal type: Ridged, Inverse-Ridged, Domain-Warp, Cloud) through a biome lookup keyed on water level, moisture, and elevation. This produces four per-face maps baked in a single pass: colour, normal, roughness, and displacement.

3. **Planet mesh** — a `SphereGeometry` with `MeshStandardMaterial` receives the baked cube maps. Displacement scale and normal scale are GUI-tunable at runtime.

4. **Atmosphere shell** — a slightly larger sphere wraps the planet using a Rayleigh-style scattering shader (`atmosphere.frag/vert`). Scatter colour is seeded toward the planet's water colour. An optional `AtmosphereRing` adds an equatorial ring.

5. **Cloud shell** — a second sphere at cloud altitude renders a noise-based cloud env map (`cloudMap.frag`) with soft-edge fading and parallax depth shading (`cloud.frag`). Cloud density and coverage are GUI-tunable.

6. **Nebula skydome** — a `NebulaEnvMap` bakes a procedural cube texture from layered noise; this is applied to a large inverted sphere. Star density in `SkyStars` is modulated by the nebula map's brightness.

7. **Sun & lens flare** — `Sun` renders with a custom `SunTexture` and a randomised multi-layer `Lensflare` (rings, blurs, glows). Position and intensity are seed-derived.

8. **City lights** — `CityLights` renders an additive night-side layer using a noise map keyed to low-elevation, low-roughness terrain.

---

## Shader Organisation

Shaders live in `src/ts/shaders/` and are bundled by `glslify-loader` + `raw-loader`. glslify `#pragma glslify` imports are used for reusable noise and utility partials:

| Partial                   | Purpose                                    |
| ------------------------- | ------------------------------------------ |
| `noise.*`                 | Simplex 2D/3D noise base                   |
| `noiseMap.*`              | FBM variants (Ridged, Domain-Warp, Cloud)  |
| `normalMap.*`             | Finite-difference normal from height field |
| `roughnessMap.*`          | Roughness from height + slope              |
| `flowNoiseMap.*`          | Flow-distorted noise for clouds/nebula     |
| `textureMap.*`            | Biome colour lookup                        |
| `stars.*`                 | Star field density from noise              |
| `water.*`                 | Specular water layer                       |
| `atmosphere.*`            | Rayleigh + Mie scattering                  |
| `atmosRing.*`             | Ring scattering variant                    |
| `glow.*`                  | Additive glow pass                         |
| `cityLights.*`            | Night-side emissive layer                  |
| `nebulaMap.*`             | Layered nebula noise                       |
| `cloudMap.*` / `clouds.*` | Cloud env map + cloud shell                |

---

## GPU Texture Tools (`src/ts/tools/`)

All extend `AbstractCanvasTexture` or `AbstractEnvMap`:

| Class             | Output                             |
| ----------------- | ---------------------------------- |
| `BiomeTexture`    | Colour + displacement cube map     |
| `NormalEnvMap`    | Normal cube map from height        |
| `RoughnessEnvMap` | Roughness cube map                 |
| `CloudEnvMap`     | Cloud density cube map             |
| `NebulaEnvMap`    | Nebula colour cube map             |
| `NoiseEnvMap`     | Raw noise cube map (shared base)   |
| `StarEnvMap`      | Star field cube map                |
| `SunTexture`      | 2D sun disc texture                |
| `TextureEnvMap`   | Passthrough from an external image |

---

## RenderQueue

`core/RenderQueue.ts` serialises all async GPU texture uploads. Because `WebGLCubeRenderTarget` renders must complete before dependent materials are assigned, the queue ensures ordering without blocking the main thread. Each item is a `() => Promise<void>` pushed by scene objects; the queue drains one item per frame tick.

---

## Build Configuration

The Webpack config (`webpack.config.cjs`) handles:

- **TypeScript** via `babel-loader` (Babel 8 + `@babel/preset-typescript`) — no `tsc` emit, type-checking is a separate `npm run typecheck`
- **Module formats** — the package is explicit ESM (`"type": "module"`); the CommonJS Webpack config uses `.cjs` so Node and Vitest do not have to guess
- **Three.js alias** — `three$` resolves to `three/build/three.module.js` to ensure a single instance
- **GLSL** — `.glsl/.frag/.vert` files in `src/ts/shaders/` go through `raw-loader` → `glslify-loader` with `glslify-hex` transform
- **CSS** — SCSS compiled via `sass-loader` → `css-loader` → `MiniCssExtractPlugin`; cssnano minimises in production with `svgo: false` (its SVG optimiser trips on URL-encoded `data:image/svg+xml` values)
- **Fonts** — Inter is self-hosted through `@fontsource/inter` (latin 400/700) and emitted to `assets/fonts/`; the build never reaches out to `fonts.googleapis.com`
- **Assets** — images inlined as data URLs below 8 KiB, emitted to `assets/textures/` above
- **Copied assets** — only `src/assets/textures/flare/` is copied to `dist/` (the lens flare builds texture paths at runtime); every other texture is imported by a module and bundled on demand
- **Vendor split** — `node_modules/` chunked into a separate `vendor.[hash].js` (~640 KiB, almost all of it Three.js)
- **Output** — `dist/` with content-hash filenames; `output.clean: true` removes stale files. Production builds ship **no source maps**; use `npm run build:debug` when you need them.

No CSS framework is imported any more. The page uses `.container`, `.text-center`, `.btn` and `.btn-primary`, which are defined in `src/scss/_bootstrap-overrides.scss`; the rest of the styling is id-based in `_global.scss`.

---

## Archived VR Prototype

`mainVR.ts` extends `AbstractVRApplication`; the old prototype used `webvr-polyfill` + `webvr-ui` to provide a WebVR enter button. It is retained as historical reference code, is not reachable from the shipped entry point, and those packages are intentionally not installed. The current app has no VR mode. To revive the prototype, restore the packages and add a dedicated, tested entry point.
