# Continuous integration

`ci/github-actions.yml` is the GitHub Actions workflow definition intended for
pull requests and pushes to `main`. It is stored outside `.github/workflows/`
because the current automation token cannot push that path; install it using
the steps below to enable GitHub Actions. Once installed, it runs:

1. `npm run lint` — ESLint + Prettier
2. `npm run typecheck` — `tsc --noEmit`
3. `npm run test:coverage` — Vitest with the coverage gate
4. `npm run build` — production webpack bundle
5. headless Chromium render of a fixed seed, compared with the pinned visual baseline; the candidate and diff are uploaded as artifacts

## Installing the workflow

The automation token used by the agent does not carry the `workflows` scope, so
the file cannot be pushed to `.github/workflows/` automatically. Either:

```bash
mkdir -p .github/workflows && cp ci/github-actions.yml .github/workflows/ci.yml
```

and commit it from a machine whose token has the `workflows` permission, or add
the file through the GitHub web UI. The lint/typecheck/unit/build gate is
available locally via `npm run check`; the headless visual comparison can be
reproduced with the commands in [`tests/visual/README.md`](../tests/visual/README.md).
