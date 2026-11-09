/* exported localeAuditCopy, pluginLocaleSnapshot, localeSnapshotMatches, localeSnapshotExcludes, localeAuditFocusSnapshot, localeAuditStateSnapshot, prepareLocaleRaceAudit */
/* global localeRaceAudit, waitFor, elementIsVisible, normalizedText, savedPluginUiState */
const localeAuditCopy = {
  "zh-CN": {
    sidebarCredit: "公会",
    panelTitle: "公会助手",
    creditView: "信用点性价比",
    upgradeView: "神龛升级",
    constructionView: "公会建设",
    settingsTitle: "设置",
    constructionSwitch: "显示公会建设页签",
    dynamicPrefix: "公会神龛等级已读取："
  },
  en: {
    sidebarCredit: "Guild",
    panelTitle: "Guild Assistant",
    creditView: "Credit value",
    upgradeView: "Shrine upgrades",
    constructionView: "Guild construction",
    settingsTitle: "Settings",
    constructionSwitch: "Show Guild construction",
    dynamicPrefix: "Guild shrine levels read:"
  }
};

const pluginLocaleSnapshot = () => {
  const root = document.getElementById("mwi-credit-optimizer");
  const constructionSwitch = root?.querySelector('[data-role="settings-show-construction"]');
  return {
    sidebarCredit: normalizedText(document.querySelector('#test-tabs [data-mwi-credit-tab="true"]')),
    panelTitle: normalizedText(root?.querySelector(":scope > h3")),
    creditView: normalizedText(root?.querySelector('[data-role="view-credit"]')),
    upgradeView: normalizedText(root?.querySelector('[data-role="view-upgrade"]')),
    constructionView: normalizedText(root?.querySelector('[data-role="view-construction"]')),
    settingsTitle: root?.querySelector('[data-role="settings-panel"]')?.getAttribute("aria-label") || "",
    constructionSwitch: normalizedText(
      constructionSwitch?.closest(".mwi-settings-switch")?.querySelector(".mwi-settings-switch-copy strong")
    ),
    dynamicStatus: normalizedText(root?.querySelector('[data-role="guild-shrine-target-status"]'))
  };
};

const localeSnapshotMatches = (snapshot, expected) =>
  [
    "sidebarCredit",
    "panelTitle",
    "creditView",
    "upgradeView",
    "constructionView",
    "settingsTitle",
    "constructionSwitch"
  ].every((key) => snapshot[key] === expected[key]) && snapshot.dynamicStatus.startsWith(expected.dynamicPrefix);

const localeSnapshotExcludes = (snapshot, unexpected) =>
  [
    "sidebarCredit",
    "panelTitle",
    "creditView",
    "upgradeView",
    "constructionView",
    "settingsTitle",
    "constructionSwitch"
  ].every((key) => snapshot[key] !== unexpected[key]) && !snapshot.dynamicStatus.startsWith(unexpected.dynamicPrefix);

const localeAuditFocusSnapshot = (root) => {
  const active = document.activeElement;
  return {
    role: root?.contains(active) ? active.getAttribute("data-role") || active.tagName : "",
    guildBuffHrid: root?.contains(active) ? active.dataset.guildBuffHrid || "" : "",
    inPlugin: Boolean(root?.contains(active))
  };
};

const localeAuditStateSnapshot = (excludedHrid = "") => {
  const root = document.getElementById("mwi-credit-optimizer");
  const settingsPanel = root?.querySelector('[data-role="settings-panel"]');
  const excludedInput = Array.from(root?.querySelectorAll('[data-role="settings-shrine-autofill"]') || []).find(
    (input) => input.dataset.guildBuffHrid === excludedHrid
  );
  const persisted = savedPluginUiState();
  return {
    activeView: root?.dataset.activeView || "",
    selectedView: root?.querySelector('.mwi-view-tab[aria-selected="true"]')?.dataset.role || "",
    settingsSelected: root?.querySelector('[data-role="toggle-settings"]')?.getAttribute("aria-current") === "page",
    visibleViews: Array.from(root?.querySelectorAll('[role="tabpanel"]') || [])
      .filter(elementIsVisible)
      .map((view) => view.dataset.role),
    settingsOpen:
      root?.querySelector('[data-role="toggle-settings"]')?.getAttribute("aria-expanded") === "true" &&
      settingsPanel?.hidden === false,
    constructionChecked: Boolean(root?.querySelector('[data-role="settings-show-construction"]')?.checked),
    excludedHrid,
    excludedChecked: excludedInput ? excludedInput.checked : null,
    persistedExcluded: Array.isArray(persisted.guildShrineAutofillExcludedBuffHrids)
      ? persisted.guildShrineAutofillExcludedBuffHrids.includes(excludedHrid)
      : false,
    focus: localeAuditFocusSnapshot(root)
  };
};

const prepareLocaleRaceAudit = async () => {
  const creditTab = await waitFor(() => document.querySelector('#test-tabs [data-mwi-credit-tab="true"]'), 6000);
  creditTab.click();
  let root = await waitFor(() => {
    const candidate = document.getElementById("mwi-credit-optimizer");
    return candidate && !candidate.hidden ? candidate : null;
  }, 6000);
  root.querySelector('[data-role="view-upgrade"]').click();
  await waitFor(() => root.dataset.activeView === "upgrade");
  const settingsTrigger = root.querySelector('[data-role="toggle-settings"]');
  if (settingsTrigger.getAttribute("aria-expanded") !== "true") settingsTrigger.click();
  const firstShrineInput = await waitFor(() => root.querySelector('[data-role="settings-shrine-autofill"]'), 6000);
  firstShrineInput.focus();
  if (firstShrineInput.checked) firstShrineInput.click();
  firstShrineInput.focus();
  await new Promise((resolve) => {
    setTimeout(resolve, 180);
  });

  const excludedHrid = firstShrineInput.dataset.guildBuffHrid;
  const initial = {
    htmlLocale: document.documentElement.lang,
    i18nextLanguage: window.i18next.language,
    i18nextResolvedLanguage: window.i18next.resolvedLanguage,
    nativeFirstTab: normalizedText(document.querySelector('#test-tabs [data-tab-key="inventory"]')),
    copy: pluginLocaleSnapshot(),
    state: localeAuditStateSnapshot(excludedHrid)
  };

  const localeChangedAt = performance.now();
  window.__mwiHarnessSetLocale("en");
  await new Promise((resolve) => {
    setTimeout(resolve, 3200);
  });
  root = await waitFor(() => {
    const candidate = document.getElementById("mwi-credit-optimizer");
    return candidate && !candidate.hidden ? candidate : null;
  }, 6000);
  const switched = {
    elapsedMs: Math.round(performance.now() - localeChangedAt),
    htmlLocale: document.documentElement.lang,
    i18nextLanguage: window.i18next.language,
    i18nextResolvedLanguage: window.i18next.resolvedLanguage,
    nativeFirstTab: normalizedText(document.querySelector('#test-tabs [data-tab-key="inventory"]')),
    copy: pluginLocaleSnapshot(),
    state: localeAuditStateSnapshot(excludedHrid)
  };

  root.querySelector('[data-role="toggle-settings"]').click();
  const returned = localeAuditStateSnapshot(excludedHrid);
  const report = { initial, switched, returned };
  report.checks = {
    fixtureStartsWithConflictingSignals:
      initial.htmlLocale === "en" &&
      initial.i18nextLanguage === "en" &&
      initial.i18nextResolvedLanguage === "en" &&
      initial.nativeFirstTab === "库存",
    visibleNativeChineseWinsInitialRace: localeSnapshotMatches(initial.copy, localeAuditCopy["zh-CN"]),
    initialKeyCopyContainsNoEnglish: localeSnapshotExcludes(initial.copy, localeAuditCopy.en),
    localeSwitchRunsAfterThreeSecondInspection:
      switched.elapsedMs >= 3000 &&
      switched.htmlLocale === "en" &&
      switched.i18nextLanguage === "en" &&
      switched.i18nextResolvedLanguage === "en" &&
      switched.nativeFirstTab === "Inventory",
    staticAndDynamicCopySwitchToEnglish: localeSnapshotMatches(switched.copy, localeAuditCopy.en),
    switchedKeyCopyContainsNoChinese: localeSnapshotExcludes(switched.copy, localeAuditCopy["zh-CN"]),
    activeViewSurvivesLocaleRefresh:
      initial.state.activeView === "upgrade" &&
      switched.state.activeView === initial.state.activeView &&
      !initial.state.selectedView &&
      !switched.state.selectedView &&
      initial.state.settingsSelected &&
      switched.state.settingsSelected &&
      initial.state.visibleViews.length === 0 &&
      switched.state.visibleViews.length === 0,
    returnAfterLocaleRefreshRestoresFeature:
      !returned.settingsOpen &&
      !returned.settingsSelected &&
      returned.activeView === "upgrade" &&
      returned.selectedView === "view-upgrade" &&
      returned.visibleViews.join(",") === "upgrade-view",
    settingsStateSurvivesLocaleRefresh:
      initial.state.settingsOpen &&
      switched.state.settingsOpen &&
      initial.state.constructionChecked &&
      switched.state.constructionChecked &&
      initial.state.excludedChecked === false &&
      switched.state.excludedChecked === false &&
      initial.state.persistedExcluded &&
      switched.state.persistedExcluded,
    focusSurvivesLocaleRefresh:
      initial.state.focus.inPlugin &&
      switched.state.focus.inPlugin &&
      switched.state.focus.role === initial.state.focus.role &&
      switched.state.focus.guildBuffHrid === initial.state.focus.guildBuffHrid
  };
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.localeRaceAuditFailed = "false";
  document.body.dataset.localeRaceAuditReady = "true";
  return report;
};

window.__mwiLocaleRaceAuditReady = localeRaceAudit
  ? prepareLocaleRaceAudit().catch((error) => {
      const report = {
        failed: true,
        error: {
          name: String(error?.name || "Error"),
          message: String(error?.message || error || "Unknown locale race audit error"),
          stack: String(error?.stack || "")
        },
        checks: { auditCompleted: false }
      };
      document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
      document.body.dataset.localeRaceAuditFailed = "true";
      document.body.dataset.localeRaceAuditReady = "true";
      return report;
    })
  : Promise.resolve(null);
