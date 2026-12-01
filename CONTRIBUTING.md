# Contributing to Patina

Thanks for helping. Bug reports, docs fixes, eval cases and code are all welcome.

## Before you start

- **Small fixes** (typos, docs, an obvious bug): just open a pull request.
- **Larger changes** (a new feature, a change to the spec or the patch format, a new storage
  or model adapter): open an issue first so we can agree on the approach before you write
  the code. [ARCHITECTURE.md](ARCHITECTURE.md) explains the design and its tradeoffs.
- **Security issues:** don't open a public issue. Report them privately through
  [GitHub security advisories](https://github.com/paulocerez/patina/security/advisories/new).

## Setup

You need Node 20 or newer and pnpm (the version is pinned in `package.json`; `corepack enable`
picks it up).

```sh
git clone https://github.com/<you>/patina.git   # your fork
cd patina
pnpm install
pnpm demo        # optional: API on :3001, app on http://localhost:5173
```

You don't need an Anthropic API key. Without `ANTHROPIC_API_KEY` the demo and the evals use
an offline keyword model.

## Repository layout

```
packages/core     @patina-ui/core     spec, manifest, patch engine (no dependencies)
packages/react    @patina-ui/react    renderer, hooks, headless primitives
packages/server   @patina-ui/server   request handler, Anthropic adapter, storage adapters
packages/cli      @patina-ui/cli      patina scan / check / lint / init-action
packages/action                    GitHub Action (bundled into packages/action/dist)
examples/demo                      vet clinic dashboard wired end to end
examples/quickstart                the README quick start, type-checked in CI
evals/                             eval cases and the runner
docs/                              guides, plus the generated API reference
```

## Before you open a pull request

CI runs all of these, and a pull request can't be merged until they pass. Run them locally
first:

```sh
pnpm lint                      # Biome; `pnpm format` fixes formatting
pnpm typecheck
pnpm test
pnpm build
pnpm eval --model offline      # eval set, offline baseline
```

CI also fails if generated files are stale. Commit the regenerated output when:

- you change `packages/action`: run `pnpm build` and commit `packages/action/dist`;
- you change public APIs or their doc comments: run `pnpm docs:api` and commit `docs/reference`;
- you change the demo's data endpoints: run
  `node packages/cli/bin/patina.js scan --root examples/demo` and commit `examples/demo/patina/`.

## Changesets

If your change affects a published package (`@patina-ui/core`, `react`, `server` or `cli`),
add a changeset:

```sh
pnpm changeset
```

Pick patch, minor or major, and write one or two sentences for the changelog. Commit the
generated `.changeset/*.md` file with your pull request. Changes that only touch docs, the
demo, evals or tests don't need one. Releases are cut by the maintainer, see
[docs/releasing.md](docs/releasing.md).

## Pull requests

- Keep each pull request to one change, and describe what it changes and why.
- Add or update tests for behavior changes. Bugs fixed in the patch engine or the model
  adapter usually deserve an eval case in `evals/` too.
- Update the relevant guide in `docs/guides/` if you change user-facing behavior.
- The first time you contribute, CI waits until a maintainer approves the run.

The maintainer reviews and merges pull requests. By contributing, you agree that your
contribution is licensed under the [MIT License](LICENSE).
