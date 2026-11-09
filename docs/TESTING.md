# Verification

[Development](DEVELOPMENT.md) · [Verification](TESTING.md)

## Common commands

```bash
npm test
npm run format:check
npm run lint
npm run build
npm run verify:repo
npm run check
npm run serve
```

npm run check verifies formatting and lint rules, runs the Node tests, rebuilds
current artifacts, and verifies the repository layout. It does not create a
historical release archive.

### Compact and scoped verification

All checks retain their original coverage. `npm run check` now prints stage
status, duration and Node test totals. Full stdout/stderr and `summary.json`
are saved in a unique `.workbench/check-*` directory. A failed command returns
a nonzero exit code, prints the last 6 KB of its log and stops subsequent stages.
Read the full log for earlier errors; a truncated console excerpt is not the
complete diagnostic. Successful logs are also retained.

```bash
# Development iteration: explicit affected tests, plus full formatting and lint.
npm run check:quick -- test/trial-history.test.js test/runtime-storage.test.js

# Behavioral code/tooling handoff: full check and diff check.
npm run check:handoff

# CI: full check and git diff --exit-code, as before.
npm run check:ci
```

Quick mode requires at least one existing `test/*.test.js` file; it does not
infer dependencies, build artifacts or run repository verification. Use all
tests when behavioral impact is uncertain. It never substitutes for a required
full gate; copy-only and documentation-only handoffs use the lighter path below.
Do not run `check`, `check:handoff` and `check:ci` consecutively on unchanged
files: they share the same five-stage gate. CI's clean-diff check is for a
committed checkout, not a mixed working tree. Individual npm commands remain
available for detailed diagnostics.

### Copy-only and documentation-only handoff

Do not run a full functional suite just because visible wording is stored in a
JavaScript file. Review the actual diff first: the light path covers wording
only, with unchanged translation keys, interpolation expressions, markup,
selectors, logic, data semantics and action meaning. Verify Chinese/English
consistency, placeholders and escaping. A mixed diff follows the higher-risk
change's checks; the filename alone never establishes copy-only scope.

For example, when only literal wording in `src/localization.js` changes:

```bash
git diff -- src/localization.js
./node_modules/.bin/prettier --check src/localization.js
./node_modules/.bin/eslint src/localization.js
git diff --check -- src/localization.js
```

Use the actual changed-file list. For documentation, check formatting, the diff
and referenced paths/commands; ESLint is unnecessary. These are sufficient for
ordinary copy/documentation handoff: do not additionally run `check:quick`,
`check:handoff`, full Node tests, browser matrices or `release:dry-run`.
If an existing test asserts the changed copy, update its expected wording and
run that test only. Do not create a test just to duplicate a label.
If wording length could clip a control, inspect that control at a representative
narrow width; add wider coverage only when an actual layout risk warrants it.
Run `npm run build` when handing off an updated installable script, not merely
to edit documentation. State which limited checks ran without claiming full
regression coverage.

Formal release and CI commands still run their built-in full gates. For a
copy-only release, do not run another local full gate before the release's own
check. This distinction does not authorize a release or skip its verification.

For business rules, storage or protocol changes, choose affected
Node tests and add browser/game verification at the affected boundary. For
layout changes, run the affected feature's full browser matrix. For shared
styles, localization logic or shell changes, expand to every affected feature.
Literal translation edits follow the copy-only path above.
Once the required checks pass, repeat them only after relevant changes,
failures or newly discovered risks.

Run Prettier on the intentionally changed files after source edits. Generated artifacts,
historical releases, local references, and workbench files are excluded from
Prettier so immutable or third-party content is never mechanically rewritten.

## Browser suite selection

List every registered suite with `npm run test:browser -- --list`.
Use `npm run test:browser -- --suite <names>` for the affected full matrices.
`--suite all` includes the 17 harness suites plus `usage`
and `persistence`. Independent suites keep their fixed matrices and reject
width/locale filters rather than silently ignoring them. `--channel chrome`
selects the same browser for every suite; the default is bundled Chromium.

| Changed area                                   | Browser suites to consider                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| Shared styles, shell or localization logic     | Every affected suite; use `all` if impact is unclear                                  |
| Sidebar lifecycle or language                  | `sidebar-startup,sidebar-integration,sidebar-resize,locale-race`                      |
| Credit/shrine planning or native form guidance | `credit,shrine-upgrade,upgrade-empty,market-filter,token-guide,layout,plan-stability` |
| Construction                                   | `construction,construction-snapshot`                                                  |
| Trial display/import/ranking                   | `trials` and `persistence` when saved navigation changes                              |
| Settings/full local backup                     | `settings,storage-transfer`; `usage` when statistics controls change                  |
| Storage codec or saved view behavior           | `storage-transfer,persistence` plus the affected feature                              |

Feature-specific requirements in the linked guides still apply. The cross-project
`tools/check-assistants-sidebar.mjs` needs sibling projects and is not part of the
self-contained `all` suite. Real-game and third-party compatibility checks remain
separate. Local macOS browser launches must follow the GUI approval rule.

The unified runner retains full stdout/stderr and a stage summary under
`.workbench/browser-run-*`; child matrix paths are recorded in the stage logs.
A failed stage stops subsequent stages and exits nonzero. Missing browsers are
failures, not skipped passes. No automatic retries mask failures.

## Test maintenance

Test observable results and failure boundaries. Keep stable storage keys, script
identity, module dependency order and artifact compatibility as explicit contracts.
Do not lock function names, file line counts or an exact CSS spelling when a
behavioral check already covers the intended result. The sidebar integration
matrix dispatches `pagehide` and checks that native panels and wheel behavior are
restored; the locale-race fixture also checks a cached-page transition.

`test/build-archive.test.js` executes builds and verifies immutable archives;
`test/release-script.test.js` covers version synchronization and recovery gates.
These replace the former source-text checks for archive error strings.

## Browser fixture organization

`tools/test-harness.html` contains the page shell and ordered fragment markers.
`tools/harness-build.js` assembles `tools/harness/*.js` into the generated page.
The setup script still runs before `/runtime.js`; feature checks still share the
second classic-script scope. There are no additional script requests or asynchronous
module loads. Do not indent fragment contents during assembly: multiline fixture
strings must retain their original whitespace.

| File in `tools/harness/`            | Responsibility                                                 |
| ----------------------------------- | -------------------------------------------------------------- |
| `setup.js`                          | Native-page fixture, bridge data, saved-state seeds and locale |
| `common.js`                         | Shared waiting, geometry and native-form helpers               |
| `layout.js`, `plan-stability.js`    | Geometry and plan-node identity during inventory updates       |
| `credit.js`, `credit-navigation.js` | Credit table, price controls and native credit navigation      |
| `shrine.js`, `token-guide.js`       | Shrine plans, empty states and native quantity guidance        |
| `construction.js`                   | Construction planner and saved-data scenarios                  |
| `settings.js`                       | Settings and panel visibility/order                            |
| `locale.js`, `sidebar.js`           | Delayed language, resizing, startup and lifecycle              |
| `trial-signup.js`, `trials.js`      | Signup warnings and trial history/analysis                     |
| `startup.js`                        | Stability audit completion reporting                           |

Keep new fragments in the template's explicit order. The assembler rejects duplicate,
missing, invalid or unreferenced fragments. Each fragment is formatted and linted as
browser JavaScript. Shared globals are declared in file comments. Add new runtime
modules to `tools/runtime-sources.js`; the artifact test verifies the actual bundled
module list, and the module-order test verifies dependency order and uniqueness.

`runtime-contracts` runs from `tools/browser-runtime-contracts.mjs` because it needs
page reloads and persistent context storage. It verifies inventory-to-plan refresh,
eight credit sections, five best rows from six eligible items, icons, English copy,
price-driven reordering, saved view restoration and live-price cache restoration.
`runtime-contracts` and `plan-stability` each cover widths 320/900 in Chinese/English.
`token-guide` now runs both languages at width 420. The full harness matrix has 131
cases; independent labyrinth, usage and persistence suites add 22.

## Source-assertion replacement map

The old checks searched for function names, CSS declarations or event-handler lines.
They have been replaced by the following observable contracts. Reading a source file
and executing it in a VM remains legitimate coverage; so do assertions about generated
userscript metadata, storage keys and SVG symbol identities.

| Former source assertion                                                        | Behavior or contract now checked                                                                                                                                                 |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inventory callback and revision wiring                                         | `runtime-hydration.test.js`: new/old/duplicate revisions, invalid arrays and legacy messages; `runtime-contracts`: the displayed shortfall changes from 3,000 to 2,000           |
| Live market persistence and refresh wiring                                     | `runtime-hydration.test.js`: persist before refresh, duplicate suppression, fresh storage reader; `runtime-contracts`: ranking changes and survives reload without bridge prices |
| Snapshot reconciliation and missing items                                      | Existing `runtime-game-data.test.js` and `core.test.js`: actual fallback, timestamps, missing-entry confirmation and live-price reconciliation                                   |
| Panel views, order and saved state                                             | `runtime-storage.test.js`, `settings` and `persistence`; `runtime-contracts` also restores the active credit view                                                                |
| Locale settlement and resize-layer CSS                                         | `locale-race` and `sidebar-resize` exercise language changes and native drag handling; English runtime panel copy excludes only the author's proper name                         |
| Eight credits, top five, item names/icons                                      | `runtime-contracts`, `credit` and item-name-catalog cases in `core.test.js`                                                                                                      |
| Price reference, thresholds and repeated number steps                          | `market-filter` exercises click/hold/release/cancel, filtering, persistence and invalid input                                                                                    |
| Token values, budget, inventory and exchange economics                         | Existing calculation cases in `core.test.js`, `upgrade-planning.test.js`, `shrine-upgrade` and `token-guide`                                                                     |
| Add/remove/clear plans, presets and no automatic refill                        | `shrine-upgrade` and `upgrade-empty` exercise controls and reload; `plan-stability` retains every plan node across three inventory updates                                       |
| Responsive CSS, overflow, icon sizing and scrolling                            | Existing `layout`, `credit`, `construction`, `settings`, `trials` and sidebar matrices measure rendered geometry                                                                 |
| Shrine guide, native highlight and quantity cap                                | `shrine-guide.test.js`, `shrine-upgrade` and bilingual `token-guide` inspect actual native inputs, events and hints                                                              |
| Native market/profile/credit navigation and passive bridge                     | VM cases in `core.test.js`, `guild-credit-navigation.test.js`, `market-purchase-prefill.test.js`, `profile-navigation.test.js`; `shrine-upgrade` clicks item links               |
| Exchange-advisor positioning, collapse and sale estimates                      | `exchange-advisor.test.js`, calculation cases in `core.test.js`, `token-guide` and `persistence`                                                                                 |
| Sidebar startup, remount and cleanup                                           | `sidebar-startup`, `sidebar-integration`, `locale-race`, plus sidebar controller Node tests                                                                                      |
| Construction data, controls, exports and restoration                           | `guild-building.test.js`, `guild-point-source.test.js`, `construction` and `construction-snapshot`                                                                               |
| Translation keys declared twice                                                | `guild-building.test.js` checks both exported language dictionaries and resolves each key through the localizer                                                                  |
| Build file names, metadata and module inclusion                                | `build-archive.test.js` executes builds and inspects artifacts; `runtime-modules.test.js` checks the explicit manifest                                                           |
| Update-source fallback and timeout                                             | Existing version-checker tests in `core.test.js` exercise returned version/install URL, cache, failed source and timeout                                                         |
| Private function names, exact CSS spelling and obsolete implementation absence | Removed as implementation constraints; the corresponding public behavior is covered above                                                                                        |

The plan-stability function previously existed without a registered default suite.
It is now included in `--suite all`. Attribute changes during a refresh are allowed;
the contract is stable plan nodes and no animation, not zero DOM mutations.

## CI diagnostics

CI retains the existing full gate and clean generated-artifact diff check.
Failed check logs are uploaded from the exact directory returned by that step,
with a seven-day retention period. Do not upload `.workbench/` wholesale: local
snapshots may contain unrelated or private data. CI also installs Chromium and runs
`sidebar-startup,construction-snapshot,token-guide` using isolated
fixtures. Failed browser stage logs use the same bounded retention and exact-directory
policy. This smoke coverage does not replace affected full local matrices or real-game
acceptance; screenshots and detailed child matrices remain local to their recorded paths.

A local handoff does not require `main`, an empty staging area, or release
readiness. `release:dry-run` remains a separate read-only release planning command.
