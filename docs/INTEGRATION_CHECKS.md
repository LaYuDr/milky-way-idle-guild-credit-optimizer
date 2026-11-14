# Storage and game integration checks

[Development](DEVELOPMENT.md) · [Verification](TESTING.md)

### Lossless local cache compression

`src/runtime/storage-codec.js` wraps only the storage passed to the plugin. It
never patches the game's `localStorage`, changes key names, removes history or
introduces shared references between records. Eligible keys are trial-history
records, the official market snapshot, live-market data and the official item-name
catalog. Plans, settings and other scripts' keys stay in their original format.

JSON strings of at least 4,096 UTF-16 code units are stored as
`MWIGC:1:<originalLength>:<checksum>:<UTF16Payload>` only if this saves at least
10%. The local lz-string subset preserves every original code unit, including
unknown fields, imported source text/formulas, explicit zero/null and numeric
precision. It verifies a complete round trip before writing. The integrity
checksum detects accidental corruption; it is not an authentication mechanism.
The decoder enforces the declared output limit while expanding data and rejects
bad lengths, checksums, unsupported versions and truncated payloads. Values over
16 Mi code units remain uncompressed on write.

Legacy JSON is accepted alongside compressed values. Reading an eligible legacy
value attempts one atomic, same-key replacement after rechecking its original
value; a quota/access failure keeps the original readable. Only accessed records
are migrated, without scanning other characters. Trial-history reads validate the
business record before migrating, preserving invalid raw values for explicit
recovery and exact backup. Unreadable compressed history
reports the existing load failure and is not overwritten by capture. Save errors
continue through the existing import rollback logic. A bounded cache (64 entries,
2 Mi combined raw/decoded code units) avoids repeatedly decoding unchanged data
and checks the backing value on every read, including cross-tab writes.

Older plugin builds cannot decode the new local representation. Before a
downgrade, preserve a backup and restore eligible values to plain JSON while the
current codec is still available. Restoration can require more quota; a failed
write leaves the corresponding compressed value intact. Exporting trial JSON
continues to produce ordinary schema 1/2 records for external tools and imports.
Tests and diagnostics that inspect localStorage directly should call
`MwiGuildStorageCodec.decode(rawValue)` before parsing eligible values.

Live quotes update memory immediately. A batch of bridge records schedules one
save; successive updates share a 250ms trailing timer, with a 2-second maximum
wait. Hiding or leaving the page flushes pending quotes, including before a
back/forward-cache suspension. The storage-generation guard still prevents an
old page from overwriting imported or cleared data. Browser checks must wait for
the saved revision when inspecting storage; a rendered quote can precede its
disk write. The `runtime-contracts` suite checks merged writes, reload recovery,
and incremental DOM discovery of guild points without repeated whole-page scans.
It also switches seven simulated native guild tabs with large lists, checking
that subtrees without a possible weekly-points label are not enumerated. Split
labels and whitespace remain supported. Changed-node ancestor checks stop after
80 normalized text characters rather than concatenating an entire large panel.
This fixture is not a live-game timing
measurement.

Socket frames are still parsed and delivered immediately. The guild-data walk is
skipped only when the raw frame contains none of its field-name markers; any JSON
escape keeps the full path, including escaped property names and unknown message
types. Market and trial handling are unchanged. In-memory diagnostics remain
current, while data-triggered diagnostic DOM writes are coalesced in a 250ms
window without postponing the timer on each frame. Startup status is immediate.

Focused verification:

```bash
npm run check:quick -- test/storage-codec.test.js test/runtime-storage.test.js test/trial-history.test.js test/runtime-modules.test.js test/core.test.js
npm run test:browser -- --suite trials,credit --channel chrome
```

Keep real exported cache data and measurement reports under `.workbench/`, never
in fixtures or released artifacts. Measure key/value UTF-16 lengths on an
isolated copy and compare decoded raw strings, complete records, exports and
derived history/ranking results. Such measurements do not modify live-game data
or constitute a real-game installation test.

Verification:

```bash
npm run check:quick -- test/runtime-storage.test.js test/trial-display.test.js test/trial-player-view.test.js
node tools/persistence-audit.mjs
npm run test:browser -- --suite layout,credit,construction,settings,trials,shrine-upgrade,upgrade-empty
npm run check:handoff
```

The persistence audit runs two actual reloads at 320/900px in Chinese and English,
checks restored controls and identities, and uses isolated localhost storage with
external requests blocked. Its fixture checks are not installed-game evidence.

### Installation and activity statistics

The guild production bundle enables default-on reporting through explicit build
configuration. Saved `false` choices take precedence. The page runtime and dev
loader do not contain the telemetry client. User-facing privacy and opt-out
semantics are documented in [USAGE_STATISTICS.md](USAGE_STATISTICS.md).

After building the production bundle, run:

```bash
npm run test:browser -- --suite usage --channel chrome
npm run test:browser -- --suite settings --channel chrome
```

The usage runner also checks that unrelated DOM changes do not read usage settings or restart the reporting timer, and that replacing the settings host mounts the current state and disposes the detached controls.

The usage runner uses the settings matrix (eleven Chinese widths from 320–1200px,
English 320/610/900) with mocked GM storage/transport on intercepted documents.
It checks default-on and exact payloads, synthetic-click rejection, failed
preference saves, one identity-free opt-out attempt even when delivery fails,
remote-tab disable without extra events, saved-off reload, enable/cancel
confirmation, same-day deduplication, in-flight heartbeat cancellation, privacy
text overflow and minimum control height. It saves 320px Chinese/English captures
and a matrix report under `.workbench/browser-usage-*`. No real game or statistics
service is contacted. This does not replace final Tampermonkey or receiver
integration evidence.

### Guild credit icon navigation and default page migration (2026-10-27)

Every guild credit icon rendered by the assistant is a named native button. Credit-value headings
keep the exchange icon separate from their collapse button; shrine totals, step costs and material
summaries use the same renderer. Clicking an icon navigates to the native Guild Shop and calls
`creditTileClicked` for that exact credit. The bridge resolves current React controllers on demand,
waits at most two seconds for mounting, cancels obsolete clicks/page exits, and never calls an
exchange submission handler. Missing game UI displays a localized recovery message.
The official public client `main.8add56c3.chunk.js` was checked on 2026-10-27 for the `guild`
navigation target, `shop` tab and `creditTileClicked` form-opening behavior. Browser fixtures verify
all eight credits, per-plan/material links, independent heading disclosure, failure feedback and
no nested buttons. Real-game confirmation remains distinct from fixture evidence.

Construction and trial-history pages default on for fresh installations. UI records without
`defaultViewsVersion >= 1` also open both pages on upgrade, as explicitly requested. Every subsequent
UI save writes policy version 1, preserving any later deliberate opt-out. Existing plans, history,
prices, tab ordering and other plugins' storage remain intact; no data is cleared.

### Upgrade-page token value copy and material icon size

The shrine upgrade view keeps a second Guild Token exchange-value section after material totals,
before the plugin footer. The original credit-value section remains in place. Both use the same
renderer, ranking helper, price-reference/price-limit inputs and existing snapshot loader. The copy
also appears for an empty plan; a missing quote remains unpriced and cached/error state is labelled.
Its collapse preference is saved separately as `guildTokenValuesUpgradeCollapsed` and never hides
the original. Refreshing the copy preserves the active icon/header focus. The copy retains named
credit buttons that open the corresponding native exchange form.

Material-summary credit icons match the right-hand item art at 38×38px in a 40×40px button. Other
credit-icon contexts retain their existing size. Verify both sections, matching prices, independent
collapse, empty plans, refresh, icon geometry and navigation in the shrine/credit/layout matrices.

## Labyrinth recommendation prefill moved

The local 1.2.78 build removes this feature and its UI preference from the guild
assistant. It now belongs to the separate labyrinth assistant, with its own
selectors, storage key and browser matrix. Historical releases remain unchanged.
The guild runtime must not expose `MwiGuildLabyrinthPrefill` or mount its toggle.
`test/runtime-modules.test.js` and `test/runtime-storage.test.js` verify removal.
