# Development

Use Node.js 24 (the CI version) and install the locked development tools with
`npm ci`. Runtime output remains dependency-free.

## Daily workflow

1. Read the affected module and its tests; keep changes scoped to that feature.
2. During behavioral iteration, run `npm run check:quick -- test/<affected>.test.js`.
3. Before code handoff, run `npm run check:handoff` once, plus affected browser
   checks. Documentation and literal-copy changes follow the lighter path in
   [Verification](TESTING.md).
4. Release preparation is separate. Only an authorized release needs
   [release readiness and publishing](RELEASING.md).

`npm run serve` starts the foreground development server. Installation and
real-game acceptance remain separate from local fixture testing; see
[the browser setup](BROWSER_CHECKS.md#automated-matrix-runner).

## Find the relevant guide

| Work                                                                  | Guide                                            |
| --------------------------------------------------------------------- | ------------------------------------------------ |
| Check commands, scope, test selection and CI                          | [Verification](TESTING.md)                       |
| Browser runner, local server, sidebar startup, language and lifecycle | [Browser and sidebar checks](BROWSER_CHECKS.md)  |
| Shrine, construction, market filters and full-data backup             | [Planning and backup checks](PLANNING_CHECKS.md) |
| Trial import, display, ranking and persistent navigation              | [Trial history checks](TRIAL_CHECKS.md)          |
| Storage compression, statistics removal and navigation                | [Integration checks](INTEGRATION_CHECKS.md)      |
| Module ownership and data flow                                        | [Architecture](ARCHITECTURE.md)                  |
| Release, recovery and immutable artifacts                             | [Releasing](RELEASING.md)                        |

Feature guides retain the detailed contracts and manual follow-ups. Read only
those affected by the change. `NEW_PLUGIN_PROJECT_HANDOFF.md` is a reusable
new-project template, not a required guide for maintaining this project.

## Module workflow

- Add reusable calculations to src/core.js or the relevant data module.
- Add game-state normalization and hydration under src/runtime/.
- Add rendering and interaction logic under src/ui/ by feature.
- Keep src/userscript.js focused on dependency composition, sidebar mounting,
  and lifecycle teardown.
- Add every runtime file explicitly to SOURCE_FILES in tools/build.js before
  src/userscript.js, then extend the module-order test.

## Local workbench

Unfinished patches, rejected hunks, screenshots, and throwaway
previews belong under .workbench/. This directory is intentionally ignored and
is not a substitute for version control: move completed work into the
appropriate source, test, documentation, or reference directory.

Locally retained third-party plugins belong under the visible
references/local-plugins/ directory. This directory is ignored by Git and the
release process, while tracked third-party references under references/ must
include provenance and license notes.

Keep reproducible check reports separate from recovery snapshots and unfinished
patches. Cleanup starts with a file list and explicit approval; never delete the
whole workbench or copy it recursively into a new temporary project.
