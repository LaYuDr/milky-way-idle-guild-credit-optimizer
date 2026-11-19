/* exported runShrineUpgradeAudit, prepareUpgradeEmptyAudit */
/* global searchParams, upgradeEmptyAudit, upgradeEmptyAuditStageKey, upgradeEmptyAuditEvidenceKey, english, waitFor, prepareLayoutAudit, auditCreditNavigation */
async function runShrineUpgradeAudit() {
  await prepareLayoutAudit();
  const panel = document.getElementById("mwi-credit-optimizer");
  const list = panel.querySelector('[data-role="upgrade-plan-list"]');
  const checks = {};
  checks.addedPlansCollapsedByDefault = [...list.querySelectorAll(".mwi-upgrade-plan")].every(
    (row) => row.querySelector(".mwi-shrine-plan-body").hidden
  );
  const planIds = [...list.querySelectorAll(".mwi-upgrade-plan")].map((row) => row.dataset.planId);
  for (const planId of planIds) {
    const row = [...list.querySelectorAll(".mwi-upgrade-plan")].find((node) => node.dataset.planId === planId);
    if (row.querySelector(".mwi-shrine-plan-body").hidden) row.querySelector('[data-role="toggle-plan"]').click();
  }
  const purchaseBridge = window.__mwiGuildCreditBridge;
  const previousPurchaseInventory = purchaseBridge.characterItems;
  purchaseBridge.characterItems = [
    { itemHrid: "/items/beast_hide", itemLocationHrid: "/item_locations/inventory", count: 125 }
  ];
  purchaseBridge.characterItemsRevision = Number(purchaseBridge.characterItemsRevision || 0) + 1;
  purchaseBridge.onCharacterItemsUpdated?.();
  await waitFor(() => panel.querySelector('.mwi-material-plan-item [data-role="market-item-link"]'));
  const purchaseCalls = [];
  const savedNavigate = purchaseBridge.goToMarketplace;
  const savedPrefill = purchaseBridge.armPurchasePrefill;
  const materialLinks = [...panel.querySelectorAll('.mwi-material-plan-item [data-role="market-item-link"]')];
  try {
    purchaseBridge.goToMarketplace = (hrid, level) => {
      purchaseCalls.push([hrid, level]);
      return true;
    };
    purchaseBridge.armPurchasePrefill = (hrid, quantity) => purchaseCalls.push([hrid, quantity]);
    checks.purchaseQuantityMatchesShortfall =
      materialLinks.length > 0 &&
      materialLinks.every((link) => {
        const method = link.closest(".mwi-material-plan");
        const required = Number(
          method.querySelector(".mwi-material-plan-need strong").textContent.replace(/[^0-9]/g, "")
        );
        const inventory = Number(
          method.querySelector(".mwi-material-plan-item small").textContent.replace(/[^0-9]/g, "")
        );
        const missing = Math.max(0, required - inventory);
        return Number(link.dataset.purchaseQuantity) === missing;
      });
    const link = materialLinks.find((candidate) => Number(candidate.dataset.purchaseQuantity) > 0);
    link?.click();
    checks.purchaseIconPassesQuantity =
      Boolean(link) &&
      purchaseCalls.length === 2 &&
      purchaseCalls[0][0] === link.dataset.itemHrid &&
      purchaseCalls[0][1] === 0 &&
      purchaseCalls[1][0] === link.dataset.itemHrid &&
      purchaseCalls[1][1] === Number(link.dataset.purchaseQuantity);
  } finally {
    purchaseBridge.goToMarketplace = savedNavigate;
    purchaseBridge.armPurchasePrefill = savedPrefill;
    purchaseBridge.characterItems = previousPurchaseInventory;
    purchaseBridge.characterItemsRevision = Number(purchaseBridge.characterItemsRevision || 0) + 1;
    purchaseBridge.onCharacterItemsUpdated?.();
  }
  const row = () => list.querySelector('[data-guild-buff-hrid="/guild_buffs/tempo_combat"]');
  const change = async (role, value) => {
    const input = row().querySelector(`[data-role="${role}"]`);
    row().querySelector(`[data-picker-role="${role}"]`).focus();
    input.value = String(value);
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((resolve) => {
      setTimeout(resolve, 80);
    });
  };
  const trigger = (role) => row().querySelector(`[data-picker-role="${role}"]`);
  const popup = () => document.querySelector(".mwi-shrine-picker-popover");
  const key = (element, value) =>
    element.dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true, cancelable: true }));
  const delay = () =>
    new Promise((resolve) => {
      setTimeout(resolve, 80);
    });
  checks.nativeChoicesHidden = [...row().querySelectorAll("select")].every(
    (el) => el.hidden && !el.getClientRects().length
  );
  trigger("plan-buff").scrollIntoView({ block: "center" });
  await delay();
  trigger("plan-buff").click();
  checks.customGroups = popup().querySelectorAll('[role="group"]').length === 2;
  checks.choiceDescriptions = Boolean(popup().querySelector(".mwi-shrine-picker-copy small"));
  checks.selectedIndicator = Boolean(popup().querySelector('[aria-selected="true"] .mwi-shrine-picker-check svg'));
  const selectedTokenCost = () =>
    popup().querySelector('[aria-selected="true"] .mwi-shrine-picker-token-cost strong')?.textContent;
  const nativeShrineOptions = row().querySelector('[data-role="plan-buff"]').options;
  const expectedTokenCosts = {
    "/guild_buffs/tempo_life": "2,000",
    "/guild_buffs/spirit_life": "1,000",
    "/guild_buffs/tempo_combat": "1,350",
    "/guild_buffs/spirit_combat": "850"
  };
  const shrineOptions = [...popup().querySelectorAll('[role="option"]')];
  checks.nextLevelTokenCosts =
    shrineOptions.length === Object.keys(expectedTokenCosts).length &&
    shrineOptions.every(
      (option) =>
        option.querySelector(".mwi-shrine-picker-token-cost strong")?.textContent ===
        expectedTokenCosts[nativeShrineOptions[Number(option.dataset.optionIndex)].value]
    );
  checks.tokenCostFitsAndIsDescribed = [...popup().querySelectorAll(".mwi-shrine-picker-token-cost")].every((cost) => {
    const option = cost.closest('[role="option"]');
    return (
      option.getAttribute("aria-describedby").split(" ").includes(cost.id) &&
      cost.getBoundingClientRect().right <= option.getBoundingClientRect().right &&
      cost.scrollWidth <= cost.clientWidth + 1
    );
  });
  const bounds = popup().getBoundingClientRect();
  checks.popupWithinViewport =
    bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0 && bounds.bottom <= innerHeight;
  checks.popupTopLayer = popup().matches(":popover-open");
  const disabled = popup().querySelector('[aria-disabled="true"]');
  const beforeChoice = row().dataset.guildBuffHrid;
  disabled?.click();
  checks.disabledCannotSelect = Boolean(disabled) && Boolean(popup()) && row().dataset.guildBuffHrid === beforeChoice;
  key(popup(), "Escape");
  checks.escapeReturnsFocus = !popup() && document.activeElement === trigger("plan-buff");
  trigger("plan-target").click();
  key(popup(), "Home");
  key(popup(), "Enter");
  await delay();
  checks.keyboardSelectsLevel = row().querySelector('[data-role="plan-target"]').value === "1";
  checks.selectionReturnsFocus = document.activeElement === trigger("plan-target");
  trigger("plan-target").click();
  key(popup(), "End");
  checks.keyboardEnd = popup().querySelector("[data-active]").dataset.optionIndex === "1";
  key(popup(), "ArrowUp");
  checks.keyboardArrows = popup().querySelector("[data-active]").dataset.optionIndex === "0";
  key(popup(), "2");
  checks.typeahead = popup().querySelector("[data-active]").dataset.optionIndex === "1";
  popup().querySelector('[data-option-index="1"]').click();
  await delay();
  checks.pointerSelectsLevel = row().querySelector('[data-role="plan-target"]').value === "2";
  trigger("plan-target").click();
  key(popup(), "Tab");
  checks.tabCloses = !popup();
  trigger("plan-buff").click();
  panel.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  checks.outsideDismisses = !popup();
  trigger("plan-target").click();
  const refreshSelect = row().querySelector('[data-role="plan-start"]');
  refreshSelect.value = "1";
  refreshSelect.dispatchEvent(new Event("change", { bubbles: true }));
  await delay();
  checks.popupSurvivesRefresh =
    Boolean(popup()) &&
    trigger("plan-target").getAttribute("aria-expanded") === "true" &&
    popup().querySelectorAll('[role="option"]').length === 1;
  key(popup(), "Escape");
  checks.groupedChoices = row().querySelectorAll('[data-role="plan-buff"] optgroup').length === 2;
  checks.shrineGameIcon = Boolean(row().querySelector('[data-icon-source="game"] use'));
  checks.effectsAvailable = row().querySelectorAll(".mwi-shrine-effect-comparison>div").length === 2;
  checks.detailsCollapsed = !row().querySelector("details[data-shrine-steps]").open;
  await change("plan-start", 0);
  await change("plan-target", 2);
  checks.effectTarget = [...row().querySelectorAll(".mwi-shrine-effect-comparison dd strong")].every(
    (el) => el.textContent === "+0.8%"
  );
  checks.effectStart = [...row().querySelectorAll(".mwi-shrine-effect-comparison dd>span")].every(
    (el) => el.textContent === "+0%"
  );
  checks.costTotal = row().querySelector(".mwi-shrine-plan-cost").textContent.includes("2,400");
  checks.focusRetained = document.activeElement === row().querySelector('[data-picker-role="plan-target"]');
  row().querySelector("summary[data-shrine-steps-summary]").click();
  checks.twoSteps = row().querySelectorAll("[data-shrine-step]").length === 2;
  checks.firstStepCost = row().querySelector('[data-shrine-step="1"]').textContent.includes("900");
  checks.secondStepEffect = row().querySelector('[data-shrine-step="2"]').textContent.includes("+0.8%");
  await change("plan-start", 1);
  trigger("plan-buff").click();
  checks.nextLevelTokenCostFollowsPlanStart = selectedTokenCost() === "1,660";
  key(popup(), "Escape");
  checks.stepsRemainOpen = row().querySelector("details[data-shrine-steps]").open;
  checks.onlySelectedSteps =
    row().querySelectorAll("[data-shrine-step]").length === 1 && row().querySelector('[data-shrine-step="2"]') !== null;
  checks.noStartCost =
    row().querySelector(".mwi-shrine-plan-cost").textContent.includes("1,500") &&
    !row().querySelector(".mwi-shrine-plan-cost").textContent.includes("2,400");
  await change("plan-start", 0);
  row().querySelector('[data-role="shrine-target-next"]').click();
  checks.nextLevel = row().querySelector('[data-role="plan-target"]').value === "1";
  row().querySelector('[data-role="shrine-target-cap"]').click();
  checks.guildCap = row().querySelector('[data-role="plan-target"]').value === "2";
  checks.duplicateChoicesDisabled = [...row().querySelectorAll('[data-role="plan-buff"] option')]
    .filter((el) => !el.selected)
    .every((el) => el.disabled);
  const savedBefore = JSON.stringify(window.__mwiGuildCreditBridge.guildBuffLevels);
  row().querySelector("summary[data-shrine-steps-summary]").click();
  row().querySelector("summary[data-shrine-steps-summary]").click();
  checks.onlyLocalPlanning = JSON.stringify(window.__mwiGuildCreditBridge.guildBuffLevels) === savedBefore;
  const collapse = () => row().querySelector('[data-role="toggle-plan"]');
  const planBody = () => row().querySelector(".mwi-shrine-plan-body");
  const totalsBefore = panel.querySelector('[data-role="upgrade-results"]').textContent;
  const heightBefore = row().getBoundingClientRect().height;
  collapse().focus();
  collapse().click();
  checks.planCollapsed = planBody().hidden && !planBody().getClientRects().length;
  checks.collapsedHeight = row().getBoundingClientRect().height < heightBefore / 2;
  checks.collapseAria =
    collapse().getAttribute("aria-expanded") === "false" &&
    document.getElementById(collapse().getAttribute("aria-controls")) === planBody();
  checks.collapseFocus = document.activeElement === collapse();
  checks.collapseIndependent =
    [...list.querySelectorAll(".mwi-shrine-plan-body")].filter((el) => el.hidden).length === 1;
  checks.collapsedSummary =
    Boolean(row().querySelector('[data-picker-role="plan-buff"]').getClientRects().length) &&
    ["plan-start", "plan-target"].every((role) => trigger(role).checkVisibility()) &&
    trigger("plan-target").textContent.includes("2");
  checks.levelControlsOutsideDetails = ["plan-start", "plan-target"].every(
    (role) => !trigger(role).closest(".mwi-shrine-plan-body")
  );
  const buffBounds = trigger("plan-buff").getBoundingClientRect();
  const startBounds = trigger("plan-start").getBoundingClientRect();
  const wideHeader =
    getComputedStyle(row().querySelector(".mwi-shrine-plan-header")).gridTemplateColumns.split(" ").length === 5;
  checks.compactResponsiveLayout = wideHeader
    ? Math.abs(buffBounds.top - startBounds.top) < 1
    : startBounds.top >= buffBounds.bottom;
  const headerBounds = row().querySelector(".mwi-shrine-plan-header").getBoundingClientRect();
  checks.compactShrineWidth = wideHeader || buffBounds.width >= headerBounds.width - 80;
  checks.levelValuesStayOnOneLine = ["plan-start", "plan-target"].every((role) => {
    const value = trigger(role).querySelector("span");
    return value.getBoundingClientRect().height <= parseFloat(getComputedStyle(value).lineHeight) * 1.1;
  });
  checks.levelLabelsNotClipped = [
    ...row().querySelectorAll(".mwi-shrine-level-controls .mwi-upgrade-field-label")
  ].every((label) => getComputedStyle(label).textOverflow !== "ellipsis" && label.scrollWidth <= label.clientWidth + 1);
  const collapsedTotals = panel.querySelector('[data-role="upgrade-results"]').textContent;
  trigger("plan-target").click();
  key(popup(), "Home");
  key(popup(), "Enter");
  await delay();
  checks.collapsedTargetEditable =
    planBody().hidden &&
    row().querySelector('[data-role="plan-target"]').value === "1" &&
    panel.querySelector('[data-role="upgrade-results"]').textContent !== collapsedTotals &&
    document.activeElement === trigger("plan-target");
  trigger("plan-start").click();
  key(popup(), "End");
  key(popup(), "Enter");
  await delay();
  checks.collapsedStartEditable =
    planBody().hidden &&
    row().querySelector('[data-role="plan-start"]').value === "1" &&
    row().querySelector('[data-role="plan-target"]').value === "2" &&
    document.activeElement === trigger("plan-start");
  const editedPlan = JSON.parse(localStorage.getItem("mwi-guild-credit-ui-state-v1")).upgradePlans.find(
    (plan) => plan.guildBuffHrid === "/guild_buffs/tempo_combat"
  );
  checks.collapsedEditsPersisted =
    editedPlan.collapsed === true && editedPlan.startLevel === 1 && editedPlan.targetLevel === 2;
  await change("plan-start", 0);
  await change("plan-target", 2);
  checks.collapseKeepsTotals = panel.querySelector('[data-role="upgrade-results"]').textContent === totalsBefore;
  const storedPlans = JSON.parse(localStorage.getItem("mwi-guild-credit-ui-state-v1")).upgradePlans;
  checks.collapsePersisted =
    storedPlans.find((plan) => plan.guildBuffHrid === "/guild_buffs/tempo_combat").collapsed === true;
  const otherPlan = [...list.querySelectorAll("[data-plan-id]")].find((node) => node !== row());
  otherPlan.querySelector('[data-role="shrine-target-next"]').click();
  checks.collapseAfterRefresh = planBody().hidden;
  collapse().click();
  checks.planExpanded = !planBody().hidden && Boolean(planBody().getClientRects().length);
  checks.innerDetailsPreserved = row().querySelector("details[data-shrine-steps]").open;
  // A captured lower guild cap affects the warning, never erases the future plan.
  const bridge = window.__mwiGuildCreditBridge;
  const previousShrines = bridge.guildShrineLevels;
  bridge.guildShrineLevels = { "/guild_shrines/tempo": { level: 1 }, "/guild_shrines/spirit": { level: 2 } };
  bridge.onCharacterItemsUpdated?.();
  await new Promise((resolve) => {
    setTimeout(resolve, 300);
  });
  await change("plan-target", 2);
  checks.aboveCapWarning = Boolean(row().querySelector("[data-shrine-cap-warning]"));
  checks.futureTargetPreserved = row().querySelector('[data-role="plan-target"]').value === "2";
  collapse().click();
  checks.collapsedCapWarning = planBody().hidden && row().querySelector("[data-shrine-cap-warning]").checkVisibility();
  collapse().click();
  bridge.guildShrineLevels = previousShrines;
  bridge.onCharacterItemsUpdated?.();
  await new Promise((resolve) => {
    setTimeout(resolve, 300);
  });
  const other = [...list.querySelectorAll("[data-plan-id]")].find((node) => node !== row());
  const otherHrid = other.dataset.guildBuffHrid;
  const planId = row().dataset.planId;
  other.querySelector('[data-role="remove-plan"]').click();
  collapse().click();
  trigger("plan-buff").click();
  const otherIndex = [...row().querySelector('[data-role="plan-buff"]').options].findIndex(
    (option) => option.value === otherHrid
  );
  popup().querySelector(`[data-option-index="${otherIndex}"]`).click();
  await delay();
  const changedRow = [...list.querySelectorAll("[data-plan-id]")].find((node) => node.dataset.planId === planId);
  checks.changedShrineExpands = !changedRow.querySelector(".mwi-shrine-plan-body").hidden;
  checks.pointerSelectsShrine =
    changedRow.dataset.guildBuffHrid === otherHrid &&
    changedRow.querySelector(".mwi-shrine-effect-comparison") !== null;
  changedRow.querySelector('[data-picker-role="plan-buff"]').click();
  const oldIndex = [...changedRow.querySelector('[data-role="plan-buff"]').options].findIndex(
    (option) => option.value === "/guild_buffs/tempo_combat"
  );
  popup().querySelector(`[data-option-index="${oldIndex}"]`).click();
  panel.querySelector('[data-role="add-upgrade-plan"]').click();
  checks.shrineChangeRestored = Boolean(row()) && list.querySelectorAll("[data-plan-id]").length === 4;
  await auditCreditNavigation(panel, checks);
  return { checks, layout: window.__mwiCollectLayoutAudit() };
}
if (searchParams.has("shrineUpgradeAudit")) {
  window.__mwiShrineUpgradeAuditReady = runShrineUpgradeAudit().then((report) => {
    document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
    document.body.dataset.shrineUpgradeAuditReady = "true";
    return report;
  });
}

const prepareUpgradeEmptyAudit = async () => {
  document.getElementById("test-exchange-modal")?.remove();
  const creditTab = await waitFor(() => document.querySelector('[data-mwi-credit-tab="true"]'));
  creditTab.click();
  const panel = await waitFor(() => document.getElementById("mwi-credit-optimizer"));
  const upgradeTab = await waitFor(() => panel.querySelector('[data-role="view-upgrade"]'));
  upgradeTab.click();
  const list = await waitFor(() => panel.querySelector('[data-role="upgrade-plan-list"]'));
  const storedUiState = () => JSON.parse(localStorage.getItem("mwi-guild-credit-ui-state-v1") || "{}");

  if (sessionStorage.getItem(upgradeEmptyAuditStageKey) !== "reloaded") {
    await waitFor(() => list.querySelectorAll(".mwi-upgrade-plan").length === 1);
    const initialPlanCount = list.querySelectorAll(".mwi-upgrade-plan").length;
    panel.querySelector('[data-role="clear-upgrade-plans"]').click();
    await waitFor(() => list.querySelectorAll(".mwi-upgrade-plan").length === 0);
    const storedAfterClear = storedUiState();
    sessionStorage.setItem(
      upgradeEmptyAuditEvidenceKey,
      JSON.stringify({
        initialPlanCount,
        clearedPlanCount: list.querySelectorAll(".mwi-upgrade-plan").length,
        storedEmptyAfterClear:
          Array.isArray(storedAfterClear.upgradePlans) && storedAfterClear.upgradePlans.length === 0
      })
    );
    sessionStorage.setItem(upgradeEmptyAuditStageKey, "reloaded");
    location.reload();
    return new Promise(() => {});
  }

  const evidence = JSON.parse(sessionStorage.getItem(upgradeEmptyAuditEvidenceKey) || "{}");
  const emptyCopy = await waitFor(() => {
    if (list.querySelectorAll(".mwi-upgrade-plan").length) return null;
    const status = panel.querySelector('[data-role="upgrade-status"]')?.textContent || "";
    const message = panel.querySelector(".mwi-empty")?.textContent || "";
    return status ? { status, message } : null;
  });
  const planCountAfterReload = list.querySelectorAll(".mwi-upgrade-plan").length;
  const storedAfterReload = storedUiState();
  const addButton = panel.querySelector('[data-role="add-upgrade-plan"]');
  addButton.click();
  await waitFor(() => list.querySelectorAll(".mwi-upgrade-plan").length === 1);
  const explicitAddedPlanCount = list.querySelectorAll(".mwi-upgrade-plan").length;
  const newPlan = list.querySelector(".mwi-upgrade-plan");
  const explicitAddedPlanCollapsed =
    newPlan.querySelector(".mwi-shrine-plan-body").hidden &&
    newPlan.querySelector('[data-picker-role="plan-target"]').checkVisibility();
  const tokenValueCopyRetained = panel
    .querySelector('[data-role="upgrade-token-values"] .mwi-token-value-section')
    .checkVisibility();
  panel.querySelector('[data-role="clear-upgrade-plans"]').click();
  await waitFor(() => list.querySelectorAll(".mwi-upgrade-plan").length === 0);
  const finalStoredState = storedUiState();
  const root = document.getElementById("mwi-credit-optimizer");
  const report = {
    evidence,
    emptyCopy,
    planCountAfterReload,
    explicitAddedPlanCount,
    checks: {
      seededPlanWasVisible: evidence.initialPlanCount === 1,
      clearReachedEmptyState: evidence.clearedPlanCount === 0,
      clearPersistedEmptyState: evidence.storedEmptyAfterClear === true,
      refreshKeepsPlanListEmpty:
        planCountAfterReload === 0 &&
        Array.isArray(storedAfterReload.upgradePlans) &&
        storedAfterReload.upgradePlans.length === 0,
      emptyStateKeepsStatusAndAddControl:
        emptyCopy.status === (english ? "There are no shrine upgrade plans yet." : "当前没有神龛升级计划。") &&
        emptyCopy.message === "" &&
        addButton.textContent.includes(english ? "Add shrine" : "添加神龛"),
      explicitAddStillWorks: explicitAddedPlanCount === 1,
      explicitAddDefaultsCollapsed: explicitAddedPlanCollapsed,
      tokenValueCopyRetained,
      finalClearRemainsPersisted:
        Array.isArray(finalStoredState.upgradePlans) && finalStoredState.upgradePlans.length === 0,
      panelHasNoHorizontalOverflow: root.scrollWidth <= root.clientWidth + 1
    }
  };
  sessionStorage.removeItem(upgradeEmptyAuditStageKey);
  sessionStorage.removeItem(upgradeEmptyAuditEvidenceKey);
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.upgradeEmptyAuditFailed = "false";
  document.body.dataset.upgradeEmptyAuditReady = "true";
  return report;
};

window.__mwiUpgradeEmptyAuditReady = upgradeEmptyAudit
  ? prepareUpgradeEmptyAudit().catch((error) => {
      const report = {
        failed: true,
        error: {
          name: String(error?.name || "Error"),
          message: String(error?.message || error || "Unknown upgrade empty-state audit error"),
          stack: String(error?.stack || "")
        },
        checks: { auditCompleted: false }
      };
      document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
      document.body.dataset.upgradeEmptyAuditFailed = "true";
      document.body.dataset.upgradeEmptyAuditReady = "true";
      return report;
    })
  : Promise.resolve(null);
