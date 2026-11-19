/* exported savedPluginUiState, savedUpgradePlans, upgradePlanFor, settingsFocusSnapshot, settingsGeometrySnapshot, prepareSettingsAudit */
/* global searchParams, settingsAudit, waitFor, elementRect, elementIsVisible, normalizedText, constructionPlannerStorageKey, savedConstructionPlans, dispatchAuditPointer, settleConstructionAudit */
const savedPluginUiState = () => {
  try {
    const saved = JSON.parse(localStorage.getItem("mwi-guild-credit-ui-state-v1") || "{}");
    return saved && typeof saved === "object" ? saved : {};
  } catch (_) {
    return {};
  }
};

const savedUpgradePlans = () =>
  (Array.isArray(savedPluginUiState().upgradePlans) ? savedPluginUiState().upgradePlans : [])
    .map((plan) => ({
      guildBuffHrid: plan.guildBuffHrid,
      startLevel: plan.startLevel,
      targetLevel: plan.targetLevel
    }))
    .sort((left, right) => String(left.guildBuffHrid).localeCompare(String(right.guildBuffHrid)));

const upgradePlanFor = (plans, guildBuffHrid) => plans.find((plan) => plan.guildBuffHrid === guildBuffHrid) || null;

const settingsFocusSnapshot = (root, settingsPanel) => {
  const active = document.activeElement;
  const rect = root?.contains(active) ? elementRect(active) : null;
  const rootRect = elementRect(root);
  return {
    role: root?.contains(active) ? active.getAttribute("data-role") || active.tagName : "",
    inSettings: Boolean(settingsPanel?.contains(active)),
    inViewport: Boolean(
      rect &&
      rootRect &&
      rect.height > 0 &&
      rect.top >= Math.max(0, rootRect.top) - 1 &&
      rect.bottom <= Math.min(window.innerHeight, rootRect.bottom) + 1
    )
  };
};

const settingsGeometrySnapshot = (root) => {
  const settingsPanel = root.querySelector('[data-role="settings-panel"]');
  const settingsTrigger = root.querySelector('[data-role="toggle-settings"]');
  const auditElements = Array.from(
    root.querySelectorAll(
      ".mwi-view-tabs-shell,.mwi-view-tabs-shell *,[data-role='settings-panel'],[data-role='settings-panel'] *"
    )
  );
  const visibleElements = auditElements.filter(elementIsVisible);
  const rootRect = elementRect(root);
  // Tab labels stay full-width inside a horizontal scroller. Audit painted
  // bounds so clipped tabs are not mistaken for overlap with pinned Settings.
  const paintedRect = (element) => {
    const rect = elementRect(element);
    const scroller = element.closest(".mwi-view-tabs");
    if (!rect || !scroller || element === scroller) return rect;
    const bounds = elementRect(scroller);
    return { ...rect, left: Math.max(rect.left, bounds.left), right: Math.min(rect.right, bounds.right) };
  };
  const horizontalOverflow = visibleElements
    .filter((element) => {
      const style = getComputedStyle(element);
      const intentionallyEllipsized = style.textOverflow === "ellipsis" && ["hidden", "clip"].includes(style.overflowX);
      const tabScroller = element.matches(".mwi-view-tabs") && style.overflowX === "auto";
      return !intentionallyEllipsized && !tabScroller && element.scrollWidth > element.clientWidth + 2;
    })
    .map((element) => ({
      className: String(element.className || ""),
      role: element.getAttribute("data-role") || "",
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth
    }));
  const boundaryOverflow = visibleElements
    .filter((element) => {
      const rect = paintedRect(element);
      return (
        rect && rect.right > rect.left && rootRect && (rect.left < rootRect.left - 1 || rect.right > rootRect.right + 1)
      );
    })
    .map((element) => ({
      className: String(element.className || ""),
      role: element.getAttribute("data-role") || "",
      rect: elementRect(element)
    }));
  const interactiveElements = visibleElements.filter((element) =>
    element.matches("button,input,select,textarea,a[href],[tabindex]:not([tabindex='-1'])")
  );
  const controlOverlaps = [];
  for (let leftIndex = 0; leftIndex < interactiveElements.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < interactiveElements.length; rightIndex += 1) {
      const left = interactiveElements[leftIndex];
      const right = interactiveElements[rightIndex];
      if (left.contains(right) || right.contains(left)) continue;
      const leftRect = paintedRect(left);
      const rightRect = paintedRect(right);
      const overlapWidth = Math.min(leftRect.right, rightRect.right) - Math.max(leftRect.left, rightRect.left);
      const overlapHeight = Math.min(leftRect.bottom, rightRect.bottom) - Math.max(leftRect.top, rightRect.top);
      if (overlapWidth > 1 && overlapHeight > 1)
        controlOverlaps.push({
          leftRole: left.getAttribute("data-role") || left.tagName,
          rightRole: right.getAttribute("data-role") || right.tagName,
          overlapWidth,
          overlapHeight
        });
    }
  }
  const shrineInputs = Array.from(settingsPanel.querySelectorAll('[data-role="settings-shrine-autofill"]'));
  const constructionSwitch = settingsPanel.querySelector('[data-role="settings-show-construction"]');
  const label = settingsPanel.getAttribute("aria-label") || "";
  return {
    rootOverflow: Math.max(0, root.scrollWidth - root.clientWidth),
    panelRect: elementRect(settingsPanel),
    horizontalOverflow,
    boundaryOverflow,
    controlOverlaps,
    trigger: {
      text: settingsTrigger.textContent.trim(),
      rect: elementRect(settingsTrigger),
      tabsRect: elementRect(root.querySelector(".mwi-view-tabs")),
      arrowCount: root.querySelectorAll('[data-role="move-active-view"]').length,
      label: settingsTrigger.getAttribute("aria-label") || "",
      controls: settingsTrigger.getAttribute("aria-controls") || "",
      expanded: settingsTrigger.getAttribute("aria-expanded") || ""
    },
    settings: {
      id: settingsPanel.id,
      label,
      headerAbsent: !settingsPanel.querySelector(
        ".mwi-settings-header, [data-role='settings-close'], #mwi-settings-title"
      ),
      statusLive: settingsPanel.querySelector('[data-role="settings-status"]')?.getAttribute("aria-live") || "",
      shrineInputCount: shrineInputs.length,
      shrineGameIconCount: settingsPanel.querySelectorAll('.mwi-settings-shrine-icon [data-icon-source="game"] use')
        .length,
      shrineEffects: Array.from(
        settingsPanel.querySelectorAll(".mwi-settings-shrine-effects"),
        (element) => element.textContent
      ),
      shrineEffectsDescribed: shrineInputs.every((input) =>
        Boolean(document.getElementById(input.getAttribute("aria-describedby")))
      ),
      allShrineInputsLabelled: shrineInputs.every((input) =>
        Boolean(input.id && settingsPanel.querySelector(`label[for="${CSS.escape(input.id)}"]`))
      ),
      constructionRole: constructionSwitch?.getAttribute("role") || "",
      constructionLabel: constructionSwitch?.closest("label")?.textContent.trim() || ""
    },
    focus: settingsFocusSnapshot(root, settingsPanel)
  };
};

const prepareSettingsAudit = async () => {
  document.getElementById("test-exchange-modal")?.remove();
  const creditTab = await waitFor(() => document.querySelector('[data-mwi-credit-tab="true"]'));
  creditTab.click();
  const panel = await waitFor(() => document.getElementById("mwi-credit-optimizer"));
  await waitFor(() => panel.dataset.activeView === "construction");
  await waitFor(() => panel.querySelectorAll(".mwi-construction-group").length === 1);

  const initial = {
    activeView: panel.dataset.activeView,
    panelOrder: savedPluginUiState().panelOrder || [],
    upgradePlans: savedUpgradePlans(),
    constructionPlans: savedConstructionPlans()
  };
  const settingsTrigger = panel.querySelector('[data-role="toggle-settings"]');
  settingsTrigger.focus();
  settingsTrigger.click();
  const settingsPanel = await waitFor(() => {
    const candidate = panel.querySelector('[data-role="settings-panel"]');
    return candidate && elementIsVisible(candidate) ? candidate : null;
  });
  await waitFor(() => settingsPanel.querySelectorAll('[data-role="settings-shrine-autofill"]').length === 4);
  await waitFor(
    () => settingsPanel.querySelectorAll('.mwi-settings-shrine-icon [data-icon-source="game"] use').length === 4
  );
  const opened = settingsGeometrySnapshot(panel);
  const help = settingsPanel.querySelector('[data-role="settings-help"]');
  const helpTopics = [...help.querySelectorAll("[data-settings-help-topic]")];
  const helpChecks = {
    helpHasEightCollapsedTopics: helpTopics.length === 8 && helpTopics.every((topic) => !topic.open),
    helpHasTranslatedContent: help.textContent.includes(
      document.documentElement.lang.startsWith("zh") ? "如何计算预测" : "How the forecast is calculated"
    ),
    helpHasNoUnfilledValues: !/\{[a-zA-Z]+\}/.test(help.textContent),
    noInlineExplanationBlocks: !panel.querySelector(
      '[data-role="view-panel-construction"] .mwi-context-help, .mwi-trial-guide, .mwi-trial-overview-help, .mwi-trial-display-help, .mwi-construction-planning-help, #mwi-construction-sort-hint'
    ),
    noOrphanedDescriptions: [...panel.querySelectorAll("[aria-describedby]")].every((node) =>
      node
        .getAttribute("aria-describedby")
        .split(/\s+/)
        .every((id) => document.getElementById(id))
    )
  };
  for (const topic of helpTopics) topic.querySelector("summary").click();
  const helpGeometry = settingsGeometrySnapshot(panel);
  helpChecks.expandedHelpFits =
    helpTopics.every((topic) => topic.open) &&
    helpGeometry.rootOverflow <= 1 &&
    helpGeometry.horizontalOverflow.length === 0 &&
    helpGeometry.boundaryOverflow.length === 0;
  for (const topic of helpTopics.slice(1)) topic.querySelector("summary").click();

  const separatePage = [...panel.querySelectorAll('[role="tabpanel"]')].every((page) => !elementIsVisible(page));
  const ensureSettingsOpen = () => {
    if (settingsPanel.hidden) settingsTrigger.click();
  };

  const spiritLifeHrid = "/guild_buffs/spirit_life";
  const spiritCombatHrid = "/guild_buffs/spirit_combat";
  const tempoLifeHrid = "/guild_buffs/tempo_life";
  const spiritLifeInput = settingsPanel.querySelector(
    `[data-role="settings-shrine-autofill"][data-guild-buff-hrid="${spiritLifeHrid}"]`
  );
  spiritLifeInput.click();
  await waitFor(() => (savedPluginUiState().guildShrineAutofillExcludedBuffHrids || []).includes(spiritLifeHrid));
  helpChecks.helpExpansionSurvivesRefresh = settingsPanel.querySelector("[data-settings-help-topic]").open;
  settingsPanel.querySelector("[data-settings-help-topic] summary").click();
  const exclusion = {
    excludedHrids: savedPluginUiState().guildShrineAutofillExcludedBuffHrids || [],
    spiritLifeChecked: spiritLifeInput.checked,
    spiritCombatChecked: settingsPanel.querySelector(
      `[data-role="settings-shrine-autofill"][data-guild-buff-hrid="${spiritCombatHrid}"]`
    ).checked
  };

  panel.querySelector('[data-role="view-upgrade"]').click();
  const lifeButton = await waitFor(() => {
    const button = panel.querySelector('[data-role="set-guild-shrine-target"][data-domain="life"]');
    return button && !button.disabled ? button : null;
  });
  lifeButton.click();
  const afterLifePlans = await waitFor(() => {
    const plans = savedUpgradePlans();
    return upgradePlanFor(plans, tempoLifeHrid) && upgradePlanFor(plans, spiritLifeHrid) ? plans : null;
  });
  const lifeFill = {
    plans: afterLifePlans,
    preservedSpiritLife: upgradePlanFor(afterLifePlans, spiritLifeHrid),
    filledTempoLife: upgradePlanFor(afterLifePlans, tempoLifeHrid)
  };

  const combatButton = await waitFor(() => {
    const button = panel.querySelector('[data-role="set-guild-shrine-target"][data-domain="combat"]');
    return button && !button.disabled ? button : null;
  });
  combatButton.click();
  const afterCombatPlans = await waitFor(() => {
    const plans = savedUpgradePlans();
    return upgradePlanFor(plans, spiritCombatHrid) ? plans : null;
  });
  const combatFill = {
    plans: afterCombatPlans,
    filledSpiritCombat: upgradePlanFor(afterCombatPlans, spiritCombatHrid)
  };

  ensureSettingsOpen();
  const tempoLifeInput = settingsPanel.querySelector(
    `[data-role="settings-shrine-autofill"][data-guild-buff-hrid="${tempoLifeHrid}"]`
  );
  tempoLifeInput.click();
  await waitFor(() => lifeButton.disabled);
  panel.querySelector('[data-role="view-upgrade"]').click();
  const guildShrineTargetStatus = panel.querySelector('[data-role="guild-shrine-target-status"]');
  const beforeExcludedNoop = savedUpgradePlans();
  lifeButton.click();
  await settleConstructionAudit();
  const afterExcludedNoop = savedUpgradePlans();
  const fullLifeExclusion = {
    buttonDisabled: lifeButton.disabled,
    buttonTitle: lifeButton.title,
    statusVisible: elementIsVisible(guildShrineTargetStatus),
    statusText: normalizedText(guildShrineTargetStatus),
    statusRole: guildShrineTargetStatus?.getAttribute("role") || "",
    statusLive: guildShrineTargetStatus?.getAttribute("aria-live") || "",
    beforePlans: beforeExcludedNoop,
    afterPlans: afterExcludedNoop,
    unchanged: JSON.stringify(beforeExcludedNoop) === JSON.stringify(afterExcludedNoop)
  };

  panel.querySelector('[data-role="view-construction"]').click();
  await waitFor(() => panel.dataset.activeView === "construction");
  await waitFor(() => panel.querySelectorAll(".mwi-construction-group").length === 1);
  const constructionStorageBefore = localStorage.getItem(constructionPlannerStorageKey) || "";
  const fullOrderBeforeHide = (savedPluginUiState().panelOrder || []).slice();
  ensureSettingsOpen();
  const constructionSwitch = settingsPanel.querySelector('[data-role="settings-show-construction"]');
  constructionSwitch.click();
  await waitFor(() => {
    const item = panel.querySelector('.mwi-view-tab-item[data-sort-key="construction"]');
    return panel.dataset.activeView === "credit" && item?.hidden;
  });
  const constructionHidden = {
    activeView: panel.dataset.activeView,
    tabVisible: elementIsVisible(panel.querySelector('[data-role="view-construction"]')),
    panelVisible: elementIsVisible(panel.querySelector('[data-role="construction-view"]')),
    settingsVisible: elementIsVisible(settingsPanel),
    switchChecked: constructionSwitch.checked,
    fullOrderBeforeHide,
    fullOrderAfterHide: (savedPluginUiState().panelOrder || []).slice(),
    constructionStorageUnchanged:
      constructionStorageBefore === (localStorage.getItem(constructionPlannerStorageKey) || ""),
    constructionPlans: savedConstructionPlans()
  };

  const visibleTabRolesBeforeKeyboard = Array.from(
    panel.querySelectorAll(".mwi-view-tab-item:not([hidden]) .mwi-view-tab"),
    (tab) => tab.dataset.role
  );
  const visibleCreditTab = panel.querySelector('[data-role="view-credit"]');
  visibleCreditTab.focus();
  visibleCreditTab.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  await waitFor(() => panel.dataset.activeView === "upgrade");
  const keyboardNavigation = {
    visibleTabRoles: visibleTabRolesBeforeKeyboard,
    activeView: panel.dataset.activeView,
    focus: settingsFocusSnapshot(panel, settingsPanel)
  };

  const creditItem = panel.querySelector('.mwi-view-tab-item[data-sort-key="credit"]');
  const upgradeItem = panel.querySelector('.mwi-view-tab-item[data-sort-key="upgrade"]');
  const creditRect = elementRect(creditItem);
  const upgradeRect = elementRect(upgradeItem);
  dispatchAuditPointer(creditItem, "pointerdown", {
    clientX: creditRect.left + creditRect.width / 2,
    clientY: creditRect.top + creditRect.height / 2
  });
  dispatchAuditPointer(creditItem, "pointermove", {
    clientX: upgradeRect.right + 8,
    clientY: upgradeRect.top + upgradeRect.height / 2
  });
  dispatchAuditPointer(creditItem, "pointerup", {
    clientX: upgradeRect.right + 8,
    clientY: upgradeRect.top + upgradeRect.height / 2
  });
  await waitFor(() => (savedPluginUiState().panelOrder || []).join("|") === "construction|upgrade|credit|trials");
  const pointerReorder = {
    fullOrder: (savedPluginUiState().panelOrder || []).slice(),
    visibleOrder: Array.from(
      panel.querySelectorAll(".mwi-view-tab-item:not([hidden])"),
      (item) => item.dataset.sortKey
    ),
    constructionHidden: panel.querySelector('.mwi-view-tab-item[data-sort-key="construction"]').hidden
  };
  // Synthetic pointer events do not emit their own follow-up click. Consume
  // the sortable's click guard before exercising the next real control.
  creditItem.click();

  ensureSettingsOpen();
  constructionSwitch.click();
  await waitFor(() => {
    const item = panel.querySelector('.mwi-view-tab-item[data-sort-key="construction"]');
    return savedPluginUiState().showConstructionView === true && item && !item.hidden && elementIsVisible(item);
  });
  const restoredConstructionTab = panel.querySelector('[data-role="view-construction"]');
  restoredConstructionTab.click();
  await waitFor(
    () =>
      panel.dataset.activeView === "construction" &&
      elementIsVisible(panel.querySelector('[data-role="construction-view"]')) &&
      panel.querySelectorAll(".mwi-construction-group").length === 1
  );
  const constructionRestored = {
    activeView: panel.dataset.activeView,
    tabVisible: elementIsVisible(restoredConstructionTab),
    tabSelected: restoredConstructionTab.getAttribute("aria-selected"),
    panelVisible: elementIsVisible(panel.querySelector('[data-role="construction-view"]')),
    panelLabelledBy: panel.querySelector('[data-role="construction-view"]').getAttribute("aria-labelledby") || "",
    settingsVisible: elementIsVisible(settingsPanel),
    switchChecked: constructionSwitch.checked,
    fullOrder: (savedPluginUiState().panelOrder || []).slice(),
    visibleOrder: Array.from(
      panel.querySelectorAll(".mwi-view-tab-item:not([hidden])"),
      (item) => item.dataset.sortKey
    ),
    constructionStorageUnchanged:
      constructionStorageBefore === (localStorage.getItem(constructionPlannerStorageKey) || ""),
    constructionPlans: savedConstructionPlans()
  };

  const trialSwitch = settingsPanel.querySelector('[data-role="settings-show-trials"]');
  const trialStorageBefore = Object.fromEntries(
    Object.keys(localStorage)
      .filter((key) => key.includes("trial"))
      .map((key) => [key, localStorage.getItem(key)])
  );
  panel.querySelector('[data-role="view-trials"]').click();
  ensureSettingsOpen();
  trialSwitch.click();
  const trialsHidden = {
    safeFallback: panel.dataset.activeView !== "trials",
    tabHidden: panel.querySelector('.mwi-view-tab-item[data-sort-key="trials"]').hidden,
    panelHidden: !elementIsVisible(panel.querySelector('[data-role="trials-view"]')),
    saved: savedPluginUiState().showTrialHistoryView === false,
    constructionUnchanged: savedPluginUiState().showConstructionView === true
  };
  constructionSwitch.click();
  const bothHidden =
    Array.from(panel.querySelectorAll(".mwi-view-tab-item:not([hidden])"), (item) => item.dataset.sortKey).join("|") ===
    "upgrade|credit";
  trialSwitch.click();
  const independentlyRestored =
    savedPluginUiState().showTrialHistoryView === true &&
    savedPluginUiState().showConstructionView === false &&
    !panel.querySelector('.mwi-view-tab-item[data-sort-key="trials"]').hidden;
  constructionSwitch.click();
  panel.querySelector('[data-role="view-construction"]').click();
  const trialsUnchanged = Object.entries(trialStorageBefore).every(
    ([key, value]) => localStorage.getItem(key) === value
  );
  ensureSettingsOpen();
  const layout = settingsGeometrySnapshot(panel);
  const nameDraft = settingsPanel.querySelector('[data-role="settings-sidebar-name"]');
  nameDraft.value = "Unsubmitted draft";
  settingsTrigger.click();
  const returnedToFeature =
    settingsPanel.hidden && elementIsVisible(panel.querySelector('[data-role="construction-view"]'));
  ensureSettingsOpen();
  const draftSurvivesReturn =
    settingsPanel.querySelector('[data-role="settings-sidebar-name"]').value === "Unsubmitted draft";
  const closeTarget = settingsPanel.querySelector('[data-role="settings-sidebar-name"]');
  closeTarget.focus();
  closeTarget.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await waitFor(() => settingsPanel.hidden && settingsTrigger.getAttribute("aria-expanded") === "false");
  const closed = {
    hidden: settingsPanel.hidden,
    expanded: settingsTrigger.getAttribute("aria-expanded"),
    focus: settingsFocusSnapshot(panel, settingsPanel)
  };
  const persisted = savedPluginUiState();
  const report = {
    locale: document.documentElement.lang,
    requestedSidebarWidth: Number(searchParams.get("sidebarWidth")) || null,
    initial,
    opened,
    exclusion,
    lifeFill,
    combatFill,
    fullLifeExclusion,
    constructionHidden,
    keyboardNavigation,
    pointerReorder,
    constructionRestored,
    layout,
    closed,
    persisted: {
      excludedHrids: persisted.guildShrineAutofillExcludedBuffHrids || [],
      showConstructionView: persisted.showConstructionView,
      activeView: persisted.activeView,
      panelOrder: persisted.panelOrder || []
    }
  };
  report.checks = {
    usageControlsRemoved: document.querySelector("[data-layu-usage-settings]") === null,
    ...helpChecks,
    shrineIconsAndEffectsVisible:
      opened.settings.shrineGameIconCount === 4 &&
      opened.settings.shrineEffectsDescribed &&
      opened.settings.shrineEffects.every((text) =>
        text.includes(document.documentElement.lang.startsWith("zh") ? "每级" : "Per level")
      ) &&
      opened.settings.shrineEffects.some((text) => text.includes("+0.4%")) &&
      opened.settings.shrineEffects.some((text) => text.includes("+3%")),
    trialSwitchAccessible:
      trialSwitch.getAttribute("role") === "switch" && Boolean(trialSwitch.closest("label")?.textContent.trim()),
    hidingActiveTrialsFallsBackAndPersists: Object.values(trialsHidden).every(Boolean),
    betaSwitchesAreIndependent: bothHidden && independentlyRestored,
    trialHistoryPreserved: trialsUnchanged,
    deterministicFixtureLoaded:
      initial.activeView === "construction" &&
      initial.panelOrder.join("|") === "construction|credit|upgrade" &&
      initial.constructionPlans.length === 1 &&
      initial.constructionPlans[0].buildingHrid === "/guild_buildings/guild_hall" &&
      upgradePlanFor(initial.upgradePlans, spiritLifeHrid)?.targetLevel === 1,
    settingsTextFollowsTabs:
      opened.trigger.text === (document.documentElement.lang.startsWith("zh") ? "设置" : "Settings") &&
      opened.trigger.arrowCount === 0 &&
      Math.abs(opened.trigger.rect.left - opened.trigger.tabsRect.right) <= 1 &&
      Math.abs(opened.trigger.rect.top - opened.trigger.tabsRect.top) <= 1,
    settingsPageHidesOtherPages: separatePage,
    returnRestoresFeatureAndDraft: returnedToFeature && draftSurvivesReturn,
    settingsPageIsAccessible:
      opened.trigger.controls === "mwi-settings-panel" &&
      opened.trigger.expanded === "true" &&
      Boolean(opened.trigger.label) &&
      opened.settings.id === "mwi-settings-panel" &&
      opened.settings.label === (document.documentElement.lang.startsWith("zh") ? "设置" : "Settings") &&
      opened.settings.headerAbsent &&
      opened.settings.statusLive === "polite" &&
      opened.settings.shrineInputCount === 4 &&
      opened.settings.allShrineInputsLabelled &&
      opened.settings.constructionRole === "switch" &&
      Boolean(opened.settings.constructionLabel),
    openingMovesFocusIntoSettings:
      opened.focus.role === "settings-shrine-autofill" && opened.focus.inSettings && opened.focus.inViewport,
    spiritLifeExclusionIsDomainSpecific:
      !exclusion.spiritLifeChecked &&
      exclusion.spiritCombatChecked &&
      exclusion.excludedHrids.includes(spiritLifeHrid) &&
      !exclusion.excludedHrids.includes(spiritCombatHrid),
    excludedExistingLifePlanIsPreserved:
      lifeFill.preservedSpiritLife?.startLevel === 0 &&
      lifeFill.preservedSpiritLife?.targetLevel === 1 &&
      lifeFill.filledTempoLife?.startLevel === 1 &&
      lifeFill.filledTempoLife?.targetLevel === 2,
    combatAutofillStillIncludesSpirit:
      combatFill.filledSpiritCombat?.startLevel === 0 && combatFill.filledSpiritCombat?.targetLevel === 2,
    excludingAllLifeShrinesNeverClearsPlans:
      fullLifeExclusion.buttonDisabled &&
      Boolean(fullLifeExclusion.buttonTitle) &&
      fullLifeExclusion.statusVisible &&
      fullLifeExclusion.statusText.includes(fullLifeExclusion.buttonTitle) &&
      (fullLifeExclusion.statusRole === "status" || fullLifeExclusion.statusLive === "polite") &&
      fullLifeExclusion.unchanged,
    hidingActiveConstructionFallsBackSafely:
      constructionHidden.activeView === "credit" &&
      !constructionHidden.tabVisible &&
      !constructionHidden.panelVisible &&
      constructionHidden.settingsVisible &&
      !constructionHidden.switchChecked,
    hidingConstructionPreservesPlanAndFullOrder:
      constructionHidden.constructionStorageUnchanged &&
      constructionHidden.constructionPlans.length === 1 &&
      constructionHidden.fullOrderBeforeHide.join("|") === "construction|credit|upgrade|trials" &&
      constructionHidden.fullOrderAfterHide.join("|") === "construction|credit|upgrade|trials",
    keyboardNavigationSkipsHiddenConstruction:
      keyboardNavigation.visibleTabRoles.join("|") === "view-credit|view-upgrade|view-trials" &&
      keyboardNavigation.activeView === "upgrade" &&
      keyboardNavigation.focus.role === "view-upgrade",
    pointerSortingSkipsHiddenConstruction:
      pointerReorder.constructionHidden &&
      pointerReorder.visibleOrder.join("|") === "upgrade|credit|trials" &&
      pointerReorder.fullOrder.join("|") === "construction|upgrade|credit|trials",
    restoringConstructionPreservesMergedOrderAndPlan:
      constructionRestored.activeView === "construction" &&
      constructionRestored.tabVisible &&
      constructionRestored.tabSelected === "true" &&
      constructionRestored.panelVisible &&
      constructionRestored.panelLabelledBy === "mwi-view-tab-construction" &&
      !constructionRestored.settingsVisible &&
      constructionRestored.switchChecked &&
      constructionRestored.fullOrder.join("|") === "construction|upgrade|credit|trials" &&
      constructionRestored.visibleOrder.join("|") === "construction|upgrade|credit|trials" &&
      constructionRestored.constructionStorageUnchanged &&
      constructionRestored.constructionPlans.length === 1 &&
      constructionRestored.constructionPlans[0].buildingHrid === "/guild_buildings/guild_hall",
    settingsPersistImmediately:
      report.persisted.excludedHrids.includes(spiritLifeHrid) &&
      report.persisted.excludedHrids.includes(tempoLifeHrid) &&
      report.persisted.showConstructionView === true &&
      report.persisted.activeView === "construction" &&
      report.persisted.panelOrder.join("|") === "construction|upgrade|credit|trials",
    escapeClosesSettingsAndRestoresTriggerFocus:
      closed.hidden && closed.expanded === "false" && closed.focus.role === "toggle-settings",
    noHorizontalOverflow:
      layout.rootOverflow === 0 && layout.horizontalOverflow.length === 0 && layout.boundaryOverflow.length === 0,
    noControlOverlap: layout.controlOverlaps.length === 0
  };
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.settingsAuditFailed = "false";
  document.body.dataset.settingsAuditReady = "true";
  return report;
};

window.__mwiSettingsAuditReady = settingsAudit
  ? prepareSettingsAudit().catch((error) => {
      const report = {
        failed: true,
        error: {
          name: String(error?.name || "Error"),
          message: String(error?.message || error || "Unknown settings audit error"),
          stack: String(error?.stack || "")
        },
        checks: { auditCompleted: false }
      };
      document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
      document.body.dataset.settingsAuditFailed = "true";
      document.body.dataset.settingsAuditReady = "true";
      return report;
    })
  : Promise.resolve(null);
