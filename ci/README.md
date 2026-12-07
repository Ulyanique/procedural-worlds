# Continuous integration

`ci/github-actions.yml` is the workflow that runs on every pull request and on
`main`:

1. `npm run lint` — ESLint + Prettier
2. `npm run typecheck` — `tsc --noEmit`
3. `npm run test:coverage` — Vitest with the coverage gate
4. `npm run build` — production webpack bundle
5. headless Chromium smoke test that renders `?seed=…` and uploads a screenshot

## Installing the workflow

The automation token used by the agent does not carry the `workflows` scope, so
the file cannot be pushed to `.github/workflows/` automatically. Either:

```bash
mkdir -p .github/workflows && cp ci/github-actions.yml .github/workflows/ci.yml
```

and commit it from a machine whose token has the `workflows` permission, or add
the file through the GitHub web UI. Everything the workflow runs is already
available locally via `npm run check`, so this only affects CI, not correctness.
