# Visual regression baseline

`baselines/planet-seed-ezrohzo-esogam.png` is the pinned 1280×800 reference
render for `?seed=Ezrohzo%20Esogam`, captured after the planet's bake queue drains.
This baseline preserves the project's approved rendering from before the bundle
cleanup. It is tracked intentionally: unlike ordinary screenshots, this image
is a test fixture used by CI. Its SHA-256 is
`d7e78187e6d5593021ca36fc0c8c6e09ddcff46e254e8a68169efeace4d38f0b`.

CI renders the **production** bundle with headless Chromium / SwiftShader and
compares it with this reference. A maximum of 0.2% changed pixels is allowed to
absorb the small rasterization differences between runs/platforms; the current
same-machine repeat differs by five pixels out of 1,024,000. The measured
baseline-to-current difference ranges from 37 to 39 pixels across development
and production captures.

To reproduce locally, start the app with `npm start`, then run:

```bash
mkdir -p artifacts
node tools/browser.mjs \
  --url "http://localhost:8080/?seed=Ezrohzo%20Esogam" \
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
