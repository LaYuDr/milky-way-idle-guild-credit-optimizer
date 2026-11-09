# Trial history checks

[Development](DEVELOPMENT.md) · [Verification](TESTING.md)

## Trial history audit

Open `http://127.0.0.1:4174/test-harness.html?trialHistoryAudit=1&resetState=1&sidebarWidth=420`.
Await `window.__mwiTrialHistoryAuditReady` and require every `checks` value
to be true. Run the eleven-width matrix above and English passes at 320,
610, and 900. The fixture sends the official bridge event with a guild snapshot,
member names and a full `guild_trial_stats_updated` response, then checks the
fourth tab, empty state, six parallel projects (four skilling above two combat),
exact values, duplicate and empty responses, escaped member names, missing
project slots, week switching, project switching, newest-to-oldest columns,
scroll buttons, focus, unchanged stored records and contained horizontal scrolling.
The audit also checks embedded player profiles without a native dialog, all
native skill/equipment sprite references with unchanged levels and enhancement values, complete member tables for projects attended by the selected player, life/combat rails, newest-to-oldest horizontal columns, persistent player highlight, profile-cache reuse, explicit refresh,
unavailable lookup, out-of-order replies, return navigation, and the bidirectional
week/project heading links. The local fixture models the native profile state
update; real-game compatibility still needs verification after installation.
Also export JSON and reload without `trialHistoryAudit` or `resetState` to
verify that all eight fixture records survive. Fixture storage is confined to localhost.

The protocol was checked against the official CN frontend on 2026-09-18
(`main.bdda2571.chunk.js`): opening Stats calls `get_guild_trial_stats`; the
response supplies `guildId` and the complete `guildTrialStatList`. Archive
only parties whose `guild.currentTrialsData[kind].parties[trialHrid].done` is
true, using `guild.currentWeekStartAt` as the week identity. The bridge observes
responses and never sends that request. Keep complete stat rows, party state,
member snapshots and trial definitions; do not round the stored values.

### Trial history JSON import

The importer accepts exported envelopes with `schemaVersion: 1` or `2` and
a non-empty `records` array (up to 1,000 records, 1,000 members per record,
and a 10 MB file). Game captures retain record schema version 1. Import
validates every record before writing, previews new/duplicate/conflicting
keys, and rechecks storage on confirmation. For otherwise identical manual
records, unknown dates can be filled in after preview and confirmation.
Known dates and statistics conflicts are never replaced; an older undated
copy is treated as a duplicate. Write failures restore this attempt's exact
previous values, unless another page has since changed them. If rollback
itself fails, the UI reports remaining additions, date updates and recoveries.

Missing records are compared by their complete guild/week/project key; another
project in the same week never prevents restoration. A retained empty, malformed,
invalid or corrupt compressed value is shown as recoverable rather than as a
valid conflict. Confirmation explicitly authorizes only the damaged raw values
shown in that preview. Changed values require a fresh preview, unreadable storage
is unavailable, and valid conflicting records (including misplaced keys) remain
protected. Pending unsaved captures also take precedence.

Before replacing a damaged value, save and read back an exact local raw-value
backup under `mwi-guild-trial-recovery-v1:<planner-key>:<encoded-record-key>:<id>`.
Backup quota/access failure prevents replacement. Retries reuse an identical
verified backup; failed batch writes restore the original raw bytes, including
corrupt compression. Backups remain scoped to the character and server and can
be downloaded using **Export recovery backups** as `guild-trial-recovery-backup.json`.
This separate diagnostic format contains `recordKey`, `storageKey`, `rawValue`
and `savedAt`; it is not an ordinary trial-history import file. No automatic
backup deletion is performed.

Record provenance survives standard old and current export envelopes (versions
1 and 2). `isGameCapture` checks each record's schema version 1 and non-manual
source, so exporting and importing a capture does not exclude it from rankings,
absence evidence, project statistics or signup work warnings. Manual schema 2
records retain their existing exclusions. The import preview explains this;
no user provenance override is necessary for these identifiable backups.
Missing/invalid provenance is rejected rather than converted into a capture.

Manual transcripts use record schema version 2 and `source: "manual"`.
They have a stable `recordId` and `key = JSON.stringify(["manual", recordId])`,
separate from automatic capture keys. Missing `guildId`, `weekStartAt`,
`capturedAt` and member `characterId` are explicitly `null`. A known trial
calendar date is stored as `trialDate: "YYYY-MM-DD"`; otherwise use `null`.
Non-padded full dates such as `2026-9-3` are normalized. A known date derives
`weekStartAt` using UTC calendar arithmetic and `GUILD_TRIAL_FIRST_START_AT`
(2026-07-10): September 3 is week 8 (August 28), September 10 is week 9
(September 4). Explicit conflicting week starts and dates before week 1 are
rejected. No year is inferred from a yearless timestamp. Existing dated
records with null week starts are normalized on read without changing keys.
`guildName` may be a name or `null`. Each row has a unique `memberKey` mapped
to `members[memberKey].name`, a matching `trialHrid`, and numeric non-negative
`workDone` (skilling) or `damageDealt`, `healingDone`, and
`premitigatedDamageTaken` (combat). Keep `kind`, `party.done: true`, `points`
and `party.highestTier` (the latter two may be null). Preserve source text or
uncertain copied tokens in additional fields; do not invent game IDs or infer
missing values as zero. Exports now use envelope schema version 2 and can
contain both automatic and manual records.

Browser QA for import: test from an empty history and from existing records;
choose a file, inspect the preview, cancel once, then confirm. Include missing and
damaged combat keys alongside existing skilling records from the same week,
verify recovery notices and exported raw-value backups, and re-import standard
old/new game-capture backups without changing ranking/warning eligibility. Verify numeric
member names, missing IDs, duplicate/conflict skipping, invalid JSON, invalid
statistics, export/re-import and reload. Repeat preview and result states at
320, 360, 420, 460, 480, 520, 560, 610, 720, 900 and 1200 pixels, plus English
at 320, 610 and 900. Keep user-provided transcripts outside the repository and
use synthetic data for committed fixtures.

### Trial record display

`src/ui/trial-history-view.js` renders saved records and original member statistics
in two display modes: weekly projects and a horizontally scrollable project history.
The toolbar's fullscreen action uses the browser Fullscreen API on the existing
trial view. A sticky exit bar and Escape return to the sidebar; browser-initiated
exit synchronizes the controls. This is session-only and does not recreate the
view, alter saved records, or issue profile requests. Unsupported or denied
fullscreen requests show an inline status. Removing/rebuilding the panel leaves
fullscreen through the browser lifecycle. The trials matrix also checks fullscreen
entry/exit, mode changes, sticky controls, and unchanged historical storage.
Week selectors are horizontal rows of directly clickable buttons. Project selectors
place skilling projects on the first row and combat projects on a separate second
row, omitting empty categories. Each row scrolls independently; keyboard navigation
retains the complete project order across both rows.
All options render at once, with overflow contained in the selector; the active
choice is highlighted and revealed on selection. Arrow keys and Home/End select
adjacent or endpoint options. Background refresh preserves selector scroll position.
The player view also offers recorded-participation and average-multiple rankings;
week and project views retain their existing detail tables.
`historyWeeks` groups by trial week number (Friday-based) newest first, puts unknown
weeks last and retains all records. `historyProjects` groups by kind and project
HRID without combining member rows. Multiple records retain their guild/source
labels; the UI never resolves conflicts by silently selecting a winner.
Weekly layout uses four parallel skilling columns above two parallel combat columns;
missing records use unnamed placeholders because the saved data cannot identify
uncaptured projects. Project history places newer weeks on the left. Native horizontal
scrolling, focusable regions and left/right buttons keep both modes accessible.
At either rail edge, a fresh horizontal wheel/trackpad gesture of at least 100
CSS pixels selects the adjacent week (older to the right) or project in selector
order. A 240 ms quiet interval separates gestures; scrolling into an edge and
inertial continuation cannot switch selections in that same gesture. Nested wide
member tables must also reach the edge. Vertical scrolling and player mode are
unaffected; endpoint selections do not wrap. Reverse navigation lands at the
right edge of the destination rail. Existing selectors and buttons remain available.
Original member order and numeric precision are preserved. Member tables expand
to their full row count with no fixed height or internal vertical scrolling;
wide tables still scroll horizontally. Expanded raw records
and scroll positions survive background refreshes; changing the week/project resets
horizontal scrolling. Unknown weeks remain selectable and appear last in project mode.
`src/trial-history.js` owns record validation and metric display semantics: official
schema v1 omitted zero fields display as zero; explicit null and manual missing
fields remain unknown. The history audit also checks that analysis controls are absent.

Removed feature details and source recovery steps are preserved in
[Trial analytics restore guide](TRIAL_ANALYTICS_RESTORE.md).

### Low work-share warnings

Historical skilling member rows have a pale red background and a triangle warning
icon before the red name when that
completed record's raw work share is strictly below 0.9%. The tooltip and
accessible description explain the share. Exact 0.9% is not flagged; explicit
zero (including official v1 omitted zero) is valid. Missing metrics, an incomplete
known denominator, a zero total, and unfinished/combat trials are not flagged.
The warning overrides personalized name colors, gradient text, shadows and text
pseudo-elements in both history and native signup lists. Chat icons keep their
appearance; removing the warning restores native name styling.
The row background uses `:has()` on history table rows and native signup
`GuildPanel_memberRow__` nodes. The icon is an empty CSS pseudo-element with an
SVG mask, so native name text and React nodes remain unchanged. Hovered or
selected warning rows retain their red background with a mint outline; existing
keyboard focus indicators remain visible.

`src/ui/trial-signup-warning.js` decorates only native `GuildPanel_signupModal__`
member-name nodes, preserving native nodes and click handlers. It uses the most
recent saved participation before the signup week in the same guild and skilling
project, matches historical character IDs to the current roster, and requires a
current-week signup. Ambiguous current names and manual records without reliable
identity are skipped. Newer valid participation at or above the threshold clears
the warning; unknown newer data does not fall back to an older warning. The module
uses existing passive bridge context and history; it sends no requests and does
not modify signups, saved records, or exports. Closing/reusing the modal, changing
guild, and disposing the runtime remove owned decorations and restore tooltips.

The `trials` browser matrix covers name color, threshold boundaries, native click
preservation, reused nodes, project/guild changes, duplicate names, and teardown.
These fixtures do not establish installed-game behavior; separately check a real
signup list when the corresponding project and history are available.

### Historical trial member levels

The native signup modal reads `guildTrialSignupLevelMap[characterId]` from
`guild_characters_updated` / initial character data: `skillingTrialLevel` for
skilling and `combatLevel` for combat. `guild_trial_signup_updated` carries
`trialSignupLevels` for one member. Source verified against the official
`main.bdda2571.chunk.js` on 2026-09-21; use passive bridge messages only.

Keep the signup map separate from names and match `guildId`, `currentWeekStartAt`,
`signupWeekStartAt`, character ID and the signed-up project before capturing a
level. Reset signup context on guild/week changes. Store optional
`memberLevels` on each record, keyed by character ID (automatic records) or
`memberKey` (manual imports). Values are finite non-negative numbers or `null`;
missing/null displays as an em dash. Preserve combat decimals and raw stat rows.
Late roster messages may fill missing levels in matching automatic records;
never replace a known stored level or backfill other weeks or manual records.
Both schema versions remain compatible; exports include `memberLevels` when
available. The trial-history harness checks delayed capture, column order,
missing levels, and preservation after refresh/recapture.

The trial-history fixture checks a single row of three view modes with choices below, deduplicated player options, explicit player selection and keyboard switching without background queries. It also checks sortable member and numeric headers in weekly,
project, and player history views: ascending/descending toggles, independent table
state, unknown levels last, retained keyboard focus, cross-week highlighting,
complete rows, and no extra profile requests or stored-record changes.

### Trial display settings and summaries

The trial history audit exercises all sixteen combinations of level, work, share and average-multiple
columns in week, project and player views. It also checks every combat column independently (including
member identity and raw metrics), individual total/average/median switches, focus retention, hidden-sort
reset, all-hidden recovery, presets, full row retention, persistence and no extra profile requests.
The inline column manager groups basics, skilling, damage, healing, damage taken and summaries;
its switches apply immediately to all historical member tables. Compact hides ratios and summaries,
All enables every setting, and Reset defaults restores the original visible columns and summaries.
Each column, including member name, can be hidden; an empty-state message replaces all-hidden tables.
`src/trial-display.js` owns the field registry, presets and migration of the legacy combat/summary
switches. Explicit individual booleans take precedence over legacy groups. Display preferences use
the existing per-region/character key and are not part of trial exports. Overviews remain above the
member table and use known values only; missing values are never converted to zero.
All per-member averages exclude members whose corresponding metric is zero,
independently for work, damage, healing, damage taken and level summaries.
With no positive values the average and relative multiples are unavailable.
Known zero remains zero in rows, totals, coverage counts and medians.
Player rankings and overviews reuse these per-project baselines; their averaging
across attended trials or eligible weeks still retains valid zero scores.

Player names default to their captured chat icons and native name-color effects.
The top-right Simple names toggle removes only name decorations for the page
session; it preserves navigation, table columns and scores. Current cached
member cosmetics take precedence over saved captures, matched by character ID.
Missing cosmetics or unreadable game styles fall back to readable plain names.
Native CSS-module classes are discovered from loaded stylesheets, without profile
requests or copying arbitrary player HTML. Screenshot anonymity also removes all
cosmetics. Exported images freeze gradients, shadows and native pseudo-text layers.

Screenshot mode is a session-only trial-history view toggle. Player names use stable
anonymous numbers keyed by character ID (or exact name when no ID exists), shared
by rankings, original-stat tables, the player picker and profile headings. Raw JSON
panels and profile tooltips are omitted while enabled. Turning it off restores names;
game reload starts with the mode off. It does not anonymize exports or other game UI,
mutate snapshots, change ranking values or issue profile requests on toggle. The trials
matrix verifies both locales, all three views, detail navigation, stable aliases,
identity-based highlighting, restoration and unchanged storage.

Player search supports partial, case-insensitive names, Chinese composition, submit
and clear controls, and an empty-result message. Screenshot mode searches anonymous
labels; switching the mode clears the search input to avoid exposing a typed name.
The picker supports keyboard navigation, selection collapse, escaped names and a
60-player wrapping grid. Filtering never queries profiles or changes history.
Player ranking checks cover participation counts, ties, skilling/combat
averages and their combined sum, attendance sample counts, four simultaneously visible parallel columns, left/right
scroll controls, focus and scroll restoration, and contained tables. Hovering or focusing a player name
highlights that identity across all four rankings using the existing member-row highlight;
checks cover player switching, pointer/focus precedence, clearing on blur and refresh, and
click-through to player details and return to the ranking without background queries
or storage changes. Rankings use only game-captured schema v1 records and exclude
manual transcripts (schema v2 or explicit manual source), including manual records
with character IDs. Exported/restored game captures remain eligible; stored manual
records remain available to the existing history views. Each captured project counts
once, including zero contributions.
Skilling uses work / project mean work. The combined combat ranking sums valid damage
and healing multiples plus (valid premitigated-damage-taken multiple - 1) per project.
Missing damage taken or a zero denominator skips that term; valid zero becomes -1
and negative scores are retained. Separate metric rankings and player project
overviews retain their original multiples. Each category averages by guild week,
with one denominator per eligible week. Confirmed eligible absences count as zero;
membership must begin before the week starts. Native guildCharacterMap.joinTime
is captured passively with observation time and persisted as optional
membershipEvidence on game records. Evidence is isolated by guild and character
ID; different join periods remain separate. Recapture merges evidence without
discarding earlier periods. weekTrials preserves the expected category projects;
missing attendance becomes zero only when all those completed projects are saved.
Unknown membership, incomplete categories and unavailable multiples are excluded
and marked incomplete, as are known gaps within membership intervals. Only saved
completed weeks are covered. Manual records never provide attendance, membership,
completeness, or denominator evidence. Stable IDs stay separate from ID-less names.
The combined ranking adds both category averages without dividing by two. Its
displayed sample count sums the two categories. Each category counts actual captured
attendance at most once per week, including zero or unknown metrics; absence has no
sample. This `sampleCount` is separate from the eligible-week `count` used to average
confirmed absences as zero. Each category at 1× yields a combined 2×.
The pure weekly-ranking tests cover the 1.5/2.2/0.8 and absent/2.2/0.8 examples,
join boundaries, never-participating members, partial captures, cross-guild and
rejoin gaps, manual exclusion, evidence validation and recapture preservation.

The player rankings also include a current-guild joining-time table. It uses only
live roster membership evidence, sorts earliest first with ties, and leaves unknown
dates unranked at the end. Members without trial records can open their profiles.
Ranking columns can be reordered with pointer handles, arrow buttons, or Alt+Left/Right.
Order is validated and stored separately from table-field presets per region/character;
failed storage is reported without losing the current page order. Dragging is cancelled
on refresh or disposal. Screenshot export retains order and removes sorting controls.
The trials browser matrix covers pointer cancellation, commit, keyboard and button
moves, persistence, refresh, and unchanged trial records/profile request counts.

The trial overview places each category caption above its table even when the game
styles captions at the bottom. Rows show participation count, average multiple and
total multiple. Each category has an All trials footer: counts and valid multiples
are summed, and the average divides that total by valid samples (not by project
count). Missing multiples are excluded, valid zero remains zero, and no valid
samples show an em dash. The trials matrix checks captions, footers, totals and
contained four-column tables in both locales.

Player profiles include a default-open, independently collapsible trial overview before
skills and equipment. All ten skilling and five combat projects remain visible,
including projects without captured participations (0 / em dash). Statistics reuse
the ranking rules per project, averaging valid per-trial multiples equally. The
overview uses local history and remains available while profile data is loading or
unavailable. The trials matrix checks both categories, counts, zero vs missing
multiples, ordering, collapse retention, and narrow-screen containment.

Compact trial tables use intrinsic content widths. The width audit compares each
column with its widest header/cell content across all display-field combinations,
and checks that expanding raw JSON does not widen the project column. Headings,
summaries and metadata wrap within the width determined by member data.
Member-table wrappers are not scroll containers. Horizontal trackpad/wheel gestures
over rows scroll the outer project/week rail, just like gestures over headings;
vertical gestures continue to scroll the panel. This avoids nested horizontal
overscroll bounce without intercepting wheel events. The fixture checks visible
overflow and that assigning an inner scroll offset cannot shift the table.

Profile skills use five-column tiles matching equipment dimensions. The profile
audit checks native icon order, the 5/5/4/3 row grouping, accessible names, preserved
levels and unknown placeholders, and measures equal skill/equipment tile sizes
across the width matrix. Each skill tile also has a bottom-right house icon and
level from that selected player's `characterHouseRoomMap`, keyed by the official
`/house_rooms/*` HRID. The 17 skill-to-room mappings include all combat skills.
Explicit zero remains 0; an absent map/entry or invalid level displays an em dash,
never the active character's house or an inferred zero. Accessible tile names
include the house level. The trials matrix checks mapping, placeholders, and
bottom-right containment without overlapping the top-left skill level.
The profile facts show current activity and online status above total and combat
levels, followed by guild joining time. Both new rows use only the selected
profile's `sharableCharacter`: `actionType`, strict boolean `isOnline`, and
`hideOnlineStatus`. Hidden online status takes priority; absent/malformed activity
or presence remains unknown, never idle/offline inferred from missing data. Known
actions include all ten life skills, combat, labyrinth and special activities.
A visible note says these values reflect the last profile read. No automatic
refresh, additional request, or historical status inference is introduced.
The trials matrix checks row order, translation, narrow-width containment and
unchanged profile request counts. Skills and equipment use
independent native disclosures, initially open, with their state retained during
view refreshes. Equipment includes its following ability slots. The fixture checks
collapse/reopen visibility, unchanged stored records and no extra profile requests.

Equipped abilities also use five columns with the same tile dimensions as equipment.
An independent, default-open Shrines disclosure lists the five life and five combat guild-buff levels,
in that order, using the selected profile's `guildBuffLevelMap` or compatible
`characterGuildBuffMap`. An omitted shrine in a valid level map has level 0, as in
the native profile. A missing map or an explicit invalid level remains unknown. The trials
matrix checks all ten tiles, ordering, labels, and narrow-width containment.
Shrine tiles share the profile tooltip portal and typography. Their bonuses use
`guildBuffEntries()` from the upgrade page (including its existing cache hydration),
the selected profile level and the existing shrine-effect calculator/formatter.
Life `_skilling`/`_life` identifiers resolve by shrine and domain when needed.
Unknown player levels show per-level effects; absent definitions remain unavailable.
Profile tile tooltips reuse the installed game's read-only Skill, Ability and Item
tooltip renderers through `runtime/profile-tooltips.js`; they pass the selected
profile's XP, level and enhancement, without attaching game action handlers or
requesting data on hover. The adapter unwraps the native profile component from
`renderSharableProfile` and reads cached ReactDOM exports through an isolated
Webpack 4 module. These private integration points were checked against
`main.bdda2571.chunk.js`; missing APIs or missing XP fall back to an explicit
unavailable message. No original profile arrays are sorted in place.

`ui/profile-tooltip.js` owns the body-level tooltip, keyboard focus, Escape,
viewport positioning and cleanup on scroll, collapse, rerender or disposal.
The trial fixture covers five equal ability tiles, pointer/focus behavior, data
forwarding, fallback, containment and no profile requests or history writes.
Native game formula rendering still requires installed-game verification.

### Trial-history point estimate

The construction points summary also estimates the current lineup by summing each
project's latest known completed result from an earlier week in the same guild.
Both skilling and combat projects are included. The lineup comes from the official
`guildWeeklyTrialSet` even before trials start; completed party keys are a fallback
for older contexts. Guild and week changes clear the old lineup. Missing projects use the mean of
the matched project values; valid zero points participate in that mean. With no
matches, an incomplete lineup, or a stale current week, the estimate is unavailable.
The display reports matched and imputed counts. It reuses the trial history view's
loaded records and passive bridge updates, without changing forecasts, budgets,
saved points or exports. The construction matrix covers passive history updates
and mean imputation; pure tests cover latest records, boundaries and missing data.

### Persistent navigation and disclosure state

Persistence is an allowlist of user choices and validated data, not a dump of
runtime objects. Existing plans, budgets, point history/snapshots, market data,
trial records, column settings and ranking order retain their logical formats.
Large local cache values use the transparent encoding described below; exported
trial JSON retains its existing format.
The following additional choices now survive reloads:

| Area           | Saved choices                                                                                                                                                                           | Storage scope                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Panel/settings | Settings page open, expanded help topics                                                                                                                                                | Existing host-local UI key                           |
| Shrine plans   | Per-plan upgrade steps expanded                                                                                                                                                         | Existing UI plan entries                             |
| Construction   | Search, picker open, recent point history open, expanded building steps                                                                                                                 | Existing host/character planner key                  |
| Trials         | Week/project/player mode, selected week/project/member, return mode, player search and picker, simple names, screenshot mode, column settings disclosure, profile sections, table sorts | Host/character trial display key with `:view` suffix |

Old records without these fields retain their previous defaults. Construction
step expansion is limited to valid saved plans. Trial strings and sort lists
are bounded (200-character search, 500 sort entries), malformed fields fall back
independently, and unchanged trial rerenders do not rewrite storage. A failed
trial-view write keeps the current page usable and displays the existing save
failure message on refresh. Storage is browser-local; this is not a cross-device
backup and clearing site data removes it.

Do not restore live inventory, profile contents, sockets, observers, request
callbacks, DOM nodes, hover/focus, pixel scroll positions, open popovers, pending
imports, edit confirmations, unsaved form drafts or timed undo as current state.
The existing game-data hydration and cache freshness rules remain authoritative.
A saved player selection restores history navigation; profile details require an
explicit refresh after reload and do not trigger a new request during restoration.
