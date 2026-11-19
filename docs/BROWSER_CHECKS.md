# Browser and sidebar checks

[Development](DEVELOPMENT.md) · [Verification](TESTING.md)

## Local browser testing

### Automated matrix runner

The existing harness contracts can run in one command without reading every
successful page's DOM or taking a screenshot at every width:

```bash
# One-time browser setup after npm ci (or use an installed Chrome below).
npx playwright install chromium

# Full trial-history matrix: eleven Chinese widths and three English widths.
npm run test:browser -- --suite trials

# Use installed Chrome; no browser download is needed.
npm run test:browser -- --suite trials --channel chrome

# Multiple affected features; each uses its documented width/language matrix.
npm run test:browser -- --suite layout,credit,construction,settings

# Explicit smoke subset while iterating; NOT full matrix acceptance.
npm run test:browser -- --suite trials --widths 320,900 --locales zh,en
```

Suites: `layout`, `plan-stability`, `runtime-contracts`, `credit`, `construction`, `settings`, `storage-transfer`, `trials`, `shrine-upgrade`,
`upgrade-empty`, `market-filter`, `locale-race`, `sidebar-resize`,
`sidebar-startup`, `sidebar-integration`, `construction-snapshot`, `token-guide`. `--suite all` runs
all harness suites plus persistence; it is not the default for a small feature change.

The runner rebuilds current artifacts without archival once for the harness matrix, starts a loopback
server on a free port, and opens a fresh browser context for each case. It
blocks external requests and never connects to an existing game session.
Reload-based fixtures retain their own session state within that case.
It waits for the harness JSON report, rejects missing/empty checks, reports
page errors and timeouts as failures, and exits nonzero if any case fails.
Disclosure titles retain their feature-specific compact presentation and native
`details`/`summary` interaction. Shrine steps and trial sections use native markers; trial display settings and Recent weeks retain their existing
chevrons. Construction More actions uses its original compact icon control.
There is no shared full-row, 48px-minimum disclosure style. The runner measures
rendered disclosures, temporarily opening nested parents and restoring their
original states, to check visible indicators, readable labels and title overflow.
Changes across these controls require the construction, trials, shrine-upgrade,
layout, settings and upgrade-empty browser matrices.

Layout and construction reports additionally enforce their documented geometry
and readability fields; they do not use the same report shape as other suites.

Contextual help (forecast basis, trial collection/import/screenshot help, column
calculations, player overview and ranking methods) uses `mwi-context-help` with
shared escaped summary/section renderers from `ui/dom.js`. Explanations use a muted, content-width text trigger with a native triangle and a 36px hit target, without
a filled button or border. The introduction and titled paragraphs appear only when
expanded, at 13px with a 68ch maximum measure. Native Enter/Space behavior is retained. Settings,
record tables and other working controls keep their existing presentation.
Forecast explanations distinguish unavailable data, conflicts, historical-reference
fallback, insufficient evaluations and an evaluated mean/trend. The UI reports
model output; it does not select or modify the model.

Design sources: [GOV.UK Details](https://design-system.service.gov.uk/components/details/)
keeps necessary information visible and reveals secondary help on demand;
[NN/g progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
supports this layered structure; [Carbon tooltip guidance](https://carbondesignsystem.com/components/tooltip/usage/)
limits hover help to brief supplementary text. For this side panel, detailed
explanations stay inline and keyboard reachable. Verify construction and trials
matrices, including nested help, collapsed content hiding, long text and both locales.

Each case has one status line in the matrix stage log; the unified entry prints stage summaries. Full JSON reports and failure-only PNGs
are kept under `.workbench/browser-*`, with `matrix.json` recording the exact
planned and completed cases. Custom widths/locales are labelled as a subset;
they must not be reported as a complete documented matrix. Browser installation
or startup failure is a failed run, never a skipped pass. No automatic retries
hide intermittent failures. CI runs the small integration selection documented in
[Verification](TESTING.md#ci-diagnostics); affected full matrices remain separate.

Pointer/keyboard checks without a machine-readable harness report (such as
the native sidebar-tab manual audit below), visual quality review, export/reload
follow-ups and installed-game compatibility still need their documented checks.
The matrix runner does not claim to cover them.

Start the development server:

```bash
npm run serve
```

This command runs in the foreground; keep its terminal open. In the local macOS
workspace, double-click `启动开发服务.command` instead to install/check the three
launchd services through `03_工具与自动化/银河奶牛本地开发服务`. These start at login
and restart after exit, independently of the terminal or coding session. Its
`source/control.mjs status` checks process state and both HTTP artifacts; `restart`
reloads changed server code, and `uninstall` cancels background startup.
Do not run foreground and background services on the same port simultaneously.
Runtime, loader and harness requests rebuild when watched source files change;
unchanged sources reuse the last successful build and matching ETags return 304.
A failed build returns 503 instead of serving stale artifacts. Invite and enhancement services use
separate ports 4173 and 4175. Logs are in `~/Library/Logs/mwi-local-dev/`.

Then install:

```text
http://127.0.0.1:4174/milky-way-idle-guild-credit-dev-loader.user.js
```

The development loader buffers messages before the runtime arrives. The runtime
adopts that bridge across userscript/page windows, replays the buffer once and
observes existing and future official sockets without opening a connection.
The loader remains responsible for buffering subsequent frames. Regression tests
in `test/bridge-loader.test.js` exercise the generated loader, initial roster,
join times, later roster updates, reconnects and repeated runtime execution.
The `data-mwi-credit-bridge-diagnostics` root attribute reports
`development_loader_handoff`, `messageCount`, `trialRosterCount` and
`trialMembershipEvidenceCount` for read-only live checks. Ensure port 4174 serves
this project's runtime when using its loader; another project's server will fail
the loader's runtime-header check.

### Sidebar cold-start regression audit

To verify that the credit tab mounts as soon as the game's sidebar appears,
open:

```text
http://127.0.0.1:4174/test-harness.html?sidebarStartupAudit=1&resetState=1&sidebarWidth=420
```

The fixture removes both native sidebar variants before the runtime starts,
keeps unrelated child-list mutations flowing every `10ms`, and inserts the
sidebars `160ms` later. The audit measures the delay from fixture insertion to
the credit tab becoming available and requires it to stay below `500ms`, use
the visible Chinese game locale, remain a single tab after additional DOM
mutations, and open its connected panel normally. This catches both legacy
three-second polling delays and debounced observers that can be starved by a
continuously changing game DOM.

After `document.body.dataset.sidebarStartupAuditReady` becomes `"true"`,
inspect `#layout-audit-output` or evaluate:

```js
await window.__mwiSidebarStartupAuditReady;
```

Failures set `document.body.dataset.sidebarStartupAuditFailed` to `"true"` and
return `checks.auditCompleted: false`. Require every value in `checks` to be
`true`.

### Locale race regression audit

To reproduce a transient startup-locale mismatch, open:

```text
http://127.0.0.1:4174/test-harness.html?localeRaceAudit=1&resetState=1&sidebarWidth=420
```

The fixture deliberately exposes Chinese native sidebar labels while
`i18next.language`, `i18next.resolvedLanguage`, and `<html lang>` still report
English. It opens the plugin, selects the shrine-upgrade view, opens settings,
excludes one shrine from batch fill, and focuses that shrine control. The audit
first requires the sidebar entry, panel title, all three internal tabs, settings
title, construction visibility switch, and live shrine-level status to be
Chinese with no matching English copy in those nodes. It then changes both the
visible native labels and the runtime locale signals to English, waits through
the three-second sidebar inspection interval, and requires all static and live
copy to become English without losing the active view, open settings state,
persisted exclusion, construction switch value, or focused control.

After `document.body.dataset.localeRaceAuditReady` becomes `"true"`, inspect
`#layout-audit-output` or evaluate:

```js
await window.__mwiLocaleRaceAuditReady;
```

Successful and failed runs both set the ready dataset. Failures additionally
set `document.body.dataset.localeRaceAuditFailed` to `"true"` and return a JSON
error with `checks.auditCompleted: false`. Require every value in `checks` to be
`true`. Run this audit independently at sidebar widths `320`, `420`, `610`, and
`900`.

### Native sidebar resize regression audit

To verify that the plugin does not cover the game's resize target, open:

```text
http://127.0.0.1:4174/test-harness.html?sidebarResizeAudit=1&resetState=1&sidebarWidth=420
```

This fixture adds a native-style `10px` resize gutter with `z-index: 1` and
`cursor: col-resize`; its right half overlaps the sidebar. With the plugin open,
the audit requires `elementFromPoint()` at the gutter center to resolve to the
gutter, performs a pointer drag, verifies that the wrapper width grows by at
least `60px`, checks that the gutter remains the hit target at its new position,
and requires zero plugin-root horizontal overflow.

After `document.body.dataset.sidebarResizeAuditReady` becomes `"true"`, inspect
`#layout-audit-output` or evaluate:

```js
await window.__mwiSidebarResizeAuditReady;
```

Successful and failed runs both set the ready dataset. Failures additionally
set `document.body.dataset.sidebarResizeAuditFailed` to `"true"` and return a
JSON error with `checks.auditCompleted: false`. Require every value in `checks`
to be `true`. Run this audit independently at sidebar widths `320`, `420`,
`610`, and `900`; at every width the gutter contract, hit testing, drag delta,
post-drag reachability, and root overflow checks must all pass.

### Sidebar lifecycle and third-party interaction audit

```bash
npm run test:browser -- --suite sidebar-integration,sidebar-startup,locale-race,sidebar-resize --channel chrome
```

`sidebar-integration` covers Chinese widths 320/420/610/900 and English
320/610. It exercises a foreign tab that hides the entire native panel host,
handlers that stop events at document capture or the target, selection changes
without clicks, original display restoration, keyboard Home/End/arrows and
Enter, unique tab/panel ARIA links, stale duplicate suppression, removal and
remount, content mutation isolation, and disposal. Require all `checks` true.
These are synthetic compatibility contracts, not proof of an installed plugin
version working in the live game; also verify the real Guild/Invite/Enhance/
P&L/Planning/Profit tabs in both directions before release.

The native-sidebar implementation has three responsibilities: `src/ui/sidebar-dom.js`
locates native containers and validates node ownership; `src/ui/sidebar-interaction.js`
owns reversible selection/style writes, wheel bindings and the activation protocol;
`src/ui/sidebar-integration.js` owns the controller lifecycle. `src/userscript.js`
provides feature callbacks only. Internal feature tabs are a separate surface.

Create the Guild button directly, borrowing only native CSS classes; never copy
arbitrary native/plugin attributes. Keep `mwi-credit-sidebar-tab`,
`mwi-credit-optimizer`, `data-mwi-credit-tab` and the document-level
`mwi:sidebar-plugin-activated` string-owner protocol stable. A new controller
synchronously retires a previous controller using `mwi:guild-sidebar-replacing`
before acquiring shared DOM styles. Selection and scroll state belong to the live
nodes; no native tab ordering or new storage key is introduced.

The integration audit also covers disabled/modified clicks, click-only activation,
new sibling panels, selected Guild panel/host visibility recovery after delayed
`hidden`/inline `display: none` writes, `display` priority restoration, tab-bar and panel-host
replacement, cloned wheel markers, wheel boundaries, listener disposal and
same-version controller takeover. Node tests cover locator boundaries, clean
button creation, RTL scrolling and restoration after foreign writes. Reference
sources and licensing boundaries are recorded in `references/README.md`.

Locale refresh and panel-host replacement must retain an owned tab that is still
connected to the same tab bar, including its position and focus. MWITools 26.4.17
may anchor its P/L tab immediately after Guild, and Planning after P/L; moving
Guild to the end causes it to tear down an open panel. The integration audit
checks stable identity and adjacency with cloned foreign tabs, foreign selection
and hidden host preservation during locale refresh, updated panel/ARIA links,
and focus preservation when only the panel host is replaced. These committed
fixtures model the contract independently, without redistributing third-party
code. Public source verification does not prove the installed script is identical.

The runtime checks cached node ownership/visibility every three seconds and
performs a full sidebar search at most every thirty seconds while the cache is
valid. Missing/disconnected/hidden layouts invalidate it immediately. A local
observer catches tab changes and remounts; cold start observes the document
until mounting. Scheduling is coalesced without resetting a pending deadline,
so unrelated startup mutations cannot indefinitely delay mounting.

可选的四助手同页回归（需同级邀请、强化、资产三个项目）：

```bash
node tools/check-assistants-sidebar.mjs
```

使用实际侧栏控制器与合成面板，覆盖 440/680/900/1440 容器、12 个有向切换组合、延迟隐藏、
隐藏后更换容器、观察器漏报后的定时恢复、后台恢复事件和销毁。
页面进入往返缓存（`pagehide.persisted`）时保留运行时，恢复后继续工作；真正退出才销毁。保留内容节点与草稿；
其他标签选中后不恢复公会页面，包括重挂载与旧节点接管。报告位于
`.workbench/assistants-sidebar/report.json`。这不替代各项目完整界面或真实游戏验收。

### Native sidebar tab interaction audit

To simulate a narrow sidebar with more tabs than can fit, open:

```text
http://127.0.0.1:4174/test-harness.html?sidebarTabsAudit=1&resetState=1&sidebarWidth=320
```

The native tabs use fixed test widths in this fixture. With the pointer over
the tab row, verify that a vertical wheel gesture scrolls the row horizontally,
that the page keeps normal wheel behavior at either horizontal boundary, and
that no extra navigation or sorting controls are added.
