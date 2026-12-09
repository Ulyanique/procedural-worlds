# Visual regression baseline

`baselines/planet-seed-ezrohzo-esogam.png` is the pinned 1280×800 production
render for `?seed=Ezrohzo%20Esogam&visualTest=1`, captured after the planet's bake
queue drains. This opt-in mode disables camera and scene rotation, atmosphere
drift, star twinkle, and the FPS overlay so bake timing cannot shift the frame.
Normal page loads keep all animation enabled. The baseline is tracked
intentionally as a CI fixture; its SHA-256 is
`7c8afecd37b33adc13aa29d70e463645584e6a1118c514c22be05c6aa9b60b29`.

CI renders the production bundle with headless Chromium / SwiftShader and
compares it with this reference. The 0.2% changed-pixel allowance is for
small rasterization differences between environments. Two consecutive
same-machine production captures in visual-test mode were pixel-identical.

To reproduce locally, start the app with `npm start`, then run:

```bash
mkdir -p artifacts
node tools/browser.mjs \
  --url "http://localhost:8080/?seed=Ezrohzo%20Esogam&visualTest=1" \
  --wait-until-baked \
  --screenshot artifacts/current-planet.png \
  --timeout 300000 \
  --settle 2500
node tools/compare-shots.mjs \
  tests/visual/baselines/planet-seed-ezrohzo-esogam.png \
  artifacts/current-planet.png \
  --threshold 0.002 \
  --diff artifacts/visual-diff.png
```

Review `artifacts/visual-diff.png` and the candidate before changing the
baseline. Update this reference only for an intentional, reviewed visual change;
keep the same viewport, seed, wait-until-baked condition, and explain the new
render in the PR.
