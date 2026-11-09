# Architecture

## Purpose and safety boundary

The project is a Tampermonkey userscript that reads data already exposed by
Milky Way Idle and presents planning calculations. It does not execute market
orders, guild exchanges, shrine upgrades, or building upgrades.

## Runtime data flow

1. src/bridge.js passively observes official game messages and exposes the
   latest read-only state to the userscript runtime.
2. src/market-data.js validates API snapshots and reconciles them with newer
   live quotes. Ask and bid metadata are maintained independently.
3. src/market-dom.js provides a narrow DOM fallback for market information
   that the player has already opened.
4. src/core.js performs conversion ranking, cost calculations, replacement
   estimates, and other pure planning logic.
5. src/runtime/config.js and src/runtime/storage.js own stable configuration,
   validated local persistence, and backward-compatible UI-state migration.
6. src/runtime/game-state.js normalizes the game's field aliases, while
   src/runtime/game-data.js hydrates cached initialization data and reconciles
   newer passive bridge updates with public market snapshots.
7. src/runtime/scheduler.js coalesces bursty refresh requests and cancels
   pending work when the page lifecycle ends.
8. src/ui/ contains the credit, shrine-upgrade, construction, native shrine
   guide, exchange-advisor, panel-shell, DOM-helper, and style modules.
9. src/userscript.js is the composition root: it creates shared state, injects
   dependencies into feature modules, integrates the sidebar, and owns teardown.
10. src/localization.js supplies all Chinese and English interface text.

The public game_data/marketplace.json snapshot is an estimate source, not
proof of full order-book depth. Guild exchange rules and character state must
come from data already present in the game page.

## Trial player history and embedded profiles

`src/trial-history.js` selects complete trial records containing a player, retaining all member rows;
`src/ui/trial-player-view.js` renders the embedded profile and two horizontal history rails (skilling above combat). Each column is one complete week/project record, newest first, using the shared sortable record renderer and a persistent selected-player highlight.
`src/ui/trial-history-view.js` owns player/week/project navigation and restores the
original list's selection and horizontal position on return. A view revision
rejects late callbacks after another player or page has been selected.

`src/runtime/profile-reader.js` is loaded before the bridge. A name click (or an
explicit profile refresh) calls the native `handleViewProfile` once. While that
request is pending, a temporary `setState` wrapper consumes only matching
`sharableProfile` updates and routes the payload into the embedded view. Ordinary
state changes, functional updates and other players' profiles pass through.
The wrapper is removed when requests finish, after a bounded 60-second grace
period, or on disposal; a 15-second timeout reports failure without retrying.
This depends on the game's current profile handler using an object state update.
The protocol has no request ID, so simultaneous native and plugin queries for the
same name cannot be distinguished. No socket is created or replaced for lookup.

Profiles are cached in memory only (up to 50 names). A known character-ID mismatch
is not shown. Historical names/levels and imported/exported records are unchanged;
current profile fields are displayed separately from historical trial levels.

## Build and artifact flow

tools/build.js concatenates the explicit list in tools/runtime-sources.js in dependency order.
Each boundary is marked in the generated runtime for debugging:

```text
core/data modules -> runtime modules -> UI modules -> userscript composition root
                  -> dist/runtime.js
                  -> dist/milky-way-idle-guild-assistant.user.js
                  -> dist/milky-way-idle-guild-credit-optimizer.user.js (identical compatibility copy)
                  -> dist/milky-way-idle-guild-credit-dev-loader.user.js
                  -> dist/test-harness.html
```

A normal build updates only dist/. During an explicit release,
MWI_ARCHIVE_RELEASE=1 additionally creates one immutable artifact under
releases/vMAJOR.MINOR/.

## Test boundaries

- Pure calculations and cache behavior are covered by Node tests.
- Runtime storage, game-state aliases, scheduling, module order, and DOM helpers
  have focused Node tests.
- The bridge is tested with official-domain fake WebSockets.
- Responsive and construction layouts use tools/test-harness.html.
- Release tests protect the whitelist and immutable archive behavior.

The embedded equipment panel follows the official frontend's `EquipmentLocationToSlotMap`:
body slots in columns 1–3, jewelry in column 5, tools in rows 7–8, and abilities
ordered by `slotNumber` underneath. `equipmentLayout` uses `itemLocationHrid`,
then map keys or official equipment types; two-hand items occupy main hand.
Unknown or duplicate slots remain visible in an extra grid. Icons reuse the
page's native sprites or its asset manifest; no additional profile queries are made.
