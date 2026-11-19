# Planning and backup checks

[Development](DEVELOPMENT.md) · [Verification](TESTING.md)

### Shrine-plan empty-state refresh audit

To verify that an intentionally empty shrine plan remains empty after a real
page reload, open:

```text
http://127.0.0.1:4174/test-harness.html?upgradeEmptyAudit=1&resetState=1&sidebarWidth=420
```

The audit seeds one plan, clears it through the live UI, confirms the empty
array was persisted, reloads the page, and resumes automatically from
`sessionStorage`. It requires the planner to remain empty after reload, checks
that the empty-state copy names both the shrine plan and the explicit Add
shrine action, verifies that Add shrine still creates one row, and clears the
row again before completing. After
`document.body.dataset.upgradeEmptyAuditReady` becomes `"true"`, inspect
`#layout-audit-output` or evaluate:

```js
await window.__mwiUpgradeEmptyAuditReady;
```

Require every value in `checks` to be `true`. Run the audit at `320`, `420`,
`610`, and `900` pixels in Chinese, then at `320` and `610` with `locale=en`.
Each URL must be opened as a fresh navigation so the deliberate reload can
complete its two-stage contract.

### Shrine material purchase quantity

Shrine material icons carry the purchase shortfall (required exchange items minus
backpack inventory, or the direct material shortfall). Unknown inventory and zero
shortfall do not arm a prefill. Successful native market navigation arms a
memory-only, two-minute request through the existing bridge. The next matching
unenhanced buy form receives the quantity once, capped by the native maximum and
10 billion. Sell forms, changed items/characters, manual modal input, closing an
observed form, and a newer icon click cancel it. Search fallback does not prefill.
No price input, submit handler, or socket send is invoked.

`test/market-purchase-prefill.test.js` covers the native controller boundary.
The `shrine-upgrade` browser matrix checks inventory subtraction and the icon to
bridge quantity payload. These synthetic checks do not prove compatibility with
the current live game: manually verify an icon, open its buy form, check the
quantity, then close without submitting. Also verify selling and another item
remain untouched.

### Responsive layout matrix

For responsive layout auditing, open:

```text
http://127.0.0.1:4174/test-harness.html?layoutAudit=1&resetState=1&auditPlans=4&sidebarWidth=420
```

Run the full contract at sidebar widths `320`, `360`, `420`, `460`, `480`,
`520`, `560`, `610`, `720`, `900`, and `1200`, then inspect
`#layout-audit-output` for overflow, boundary overflow, and control overlap.

### Shrine upgrade plan editor

Interaction references: [Radix Select](https://www.radix-ui.com/primitives/docs/components/select)
and [React Aria Select](https://react-spectrum.adobe.com/react-aria/Select.html).
`src/ui/shrine-picker.js` implements the project-native interaction without adding React.
The popup uses the browser top layer (a fixed body portal fallback), bounds itself to the
viewport/sidebar, and removes its temporary listeners when closed or its source is removed.

Shrine and level selectors use a custom, themed listbox popover. Shrine options are grouped
by life/combat, with official icons, effect descriptions, selected marks and unavailable reasons.
Each shrine option shows the tokens needed for one level on the right. The total includes direct
token costs and whole batches of tokens exchanged for every required credit, without applying
inventory, market prices, or the plan's exchange settings. The selected shrine uses the plan's
start level. Other shrines use their current levels, which is where a newly selected plan starts.
The hidden native select is only an adapter for the existing plan change handlers; it cannot
receive user focus or open a system picker. Each plan
can independently collapse its details while keeping the shrine selector, domain, editable start/target
levels, purchased-level/guild-cap status, warnings, remove control and expand action visible.
The compact workspace aligns shrine and level choices in one row on wide panels; panels
at most 650px wide place the level interval and disclosure on a second row. Changing either
level while collapsed updates costs and saved plans without expanding details; the target
remains strictly above the start. Each field has one picker and one existing change-event path. Manual Add shrine creates a collapsed plan whose level pickers remain visible; existing plans retain
their saved disclosure state. Batch fill keeps its existing behavior. Only an explicit true
`collapsed` flag is saved in local UI state. Collapsing changes no costs,
levels or guide plans. Changing the selected shrine expands that plan for review.
Expanded plans show the effect comparison, total materials and existing local planning shortcuts.
One level sets the target to start + 1; To guild cap preserves its existing meaning. A target above
the guild cap remains a future plan with a warning; an unread cap is not treated as zero.
The per-level disclosure lists only the selected interval, with effects at each destination
level and materials for that step. It preserves expansion and control focus across refreshes.

Effect rules were checked against the public official client
`https://www.milkywayidle.com/static/js/main.bdda2571.chunk.js` on 2026-09-25:
`renderGuildBuffTexts` passes the live definition's `buffs` to the shared buff renderer;
level 0 is zero, and level N >= 1 is base + (N - 1) * level bonus. Ratio boosts are
percentages; known percentage-valued flat types use the same unit as the official renderer.
`core.guildBuffUpgradePreview` combines this with existing `levelCosts` aggregation,
without changing snapshots or sending upgrade requests. Missing effects remain unavailable,
and a missing cost level invalidates the range total. The preview describes personal buff
levels, not guild-building upgrade costs or a character's fully combined stats.

Run `npm run test:browser -- --suite shrine-upgrade,layout,settings,upgrade-empty --channel chrome`.
The new shrine-upgrade suite covers all eleven Chinese widths and English 320/610/900,
including custom group rendering, hidden native controls, keyboard arrows/Home/End/typeahead,
Enter and pointer selection, Escape/Tab/outside dismissal, popup refresh retention, viewport
placement, zero-to-first effects, start/target changes, exact total and per-step costs,
independent combat effects, disclosure and focus retention, collapsed start/target editing and
persistence, compact responsive alignment, shortcuts, duplicate selection,
future-cap warnings and overflow. Plan height follows the visible content rather than the
previous single-line row limit. Preserve the existing empty-plan and guide regressions.

For the credit comparison card layout, open:

```text
http://127.0.0.1:4174/test-harness.html?creditAudit=1&resetState=1&sidebarWidth=1200
```

Repeat `creditAudit=1` at the same eleven widths and require every value in
`checks` to be `true`. Credit rows must preserve the standard four-column table
flow, `11px` table type, `24px` item icons, and standard cell padding at every
width. Credit cards use a `360px` minimum multi-column track so the grid reduces
its column count before compressing card contents. If the whole plugin is
narrower than that minimum, the table keeps its standard `360px` content width
inside a contained horizontal scroller instead of shrinking or clipping. The
audit rejects compact-density overrides, clipped cells, clipped target cost, or
scroll content escaping its card. Repeat the `1200` case with `locale=en` to
cover longer labels.

For the construction view, use:

```text
http://127.0.0.1:4174/test-harness.html?constructionAudit=1&resetState=1&sidebarWidth=420
```

The catalog follows the official client's `sortIndex` (public
`main.bdda2571.chunk.js`, verified 2026-09-25), separately for buildings and shrines.
`sortCatalogDefinitions` uses a screenshot-verified native fallback order when a group's
indices are incomplete or invalid; it never mixes the two numbering scales. Category and
search filters retain that order. Sorting the catalog does not reorder the user's queue.

Repeat the construction audit at the same eleven widths. It also verifies the
queue-first planning flow against a deterministic `3 / 28` partial-level
live frame. Missing records show current level `0` in catalog tiles, while
the level-coverage summary and internal known-level flag preserve their unread status.
Each tile also shows the cost of upgrading its current level by one (or maximum-level status).
The audit adds three known-level buildings, directly
adds one unread building as `0 -> 1` without a manual-level prompt, checks inline target editing, collapsed step
details, button and pointer reordering, Escape cancellation, clear-with-undo,
search focus, focus visibility after rerenders, and the full weekly-point edit
table: every completed week is visible at once. The current-week row uses the same
value as the current-week total summary, labelled as a forecast until positive
earned points are available. Unknown totals remain a dash. Export and historical
editing remain available; the reset weekly records button is absent. When current-week earned points are positive, a read-only next-week
forecast row appears above the current week, using the same value as the forecast
summary. Zero, unknown, or stale prior-week progress does not show this row;
unavailable forecasts display a dash. The row never enters saved history or CSV.
Estimated weeks can be edited in place, and clearing a manual value restores its estimate. It also changes
the fixed forecast start week and planning horizon, verifies the rerendered controls,
then restores the current-points-only planning mode. It leaves a reusable final
sample after verifying that custom starting points update the budget summary
on input without changing the observed game balance, and clearing the input
restores the game balance. Auto-filled weeks are excluded from regression. The audit checks that insufficient
samples leave the forecast unknown, then that a manual prior week of 10,000 plus
the current completed week of 9,648 predicts 9,296 using linear regression.
Earlier empty weeks are backfilled by linear regression from the manual and current-week samples (10,352 for the week before the manual value, then 10,704). Clearing that manual sample removes these estimates and restores the unknown forecast. Current-week positive
points make its remaining earnings zero. Separate unit tests verify fixed-start expansion beyond 12 and 104 weeks, raw tracked values, manual overrides, rollover, settings migration, budget and ETA consistency.
See [forecast rules](GUILD_POINT_FORECAST.md) for the sampling rules and local CSV/JSON analysis command.
Forecast settings are always visible above Recent weeks, outside all disclosures;
there is no Forecast settings toggle. The planning horizon stays in the top budget
area. Recent weeks retains its full-width, 48px-minimum native disclosure.
The audit verifies one start-week input (1 through the current week), persistence and reload, rejection of invalid weeks without changing the anchor, removal of the old lookback control, its visibility across rerenders and history
collapse, and native Enter/Space history expansion without modifying records. The final fixture contains 28 visible named
catalog entries, three collapsed building groups in
their original order, nine total upgrade steps, a `5,000` budget, `13,975`
planned spend, and a `1 / 9` budget cutoff.

After `document.body.dataset.constructionAuditReady` becomes `"true"`, inspect
the JSON in `#layout-audit-output` or evaluate:

```js
await window.__mwiConstructionAuditReady;
```

For every width, require zero panel horizontal overflow, no reported element
overflow or control overlap, 28 game sprite icons, 3 read and 25 default-zero
levels, readable catalog names and visible levels, and no visible per-level steps in the final
collapsed sample. Use the reported panel rectangle and computed
`gridTemplateColumns`; the requested sidebar width is not the plugin's actual
content width, and entering the wide two-column layout can legitimately make
the catalog column count smaller than the preceding single-column width. Also
inspect `interactions.checks`: every value must be `true`.

The `cards.readableNames`, `cards.visibleLevels`, `cards.readableNextLevelCosts`,
`cards.defaultZeroLabels`, and all `readability` fields
must be true. These check a 14px minimum for primary text and the history table,
a 12px minimum for secondary text, and the budget / queue / statistics reading
order. The catalog scrolls within a 340px maximum height; the weekly table
retains all rows, fits the panel width and uses normal page scrolling without a
local scroller or overscroll containment, including on narrow panels.

The compact construction workspace uses two budget columns and a queue/catalog
split at a container width of 720px. Queue controls reflow using the queue pane's
own container width, so the wide page's narrower column remains usable. Main
text stays at least 14px and secondary text at least 12px. Sort arrows have a
shaft; the adjacent disclosure control uses a chevron. Check both expanded and
collapsed steps, forecast settings, and history. Full-snapshot audits read the
catalog's numeric `data-current-level`, independently of translated level copy.

Run additional English-locale passes at `320`, `610`, and `900` to catch long-label overflow:

```text
http://127.0.0.1:4174/test-harness.html?constructionAudit=1&resetState=1&locale=en&sidebarWidth=320
```

For the persistent settings and hidden-view interaction contract, open:

```text
http://127.0.0.1:4174/test-harness.html?settingsAudit=1&resetState=1&sidebarWidth=420
```

Player-facing feature explanations live in Settings → Help, grouped into eight
native, initially collapsed disclosures. Main views retain controls, values,
operation feedback and actionable warnings, but no longer repeat usage or
calculation help. Help reuses localized copy; live-value explanations use static
rule descriptions so the settings page never shows placeholder values. Refreshing
settings preserves expanded help topics and keyboard focus.

The settings matrix opens every help topic, checks translated content, overflow,
missing description targets, and expansion retention after a setting changes.
The trials matrix requires the former ranking-help block to be absent.

### Building catalog cost lines

Numeric next-level costs use a compact, unbroken line (`11级 · 20,100点` /
`L11 · 20,100pt`). The full localized wording remains in its title. This preserves
the entire formatted amount and unit with the existing 12px font, 30px icon,
30px icon column, gaps, padding and catalog column sizing. Only numeric costs
use `white-space: nowrap`; unavailable-cost messages retain their existing wrapping.
No ellipsis, clipping, shrinking or rounding is used. The construction browser
matrix verifies 20,100 and the current rules' maximum next-level cost 299,450
stay on one text line and fit their cell at every documented width and locale.

### Current skilling trial buildings

The construction catalog marks this week's matching life buildings with a 1px blue
(`#72b8ff`) inset outline. The localized trial label remains in the accessible name
and tooltip, without adding a text row. Highlighting preserves tile geometry and
the uniform 30px catalog icons. Planned tiles keep their existing green background,
border and queue state. The highlight never adds, removes, reorders or
changes plans, cost or levels. Full-level and unknown-level tiles use the same
project match; existing disabled/default-zero rules remain authoritative.

`guild-building-data.js:currentLifeTrialBuildings` maps the ten official skilling
trial HRIDs to their skill buildings. Prefer `trialHistoryContext.weeklyTrialSet.skillHrids`
from the existing official-message bridge, including registration before results;
otherwise use the current guild's skilling parties. An explicit empty weekly list
is authoritative. Never infer the lineup from archived/imported history, names,
player signups, combat projects or the general skilling encampment. Only matching
guild data within `[currentWeekStartAt, currentWeekStartAt + 7 days)` is eligible.

The existing trial-context callback schedules construction refreshes. A single
week-expiry timer removes marks even without another server message; disposal
clears it. No new requests, persistence keys or capture paths are introduced.

Run `npm run check:quick -- test/current-trial-buildings.test.js test/guild-building.test.js`
and the full construction browser matrix. The latter now also checks the screenshot's
woodcutting/tailoring/brewing/alchemy mapping, registration and fallback data,
guild/stale/missing data, accessible labels, blue outlines including hover and
keyboard focus, retained planned colors, unchanged tile geometry and 30px icons,
unchanged plans and contained layout at all documented widths/locales. These are localhost
fixtures, not real-game acceptance.

### Full local-data backup and cleanup

Settings includes **Export all data only**, **Export and clear all local data**,
and a full-backup file importer. `src/runtime/storage-transfer.js` uses an explicit
key allowlist: UI and price preferences, every character's planner, trial records,
trial display/navigation/order, recovery-original backups, market live/snapshot/
request state, and the official item-name catalog. Scope is this browser origin;
it never uses `localStorage.clear()`, reads credentials, accesses IndexedDB,
touches other plugins or changes data in the userscript manager. The separate **Trial history → Import JSON** flow is retained.

The full JSON envelope has `format: "mwi-guild-local-backup"`, schema version 1,
exact `origin`, plugin version, export timestamp and `{key, rawValue}` entries.
Raw strings preserve compression, malformed diagnostic values, unknown fields,
source provenance and original price timestamps. Import validates all entries
before writing, rejects unknown keys, duplicate keys and other origins, and
limits files to 64 MiB / 32 Mi UTF-16 code units and 20,000 entries. Importing
never makes stale market observations fresh or changes game/manual trial sources.

Download initiation is not proof of a saved file. For clearing, the player first
saves a backup, selects that downloaded file, and must pass a complete raw-entry
comparison before the final clear confirmation becomes available. Cancelling,
blocked downloads and mismatched files leave data in place. Import previews new,
identical and conflicting keys. Defaults import only missing keys. Explicitly
choosing overwrite first downloads and requires verification of the current full
backup, then requires a separate overwrite confirmation. Keys outside the imported
file are retained in both modes.

During preview/verification the page's plugin storage wrappers pause writes;
cancellation releases the pause. Before mutation, recheck the complete snapshot.
A changed value or new key stops the operation. Writes/deletes are read back,
final state is verified, and failures restore exact previous raw values only
where this attempt's value remains. Partial rollback is reported honestly.

`mwi-guild-storage-generation-v1` is a small coordination token, excluded from
backup/cache entries. Mutation changes this token before data writes. Wrappers
from already-open updated plugin pages reject subsequent writes until reload,
preventing old in-memory history/plans from undoing the operation. Native game
Storage is never patched. Old plugin versions cannot honor the token, so the UI
asks players to close other game tabs first. Keep the result and Reload action
reachable; after reload current game observations can legitimately rebuild caches.

Reproducible browser QA:

```bash
npm run check:quick -- test/storage-transfer.test.js test/storage-codec.test.js test/runtime-storage.test.js
npm run test:browser -- --suite storage-transfer,settings --channel chrome
```

The `storage-transfer` suite runs eleven Chinese widths plus English at 320,
610 and 900. It checks complete downloads, confirmation gating, invalid and
wrong-origin files, cancelled/blocked downloads, changed-data protection,
clear/no-resurrection, missing-only import, provenance/raw-byte retention,
backup-before-overwrite, reload, unrelated keys, live feedback and overflow.
All fixtures and downloads stay in ephemeral localhost contexts. Run the existing
trial, credit, construction and shrine suites when changing their storage guards.

Guild construction and Trial history default to visible when no preference is saved.
Explicit saved `false` values remain hidden. Feature audits exercise these defaults
without forcing visibility before runtime startup.

`settingsAudit=1` seeds one existing Spirit Shrine (life) upgrade plan, one
Guild Hall construction plan, and the complete panel order
`construction, credit, upgrade`. It then exercises the real controls to:

- require the text Settings button immediately after the left-aligned tab group,
  without left/right move buttons; retain drag sorting and saved tab order;
- open the standalone settings page, require every feature panel to be hidden, and inspect its accessible name, linked
  trigger, labelled inputs, live status, focus entry, Settings-toggle/Escape return, and retention of an unsubmitted name draft;
  the redundant settings header and Back button are absent, while the settings region retains a localized accessible name;
- exclude only Spirit Shrine (life), fill life upgrades, and require the
  excluded existing plan to remain unchanged while Tempo Shrine (life) is
  filled;
- fill combat upgrades and require Spirit Shrine (combat) to remain eligible;
- exclude every life shrine and require the disabled fill action to leave all
  existing plans unchanged while its visible live status explains why filling
  is unavailable;
- hide the currently active construction view and require a safe fallback to
  the adjacent visible view as the return destination while keeping settings open, without changing the construction-plan storage or
  dropping construction from the complete persisted panel order;
- require normal tab keyboard navigation and pointer sorting to operate on the
  two visible views only while merging their new order back around the hidden
  construction slot;
- hide the active Trial history tab, require a safe fallback and saved visibility,
  then hide both beta tabs and restore them independently without changing trial storage;
- re-enable construction, require its tab and panel to be reachable in the
  merged complete order, enter it again, and require the original construction
  plan to remain intact.

After `document.body.dataset.settingsAuditReady` becomes `"true"`, inspect the
JSON in `#layout-audit-output` or evaluate:

```js
await window.__mwiSettingsAuditReady;
```

Both successful and failed runs set
`document.body.dataset.settingsAuditReady` to `"true"`. A failed setup also
sets `document.body.dataset.settingsAuditFailed` to `"true"` and writes the
error name, message, stack, and a false `auditCompleted` check into
`#layout-audit-output`, so automation must report the failure instead of
waiting for a readiness timeout.

Require every value in `checks` to be `true`. Repeat the audit at sidebar widths
`320`, `360`, `420`, `460`, `480`, `520`, `560`, `610`, `720`, `900`, and
`1200`; require zero root or element horizontal overflow, zero boundary
overflow, and zero control overlap. Also run English-locale passes at `320`,
`610`, and `900`:

```text
http://127.0.0.1:4174/test-harness.html?settingsAudit=1&resetState=1&locale=en&sidebarWidth=320
```

The browser audit verifies the values written through the live UI. Reload and
malformed-storage compatibility remain deterministic Node storage tests rather
than an in-page reload, because the settings audit intentionally reseeds its
fixture whenever `resetState=1` is present.

To verify the different semantics of a complete `initClientData` guild-building
snapshot, open:

```text
http://127.0.0.1:4174/test-harness.html?constructionSnapshotAudit=1&resetState=1&sidebarWidth=420
```

This fixture stores a complete initialization snapshot whose
`guildBuildingMap` contains only the three non-zero buildings, then removes the
partial bridge frame before loading the userscript. After
`document.body.dataset.constructionSnapshotAuditReady` becomes `"true"`, inspect
`#layout-audit-output` or evaluate:

```js
await window.__mwiConstructionSnapshotAuditReady;
```

Require every value in `checks` to be `true`. In particular, the complete
snapshot must report `28 / 28` known levels, treat all 25 omitted records as
known level `0`, and add an omitted building directly as `0 -> 1` without
rendering a manual current-level form. Do not replace the regular
`constructionAudit=1` width matrix with this audit: the former intentionally
retains the partial-frame `3 / 28` source-coverage behavior while still using
level `0` for every unread building.

For the shrine guide's guild-token exchange path, open:

```text
http://127.0.0.1:4174/test-harness.html?tokenGuideAudit=1&resetState=1&sidebarWidth=420
```

`tokenGuideAudit=1` enables the deterministic `surplusPlan` fixture. Its native
exchange modal simultaneously contains an ordinary material, Guild Token, and
Green Guild Credit. The audit selects guild-token mode for the missing green
credits and enables the shrine guide. It first requires the native Guild Token
item to carry the active guide highlight while the guide reports the
`use_guild_token` state and a requirement of `300` tokens. It then makes Guild
Token the modal's selected item and requires the guide to enter
`set_quantity`: the updated native modal exposes separate text inputs for
"You pay" and "You receive". Only the target "You receive" input may be active
or linked through `aria-describedby`; the payment input must remain unmarked.
The light-DOM description remains visually hidden next to the target input so
the ARIA reference does not cross a shadow boundary. Its visible mirror is a
separate, selectable-text strip in the positioned advisor stack, below the
recommendation card when that card is available. It reads
"完成当前规划需要「公会代币」300个，获得「绿色公会信用点」3,000个", allows
long localized names and quantities to wrap, and disables the pulsing animation
on the target input.

The fixture owns only `125` of the `300` required Guild Tokens. Selecting the
token must fire one input update, prefill "You receive" with `1,250` Green Guild
Credits (`125` complete batches at `1 -> 10`), while the strip keeps the full
plan requirement of `300` tokens and `3,000` credits. The hidden accessible
detail reports `125` batches and `125` tokens for the current exchange. The
market recommendation card and quantity strip must remain visible together for
Guild Tokens in the same positioned advisor stack. After
`document.body.dataset.tokenGuideAuditReady` becomes `"true"`, inspect
`#layout-audit-output` or evaluate:

```js
await window.__mwiTokenGuideAuditReady;
```

Every value in `checks` must be `true`.

To verify highest-bid price-band validation and the persisted unit-price limit,
open:

```text
http://127.0.0.1:4174/test-harness.html?marketFilterAudit=1&resetState=1&sidebarWidth=420
```

The fixture supplies Green Credit conversions at 50M, 55M, 60M, and 70M, plus
an ordinary item whose highest bid is below the official `priceBandMins[0]`.
The audit selects the highest-bid reference and requires the below-range item
to remain absent. It then enters a 55M unit-price limit, requiring the 60M and
70M items to disappear while the item priced exactly at 55M remains. An
invalid negative value must preserve the active filter and expose an inline
accessible error; clearing the field must restore all valid items. The coin
value and cleared `null` state must round-trip through plugin UI storage. The
compact number input's enclosing control must match the target-credit stepper,
price-reference group, and refresh button height. Both numeric fields use the
shared enlarged custom stepper with accessible increase and decrease buttons.
The target-credit buttons change `100` to `200` and back to `100`, while the
price-limit buttons use a `10M` step, changing `100` to `110` and back to
`100`. A short pointer press must apply exactly one step. Holding either button
must begin repeating after the initial delay, keep its pressed state visible,
stop immediately on pointer release or cancellation, and commit the final value
only once. The underlying number inputs retain matching `step` attributes for
keyboard arrow controls. After
`document.body.dataset.marketFilterAuditReady` becomes `"true"`, inspect
`#layout-audit-output` or evaluate:

```js
await window.__mwiMarketFilterAuditReady;
```

Require every value in `checks` to be `true`, including zero horizontal
overflow for the panel and control row. Repeat at `320`, `420`, `610`, and
`900` pixels in Chinese, then at `320` and `610` with `locale=en`.
