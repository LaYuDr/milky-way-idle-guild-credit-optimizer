/* exported runConstructionInteractionAudit, prepareConstructionAudit, prepareConstructionSnapshotAudit */
/* global constructionAudit, constructionSnapshotAudit, english, sidebarWidth, waitFor, elementRect, elementIsVisible, normalizedText, savedConstructionPlans, activeConstructionControl, constructionGroupOrder, constructionStateSnapshot, dispatchAuditPointer, settleConstructionAudit */
window.__mwiCollectConstructionAudit = () => {
  const root = document.getElementById("mwi-credit-optimizer");
  if (!root) throw new Error("Plugin panel is unavailable");
  const layout = root.querySelector(".mwi-construction-layout");
  const buildingGrid = root.querySelector(".mwi-building-grid");
  const buildingTiles = Array.from(root.querySelectorAll(".mwi-building-tile"));
  const visibleBuildingTiles = buildingTiles.filter(elementIsVisible);
  const queueGroups = Array.from(root.querySelectorAll(".mwi-construction-group"));
  const queueSteps = Array.from(root.querySelectorAll(".mwi-construction-step"));
  const auditElements = Array.from(
    root.querySelectorAll("[data-role='construction-view'],[data-role='construction-view'] *")
  );
  const visibleAuditElements = auditElements.filter(elementIsVisible);
  const clippedElementRect = (element) => {
    const rect = element.getBoundingClientRect();
    const clipped = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
    for (let ancestor = element.parentElement; ancestor && root.contains(ancestor); ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor);
      const ancestorRect = ancestor.getBoundingClientRect();
      if (["auto", "scroll", "hidden", "clip"].includes(style.overflowX)) {
        clipped.left = Math.max(clipped.left, ancestorRect.left);
        clipped.right = Math.min(clipped.right, ancestorRect.right);
      }
      if (["auto", "scroll", "hidden", "clip"].includes(style.overflowY)) {
        clipped.top = Math.max(clipped.top, ancestorRect.top);
        clipped.bottom = Math.min(clipped.bottom, ancestorRect.bottom);
      }
    }
    return clipped.right > clipped.left && clipped.bottom > clipped.top ? clipped : null;
  };
  const horizontalOverflow = visibleAuditElements
    .filter((element) => {
      const style = getComputedStyle(element);
      const intentionallyEllipsized = style.textOverflow === "ellipsis" && ["hidden", "clip"].includes(style.overflowX);
      const intentionallyScrollable = ["auto", "scroll"].includes(style.overflowX);
      const visuallyHidden = style.clipPath !== "none" && element.clientWidth <= 1 && element.clientHeight <= 1;
      return (
        !intentionallyEllipsized &&
        !intentionallyScrollable &&
        !visuallyHidden &&
        element.scrollWidth > element.clientWidth + 2
      );
    })
    .map((element) => ({
      className: String(element.className || ""),
      role: element.getAttribute("data-role") || "",
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth
    }));
  const interactiveElements = visibleAuditElements
    .filter((element) => ["BUTTON", "INPUT", "SELECT", "SUMMARY"].includes(element.tagName))
    .map((element) => ({ element, rect: clippedElementRect(element) }))
    .filter(({ rect }) => rect);
  const controlOverlaps = [];
  for (let leftIndex = 0; leftIndex < interactiveElements.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < interactiveElements.length; rightIndex += 1) {
      const { element: left, rect: leftRect } = interactiveElements[leftIndex];
      const { element: right, rect: rightRect } = interactiveElements[rightIndex];
      if (left.contains(right) || right.contains(left)) continue;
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
  const levelStatus = root.querySelector(".mwi-building-level-status");
  const pickerToggle = root.querySelector('[data-role="toggle-building-picker"]');
  return {
    requestedSidebarWidth: sidebarWidth,
    panel: {
      clientWidth: root.clientWidth,
      scrollWidth: root.scrollWidth,
      horizontalOverflow: root.scrollWidth - root.clientWidth
    },
    layout: {
      columns: layout ? getComputedStyle(layout).gridTemplateColumns : "",
      width: elementRect(layout)?.width || 0,
      pickerOpen: pickerToggle?.getAttribute("aria-expanded") === "true"
    },
    cards: {
      count: buildingTiles.length,
      widths: visibleBuildingTiles.map((tile) => elementRect(tile).width),
      heights: visibleBuildingTiles.map((tile) => elementRect(tile).height),
      minimumWidth: visibleBuildingTiles.length
        ? Math.min(...visibleBuildingTiles.map((tile) => elementRect(tile).width))
        : 0,
      maximumWidth: visibleBuildingTiles.length
        ? Math.max(...visibleBuildingTiles.map((tile) => elementRect(tile).width))
        : 0,
      readableNames: visibleBuildingTiles.every((tile) => {
        const name = tile.querySelector(".mwi-building-tile-name");
        return (
          name &&
          elementIsVisible(name) &&
          getComputedStyle(name).clipPath === "none" &&
          parseFloat(getComputedStyle(name).fontSize) >= 14 &&
          name.clientWidth > 20 &&
          name.scrollWidth <= name.clientWidth + 2 &&
          name.scrollHeight <= name.clientHeight + 2
        );
      }),
      visibleLevels: visibleBuildingTiles.every((tile) =>
        elementIsVisible(tile.querySelector(".mwi-building-tile-level"))
      ),
      readableNextLevelCosts: visibleBuildingTiles.every((tile) => {
        const cost = tile.querySelector(".mwi-building-tile-cost");
        return (
          cost &&
          elementIsVisible(cost) &&
          parseFloat(getComputedStyle(cost).fontSize) >= 12 &&
          cost.scrollWidth <= cost.clientWidth + 2 &&
          cost.scrollHeight <= cost.clientHeight + 2
        );
      }),
      defaultZeroLabels: visibleBuildingTiles
        .filter((tile) => tile.dataset.levelKnown === "false" && tile.dataset.planned === "false")
        .every((tile) =>
          /当前 0 级|Current level 0/.test(tile.querySelector(".mwi-building-tile-level")?.textContent || "")
        )
    },
    catalog: {
      tileCount: buildingTiles.length,
      visibleTileCount: visibleBuildingTiles.length,
      plannedTileCount: buildingTiles.filter((tile) => tile.dataset.planned === "true").length,
      columns: buildingGrid
        ? getComputedStyle(buildingGrid).gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length
        : 0,
      knownLevelCount: buildingTiles.filter((tile) => tile.dataset.levelKnown === "true").length,
      unknownLevelCount: buildingTiles.filter((tile) => tile.dataset.levelKnown === "false").length,
      reportedKnownCount: Number(levelStatus?.dataset.knownCount || 0),
      reportedTotalCount: Number(levelStatus?.dataset.totalCount || 0),
      gameIconCount: root.querySelectorAll(
        '.mwi-building-grid .mwi-building-icon[data-icon-source="game"] svg use[href*="misc_sprite"]'
      ).length,
      filterAudit: window.__mwiConstructionFilterAudit || null
    },
    queue: {
      groupCount: queueGroups.length,
      groupOrder: queueGroups.map((group) => group.dataset.buildingHrid),
      stepCount: queueSteps.length,
      visibleStepCount: queueSteps.filter(elementIsVisible).length,
      expandedGroupCount: queueGroups.filter((group) => group.dataset.expanded === "true").length,
      cutoffCount: root.querySelectorAll(".mwi-budget-cutoff").length,
      cutoffText: normalizedText(root.querySelector(".mwi-budget-cutoff")),
      overBudgetCount: queueSteps.filter((step) => step.dataset.overBudget === "true").length
    },
    budget: {
      value: root.querySelector('[data-role="guild-point-budget"]')?.value || "",
      plannedSpend: normalizedText(root.querySelector('[data-role="construction-planned-spend"]')),
      affordable: normalizedText(root.querySelector('[data-role="construction-affordable"]')),
      summary: normalizedText(root.querySelector('[data-role="construction-budget-summary"]')),
      overBudget: root.querySelector(".mwi-construction-budget")?.dataset.overBudget || "false"
    },
    guildPoints: {
      current: normalizedText(root.querySelector('[data-role="current-available-guild-points"]')),
      latestWeek: normalizedText(root.querySelector('[data-role="latest-weekly-guild-points"]')),
      growth: normalizedText(root.querySelector('[data-role="weekly-guild-point-growth"]')),
      forecast: normalizedText(root.querySelector('[data-role="next-week-guild-point-forecast"]')),
      eta: normalizedText(root.querySelector('[data-role="construction-eta"]')),
      forecastStartWeek: root.querySelector('[data-role="guild-point-forecast-start-week"]')?.value || "",
      planningWeeks: root.querySelector('[data-role="guild-point-planning-weeks"]')?.value || "",
      planningSummary: normalizedText(root.querySelector(".mwi-guild-point-controls output")),
      exportDisabled: Boolean(root.querySelector('[data-role="export-guild-point-history"]')?.disabled),
      resetAbsent: !root.querySelector('[data-role="reset-guild-point-history"]')
    },
    readability: {
      primaryText: Array.from(
        root.querySelectorAll(
          ".mwi-construction-identity strong,.mwi-construction-target,.mwi-guild-point-controls>label,.mwi-construction-budget-input label"
        )
      ).every((element) => parseFloat(getComputedStyle(element).fontSize) >= 14),
      secondaryText: Array.from(
        root.querySelectorAll(
          ".mwi-construction-cost small,.mwi-construction-cost em,.mwi-construction-identity small,.mwi-guild-point-history td small"
        )
      ).every((element) => parseFloat(getComputedStyle(element).fontSize) >= 12),
      historyTable: parseFloat(getComputedStyle(root.querySelector(".mwi-guild-point-history table")).fontSize) >= 14,
      budgetBeforeQueue: Boolean(
        root.querySelector(".mwi-guild-point-planning").compareDocumentPosition(layout) &
        Node.DOCUMENT_POSITION_FOLLOWING
      ),
      queueBeforeStatistics: Boolean(
        layout.compareDocumentPosition(root.querySelector(".mwi-guild-point-forecast")) &
        Node.DOCUMENT_POSITION_FOLLOWING
      )
    },
    focus: activeConstructionControl(root),
    horizontalOverflow,
    controlOverlaps,
    interactions: window.__mwiConstructionInteractionAudit || null
  };
};

const runConstructionInteractionAudit = async (panel) => {
  const audit = {};
  const trialBridge = window.__mwiGuildCreditBridge;
  const trialWeek = trialBridge.guildWeekStartAt;
  const trialProjects = [
    "/guild_skilling/milking",
    "/guild_skilling/foraging",
    "/guild_combat/badger",
    "/guild_combat/hedgehog"
  ];
  trialBridge.trialHistoryContext = window.MwiGuildTrialHistory.updateContext(
    {},
    {
      type: "guild_updated",
      guild: { id: "fixture-guild", currentWeekStartAt: trialWeek, currentTrialsData: null },
      guildWeeklyTrialSet: { skillHrids: trialProjects.slice(0, 2), combatHrids: trialProjects.slice(2) }
    }
  );
  const trialRecord = (trialHrid, points) => ({
    schemaVersion: 1,
    guildId: "fixture-guild",
    key: JSON.stringify(["fixture-guild", trialWeek - 604800000, trialHrid]),
    weekStartAt: trialWeek - 604800000,
    capturedAt: Date.now(),
    trialHrid,
    kind: "skilling",
    points,
    party: { done: true },
    members: {},
    rows: [{ trialHrid, characterId: 1, workDone: 100 }]
  });
  trialBridge.pendingTrialSnapshots.push(trialRecord(trialProjects[0], 100), trialRecord(trialProjects[1], 200));
  trialBridge.onTrialStatsUpdated();
  await waitFor(
    () =>
      Number(panel.querySelector('[data-role="trial-history-point-estimate"]')?.textContent.replace(/,/g, "")) === 600
  );
  audit.trialEstimateUsesMean = true;

  const compactNumber = (value) => String(value || "").replace(/[\s,，]/g, "");
  const expectedOrder = ["/guild_buildings/guild_hall", "/guild_buildings/skilling_encampment", "/guild_buildings/gym"];
  const targetPlans = expectedOrder.map((buildingHrid) => [buildingHrid, 5]);
  const tileFor = (buildingHrid) =>
    panel.querySelector(`[data-role="building-tile"][data-building-hrid="${buildingHrid}"]`);
  const moveButtonFor = (buildingHrid, direction) =>
    panel.querySelector(
      `[data-role="move-building-plan"][data-building-hrid="${buildingHrid}"][data-direction="${direction}"]`
    );
  const targetFor = (buildingHrid) =>
    panel.querySelector(`[data-role="building-target"][data-building-hrid="${buildingHrid}"]`);
  const stepWeekControl = async (role, direction, expectedValue) => {
    const button = panel.querySelector(
      `.mwi-guild-point-week-stepper [data-role="number-step"][data-input-role="${role}"][data-direction="${direction}"]`
    );
    const rect = button.getBoundingClientRect();
    const pointer = {
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2
    };
    dispatchAuditPointer(button, "pointerdown", pointer);
    dispatchAuditPointer(button, "pointerup", pointer);
    await waitFor(() => panel.querySelector(`[data-role="${role}"]`)?.value === String(expectedValue));
  };
  const waitForOrder = (order) =>
    waitFor(() => constructionGroupOrder(panel).join("|") === order.join("|") && constructionGroupOrder(panel));

  audit.initial = constructionStateSnapshot(panel);
  audit.forecastAlwaysVisible =
    elementIsVisible(panel.querySelector('[data-role="guild-point-forecast-start-week"]')) &&
    !panel.querySelector('[data-role="guild-point-forecast-start-week"]').closest("details") &&
    !panel.querySelector(".mwi-guild-point-planning-options summary");
  audit.planningAlwaysVisible = !panel.querySelector('[data-role="guild-point-planning-weeks"]').closest("details");
  const historyToggle = panel.querySelector(".mwi-guild-point-history>summary");
  audit.historyToggleInitiallyClosed = !panel.querySelector(".mwi-guild-point-history").open;
  audit.historyToggleSize = elementRect(historyToggle);
  audit.forecastSettingsOutsideHistory =
    !panel.querySelector(".mwi-guild-point-history .mwi-guild-point-planning-options") &&
    Boolean(panel.querySelector(".mwi-guild-point-forecast > .mwi-guild-point-planning-options"));
  historyToggle.click();
  await settleConstructionAudit();
  // Forecast inputs remain visible through a rerender and history collapse.
  panel
    .querySelector('[data-role="guild-point-forecast-start-week"]')
    .dispatchEvent(new Event("change", { bubbles: true }));
  await settleConstructionAudit();
  audit.forecastVisibleAfterRefresh = elementIsVisible(
    panel.querySelector('[data-role="guild-point-forecast-start-week"]')
  );

  const initialStartWeek = Number(panel.querySelector('[data-role="guild-point-forecast-start-week"]').value);
  await stepWeekControl("guild-point-forecast-start-week", -1, Math.max(1, initialStartWeek - 1));
  await stepWeekControl("guild-point-forecast-start-week", -1, Math.max(1, initialStartWeek - 2));
  const startInput = panel.querySelector('[data-role="guild-point-forecast-start-week"]');
  const savedStartWeek = startInput.value;
  const plannerKey = `mwi-guild-building-planner-v1:${location.hostname}:default`;
  const savedAnchor = JSON.parse(localStorage.getItem(plannerKey)).guildPointForecastStartAt;
  startInput.value = "0";
  startInput.dispatchEvent(new Event("change", { bubbles: true }));
  audit.invalidStartPreservesAnchor =
    startInput.value === "0" &&
    startInput.getAttribute("aria-invalid") === "true" &&
    elementIsVisible(panel.querySelector("#mwi-guild-point-start-error")) &&
    JSON.parse(localStorage.getItem(plannerKey)).guildPointForecastStartAt === savedAnchor;
  startInput.value = savedStartWeek;
  startInput.dispatchEvent(new Event("change", { bubbles: true }));
  await settleConstructionAudit();
  audit.startSaved =
    JSON.parse(localStorage.getItem(plannerKey)).guildPointForecastStartAt ===
    Date.parse("2026-07-10T00:00:00Z") + (Number(savedStartWeek) - 1) * 604800000;
  audit.startRestored =
    window.MwiGuildCreditStorage.createPluginStorage({
      storage: localStorage,
      location,
      config: window.MwiGuildCreditConfig,
      buildingDataApi: window.MwiGuildBuildingData,
      marketDataApi: window.MwiGuildCreditMarketData
    }).loadSavedGuildBuildingPlannerState().guildPointSettings.guildPointForecastStartAt === savedAnchor;
  await stepWeekControl("guild-point-planning-weeks", 1, 1);
  await stepWeekControl("guild-point-planning-weeks", 1, 2);
  audit.forecastSettings = {
    ...constructionStateSnapshot(panel),
    planningSummary: normalizedText(panel.querySelector(".mwi-guild-point-controls output")),
    forecastStartWeek: panel.querySelector('[data-role="guild-point-forecast-start-week"]')?.value || "",
    planningState: panel.querySelector('[data-role="guild-point-planning-summary"]')?.dataset.state,
    planningWeeks: panel.querySelector('[data-role="guild-point-planning-weeks"]')?.value || ""
  };
  await stepWeekControl("guild-point-planning-weeks", -1, 1);
  await stepWeekControl("guild-point-planning-weeks", -1, 0);
  const forecastWeeks = panel.querySelector('[data-role="guild-point-forecast-start-week"]');
  const planningWeeks = panel.querySelector('[data-role="guild-point-planning-weeks"]');
  const weekStepperAudit = (input) => {
    const stepper = input.closest(".mwi-guild-point-week-stepper");
    const increase = stepper.querySelector('[data-role="number-step"][data-direction="1"]');
    const decrease = stepper.querySelector('[data-role="number-step"][data-direction="-1"]');
    return {
      tagName: input.tagName,
      type: input.type,
      min: input.min,
      max: input.max,
      step: input.step,
      label: input.getAttribute("aria-label") || "",
      increaseLabel: increase.getAttribute("aria-label") || "",
      decreaseLabel: decrease.getAttribute("aria-label") || "",
      buttonSizes: [increase, decrease].map((button) => elementRect(button))
    };
  };
  audit.weekSteppers = {
    forecast: weekStepperAudit(forecastWeeks),
    planning: weekStepperAudit(planningWeeks)
  };
  panel.querySelector(".mwi-guild-point-history>summary").click();
  await settleConstructionAudit();
  audit.forecastVisibleWithHistoryClosed =
    !panel.querySelector(".mwi-guild-point-history").open &&
    elementIsVisible(panel.querySelector('[data-role="guild-point-forecast-start-week"]'));
  panel.querySelector(".mwi-guild-point-history>summary").click();
  await settleConstructionAudit();

  let budgetInput = panel.querySelector('[data-role="guild-point-budget"]');
  const planningSummaryText = () => normalizedText(panel.querySelector('[data-role="guild-point-planning-summary"]'));
  budgetInput.value = "8000";
  budgetInput.dispatchEvent(new Event("input", { bubbles: true }));
  const settingsBeforeBudgetCommit = panel.querySelector('[data-role="guild-point-forecast-start-week"]');
  const pickerBeforeBudgetCommit = panel.querySelector('[data-role="toggle-building-picker"]');
  budgetInput.dispatchEvent(new Event("change", { bubbles: true }));
  audit.budgetCommitPreservesControls = settingsBeforeBudgetCommit.isConnected && pickerBeforeBudgetCommit.isConnected;
  await waitFor(() => compactNumber(planningSummaryText()).includes("8000"));
  audit.liveBudget = {
    customSummary: planningSummaryText(),
    actualBalance: normalizedText(panel.querySelector('[data-role="current-available-guild-points"]'))
  };
  budgetInput.value = "";
  budgetInput.dispatchEvent(new Event("input", { bubbles: true }));
  await waitFor(() => compactNumber(planningSummaryText()).includes("244"));
  audit.liveBudget.restoredSummary = planningSummaryText();
  budgetInput.value = "5000";
  budgetInput.dispatchEvent(new Event("change", { bubbles: true }));
  await waitFor(() => panel.querySelector('[data-role="guild-point-budget"]')?.value === "5000");

  for (let index = 0; index < targetPlans.length; index += 1) {
    const [buildingHrid, targetLevel] = targetPlans[index];
    const tile = await waitFor(() => tileFor(buildingHrid));
    tile.click();
    const select = await waitFor(() => targetFor(buildingHrid));
    if (index === 0) audit.knownAdd = constructionStateSnapshot(panel);
    select.value = String(targetLevel);
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await waitFor(() => targetFor(buildingHrid)?.value === String(targetLevel));
  }
  await waitFor(() => panel.querySelectorAll(".mwi-construction-step").length === 9);
  audit.sample = constructionStateSnapshot(panel);

  const unknownBuildingHrid = "/guild_buildings/builders_hall";
  (await waitFor(() => tileFor(unknownBuildingHrid))).click();
  await waitFor(() => constructionGroupOrder(panel).includes(unknownBuildingHrid));
  audit.defaultZeroAdded = constructionStateSnapshot(panel);
  panel.querySelector(`[data-role="remove-building-plan"][data-building-hrid="${unknownBuildingHrid}"]`).click();
  await waitForOrder(expectedOrder);

  const catalogOrder = () =>
    [...panel.querySelectorAll(".mwi-building-tile:not([hidden])")].map((tile) =>
      tile.dataset.buildingHrid.split("/").pop()
    );
  const originalCatalogOrder = catalogOrder();
  panel.querySelector('[data-role="building-category"][data-category="combat"]').click();
  audit.catalogCombatOrder =
    catalogOrder().join(",") === "combat_encampment,dining_room,library,dojo,armory,gym,archery_range,mystical_study";
  panel.querySelector('[data-role="building-category"][data-category="life"]').click();
  audit.catalogLifeOrder =
    catalogOrder().join(",") ===
    "skilling_encampment,dairy_barn,garden,log_shed,forge,workshop,sewing_parlor,kitchen,brewery,laboratory,observatory";
  panel.querySelector('[data-role="building-category"][data-category="all"]').click();
  let searchInput = panel.querySelector('[data-role="building-search"]');
  searchInput.focus();
  searchInput.value = "gym";
  searchInput.dispatchEvent(new Event("input", { bubbles: true }));
  await waitFor(() => Array.from(panel.querySelectorAll(".mwi-building-tile")).filter(elementIsVisible).length === 1);
  window.__mwiConstructionFilterAudit = {
    visibleCount: Array.from(panel.querySelectorAll(".mwi-building-tile")).filter(elementIsVisible).length,
    matchedBuilding: panel.querySelector(".mwi-building-tile:not([hidden])")?.getAttribute("aria-label") || "",
    searchRetainedFocus: document.activeElement === searchInput
  };
  audit.filtered = constructionStateSnapshot(panel);
  searchInput.value = "";
  searchInput.dispatchEvent(new Event("input", { bubbles: true }));
  await waitFor(() => Array.from(panel.querySelectorAll(".mwi-building-tile")).filter(elementIsVisible).length === 28);

  let detailsToggle = panel.querySelector(
    '[data-role="toggle-building-steps"][data-building-hrid="/guild_buildings/guild_hall"]'
  );
  detailsToggle.click();
  await waitFor(() => detailsToggle.getAttribute("aria-expanded") === "true");
  audit.detailsExpanded = constructionStateSnapshot(panel);
  detailsToggle.click();
  await waitFor(() => detailsToggle.getAttribute("aria-expanded") === "false");
  audit.detailsCollapsed = constructionStateSnapshot(panel);

  let guildPointDetails = panel.querySelector(".mwi-guild-point-history");
  guildPointDetails.open = true;
  guildPointDetails.dispatchEvent(new Event("toggle"));
  const manualInputs = Array.from(guildPointDetails.querySelectorAll('[data-role="manual-guild-point-earned"]'));
  const expectedEstimatedCount = manualInputs.length;
  const manualEarned = manualInputs[0];
  const selectedManualWeek = Number(manualEarned.dataset.weekStartAt);
  manualEarned.value = "10000";
  guildPointDetails.querySelector('[data-role="save-manual-guild-point-history"]').click();
  await waitFor(() =>
    panel.querySelector(
      `.mwi-guild-point-history tr[data-source="manual"] [data-role="manual-guild-point-earned"][data-week-start-at="${selectedManualWeek}"]`
    )
  );
  audit.manualGuildPointHistory = {
    rowCount: panel.querySelectorAll(".mwi-guild-point-history tbody tr").length,
    editableCount: panel.querySelectorAll('[data-role="manual-guild-point-earned"]').length,
    manualCount: panel.querySelectorAll('.mwi-guild-point-history tr[data-source="manual"]').length,
    estimatedCount: panel.querySelectorAll('.mwi-guild-point-history tr[data-source="estimated"]').length,
    trackedCount: panel.querySelectorAll('.mwi-guild-point-history tr[data-source="tracked"]').length,
    earned: panel.querySelector(
      `.mwi-guild-point-history [data-role="manual-guild-point-earned"][data-week-start-at="${selectedManualWeek}"]`
    )?.value,
    nextWeekAtTop:
      panel.querySelector('.mwi-guild-point-history tr[data-next-week="true"]') ===
      panel.querySelector(".mwi-guild-point-history tbody")?.firstElementChild,
    currentWeekAfterForecast:
      panel.querySelector('.mwi-guild-point-history tr[data-next-week="true"]')?.nextElementSibling ===
      panel.querySelector('.mwi-guild-point-history tr[data-current-week="true"]'),
    historicalEstimatesMatchRegression: Array.from(
      panel.querySelectorAll('.mwi-guild-point-history tr[data-source="estimated"] input')
    ).every((input) => {
      const weeksBeforeManual = (selectedManualWeek - Number(input.dataset.weekStartAt)) / 604800000;
      return compactNumber(input.placeholder) === String(10000 + 352 * weeksBeforeManual) && input.value === "";
    }),
    nextWeekPoints: normalizedText(panel.querySelector('[data-role="next-week-guild-points"]')),
    nextWeekReadonly:
      panel.querySelectorAll('.mwi-guild-point-history tr[data-next-week="true"] :is(input,button)').length === 0,
    currentWeekPoints: normalizedText(panel.querySelector('[data-role="current-week-guild-points"]')),
    currentWeekSource:
      panel.querySelector('.mwi-guild-point-history tr[data-current-week="true"]')?.dataset.source || ""
  };
  const savedManualInput = panel.querySelector(
    `[data-role="manual-guild-point-earned"][data-week-start-at="${selectedManualWeek}"]`
  );
  savedManualInput.value = "";
  panel.querySelector('[data-role="save-manual-guild-point-history"]').click();
  await waitFor(
    () =>
      !panel.querySelector('.mwi-guild-point-history tr[data-source="manual"]') &&
      panel.querySelectorAll('.mwi-guild-point-history tr[data-source="estimated"]').length === 0
  );
  audit.manualGuildPointHistory.afterRemove = {
    manualCount: panel.querySelectorAll('.mwi-guild-point-history tr[data-source="manual"]').length,
    estimatedCount: panel.querySelectorAll('.mwi-guild-point-history tr[data-source="estimated"]').length,
    detailsOpen: panel.querySelector(".mwi-guild-point-history")?.open === true
  };
  const gymHrid = "/guild_buildings/gym";
  moveButtonFor(gymHrid, -1).click();
  await waitFor(() => constructionGroupOrder(panel).indexOf(gymHrid) === 1);
  moveButtonFor(gymHrid, -1).click();
  await waitFor(() => constructionGroupOrder(panel)[0] === gymHrid);
  audit.buttonReorder = constructionStateSnapshot(panel);
  moveButtonFor(gymHrid, 1).click();
  await waitFor(() => constructionGroupOrder(panel).indexOf(gymHrid) === 1);
  moveButtonFor(gymHrid, 1).click();
  await waitForOrder(expectedOrder);

  let dragHandle = panel.querySelector(`[data-role="construction-drag-handle"][data-building-hrid="${gymHrid}"]`);
  let dragGroup = dragHandle.closest(".mwi-construction-group");
  let firstGroup = panel.querySelector(".mwi-construction-group");
  let handleRect = dragHandle.getBoundingClientRect();
  let firstRect = firstGroup.getBoundingClientRect();
  dispatchAuditPointer(dragHandle, "pointerdown", {
    clientX: handleRect.left + handleRect.width / 2,
    clientY: handleRect.top + handleRect.height / 2
  });
  dispatchAuditPointer(dragHandle, "pointermove", {
    clientX: handleRect.left + handleRect.width / 2,
    clientY: firstRect.top + 1
  });
  audit.pointerDuringDrag = {
    draggingCount: panel.querySelectorAll(".mwi-sort-dragging").length,
    markerCount: panel.querySelectorAll(".mwi-sort-drop-before,.mwi-sort-drop-after").length,
    draggedBuildingHrid: dragGroup.dataset.buildingHrid
  };
  dispatchAuditPointer(dragHandle, "pointerup", {
    clientX: handleRect.left + handleRect.width / 2,
    clientY: firstRect.top + 1
  });
  await waitFor(() => constructionGroupOrder(panel)[0] === gymHrid);
  panel
    .querySelector(`[data-role="construction-drag-handle"][data-building-hrid="${gymHrid}"]`)
    .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  audit.pointerReorder = constructionStateSnapshot(panel);
  moveButtonFor(gymHrid, 1).click();
  await waitFor(() => constructionGroupOrder(panel).indexOf(gymHrid) === 1);
  moveButtonFor(gymHrid, 1).click();
  await waitForOrder(expectedOrder);

  dragHandle = panel.querySelector(`[data-role="construction-drag-handle"][data-building-hrid="${gymHrid}"]`);
  firstGroup = panel.querySelector(".mwi-construction-group");
  handleRect = dragHandle.getBoundingClientRect();
  firstRect = firstGroup.getBoundingClientRect();
  dispatchAuditPointer(dragHandle, "pointerdown", {
    clientX: handleRect.left + handleRect.width / 2,
    clientY: handleRect.top + handleRect.height / 2
  });
  dispatchAuditPointer(dragHandle, "pointermove", {
    clientX: handleRect.left + handleRect.width / 2,
    clientY: firstRect.top + 1
  });
  dragHandle.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  await settleConstructionAudit();
  audit.dragCancelled = {
    ...constructionStateSnapshot(panel),
    draggingCount: panel.querySelectorAll(".mwi-sort-dragging").length,
    markerCount: panel.querySelectorAll(".mwi-sort-drop-before,.mwi-sort-drop-after").length
  };

  const moreActions = panel.querySelector(".mwi-construction-more");
  moreActions.open = true;
  panel.querySelector('[data-role="clear-building-plans"]').click();
  await waitFor(
    () =>
      panel.querySelectorAll(".mwi-construction-group").length === 0 &&
      elementIsVisible(panel.querySelector('[data-role="undo-clear-building-plans"]'))
  );
  audit.cleared = constructionStateSnapshot(panel);
  panel.querySelector('[data-role="undo-clear-building-plans"]').click();
  await waitForOrder(expectedOrder);
  audit.restored = constructionStateSnapshot(panel);

  const pickerToggle = panel.querySelector('[data-role="toggle-building-picker"]');
  if (pickerToggle.getAttribute("aria-expanded") !== "true") pickerToggle.click();
  await waitFor(() => Array.from(panel.querySelectorAll(".mwi-building-tile")).filter(elementIsVisible).length === 28);
  await settleConstructionAudit();
  audit.final = constructionStateSnapshot(panel);

  const storedDefaultZeroPlan = audit.defaultZeroAdded.storedPlans.find(
    (plan) => plan.buildingHrid === unknownBuildingHrid
  );
  const historyTable = panel.querySelector(".mwi-guild-point-table-scroll");
  const historyTableStyle = getComputedStyle(historyTable);
  audit.checks = {
    weeklyHistoryHasNoLocalScroller:
      historyTableStyle.overflowX === "visible" &&
      historyTableStyle.overflowY === "visible" &&
      historyTableStyle.overscrollBehaviorX === "auto" &&
      historyTableStyle.overscrollBehaviorY === "auto" &&
      historyTable.scrollWidth <= historyTable.clientWidth &&
      historyTable.scrollHeight <= historyTable.clientHeight,
    catalogNativeOrder:
      catalogOrder().slice(0, 23).join(",") ===
      "guild_hall,builders_hall,treasury,archives,skilling_encampment,combat_encampment,dairy_barn,garden,log_shed,forge,workshop,sewing_parlor,kitchen,brewery,laboratory,observatory,dining_room,library,dojo,armory,gym,archery_range,mystical_study",
    catalogCategoryOrder: audit.catalogCombatOrder && audit.catalogLifeOrder,
    catalogOrderAfterSearchAndQueueChanges: catalogOrder().join(",") === originalCatalogOrder.join(","),
    forecastSettingsOutsideHistory:
      audit.forecastSettingsOutsideHistory &&
      audit.historyToggleInitiallyClosed &&
      audit.historyToggleSize.height >= 48 &&
      audit.historyToggleSize.width >= 200 &&
      panel.querySelectorAll('[data-role="guild-point-forecast-start-week"]').length === 1,
    forecastStartSavedAndRestored: audit.startSaved && audit.startRestored,
    invalidForecastStartPreservesAnchor: audit.invalidStartPreservesAnchor,
    oldForecastLookbackRemoved: !panel.querySelector('[data-role="guild-point-forecast-weeks"]'),
    forecastStartAlwaysVisible:
      audit.forecastAlwaysVisible &&
      audit.forecastVisibleAfterRefresh &&
      audit.planningAlwaysVisible &&
      audit.forecastVisibleWithHistoryClosed,
    initialEmptyPlan: audit.initial.groupCount === 0 && audit.initial.pickerOpen,
    partialLevelCoverage:
      audit.initial.tileCount === 28 && audit.initial.knownLevelCount === 3 && audit.initial.unknownLevelCount === 25,
    knownBuildingAddedInline:
      audit.knownAdd.groupCount === 1 &&
      audit.knownAdd.focus.role === "building-target" &&
      audit.knownAdd.focus.inViewport,
    unreadBuildingDefaultsToZero:
      audit.defaultZeroAdded.groupCount === 4 &&
      !audit.defaultZeroAdded.pendingStart &&
      audit.defaultZeroAdded.focus.role === "building-target" &&
      storedDefaultZeroPlan?.startLevel === 0 &&
      storedDefaultZeroPlan?.targetLevel === 1,
    detailsCollapsedByDefault:
      audit.sample.visibleStepCount === 0 &&
      audit.detailsExpanded.visibleStepCount === 2 &&
      audit.detailsCollapsed.visibleStepCount === 0,
    sampleBudgetIsOneOfNine:
      compactNumber(audit.sample.plannedSpend) === "13975" &&
      compactNumber(audit.sample.affordable) === "1/9" &&
      audit.sample.cutoffCount === 1 &&
      compactNumber(audit.sample.cutoffText).includes("750"),
    weeklyPointForecastUsesCompletedWeeks:
      compactNumber(panel.querySelector('[data-role="current-available-guild-points"]')?.textContent) === "244" &&
      compactNumber(panel.querySelector('[data-role="latest-weekly-guild-points"]')?.textContent) === "9648" &&
      normalizedText(panel.querySelector('[data-role="weekly-guild-point-growth"]')) === "-" &&
      // Only one actual week remains after clearing the manual sample.
      normalizedText(panel.querySelector('[data-role="next-week-guild-point-forecast"]')) === "-" &&
      normalizedText(panel.querySelector('[data-role="construction-eta"]')) === "-" &&
      panel.querySelector('[data-role="export-guild-point-history"]')?.disabled === true &&
      !panel.querySelector('[data-role="reset-guild-point-history"]'),
    trialEstimateUsesMean: audit.trialEstimateUsesMean,
    forecastSeparatesCurrentProgress:
      compactNumber(panel.querySelector('[data-role="current-week-total-forecast"]')?.textContent) === "9648" &&
      compactNumber(panel.querySelector('[data-role="current-week-remaining-forecast"]')?.textContent) === "0" &&
      audit.forecastSettings.planningState === "warning",
    budgetCommitPreservesControls: audit.budgetCommitPreservesControls,
    customBudgetUpdatesWithoutChangingGameBalance:
      compactNumber(audit.liveBudget.customSummary).includes("8000") &&
      compactNumber(audit.liveBudget.actualBalance) === "244" &&
      compactNumber(audit.liveBudget.restoredSummary).includes("244"),
    weeklyPointControlsUseNumberSteppers:
      audit.forecastSettings.forecastStartWeek === String(Math.max(1, initialStartWeek - 2)) &&
      audit.forecastSettings.planningWeeks === "2" &&
      audit.weekSteppers.forecast.tagName === "INPUT" &&
      audit.weekSteppers.forecast.type === "number" &&
      audit.weekSteppers.forecast.min === "1" &&
      Number(audit.weekSteppers.forecast.max) ===
        Math.floor((Date.now() - Date.parse("2026-07-10T00:00:00Z")) / 604800000) + 1 &&
      audit.weekSteppers.forecast.step === "1" &&
      audit.weekSteppers.planning.tagName === "INPUT" &&
      audit.weekSteppers.planning.type === "number" &&
      audit.weekSteppers.planning.min === "0" &&
      audit.weekSteppers.planning.max === "12" &&
      audit.weekSteppers.planning.step === "1" &&
      audit.weekSteppers.forecast.increaseLabel ===
        (english ? "Move the forecast start forward by 1 week" : "将预测起点推后 1 周") &&
      audit.weekSteppers.forecast.decreaseLabel ===
        (english ? "Move the forecast start back by 1 week" : "将预测起点提前 1 周") &&
      audit.weekSteppers.planning.increaseLabel ===
        (english ? "Increase the planning horizon by 1 week" : "增加 1 周规划时间") &&
      audit.weekSteppers.planning.decreaseLabel ===
        (english ? "Decrease the planning horizon by 1 week" : "减少 1 周规划时间") &&
      [...audit.weekSteppers.forecast.buttonSizes, ...audit.weekSteppers.planning.buttonSizes].every(
        (rect) => rect.width >= 33 && rect.height >= 18
      ),
    manualGuildPointHistoryCanBeSavedAndRemoved:
      audit.manualGuildPointHistory.rowCount === expectedEstimatedCount + 2 &&
      audit.manualGuildPointHistory.editableCount === expectedEstimatedCount &&
      audit.manualGuildPointHistory.manualCount === 1 &&
      audit.manualGuildPointHistory.estimatedCount === expectedEstimatedCount - 1 &&
      audit.manualGuildPointHistory.trackedCount === 0 &&
      compactNumber(audit.manualGuildPointHistory.earned) === "10000" &&
      audit.manualGuildPointHistory.nextWeekAtTop &&
      audit.manualGuildPointHistory.currentWeekAfterForecast &&
      audit.manualGuildPointHistory.nextWeekReadonly &&
      audit.manualGuildPointHistory.historicalEstimatesMatchRegression &&
      compactNumber(audit.manualGuildPointHistory.nextWeekPoints) === "9296" &&
      normalizedText(panel.querySelector('[data-role="next-week-guild-points"]')) ===
        normalizedText(panel.querySelector('[data-role="next-week-guild-point-forecast"]')) &&
      compactNumber(audit.manualGuildPointHistory.currentWeekPoints) === "9648" &&
      audit.manualGuildPointHistory.currentWeekSource === "current" &&
      audit.manualGuildPointHistory.afterRemove.manualCount === 0 &&
      audit.manualGuildPointHistory.afterRemove.estimatedCount === 0 &&
      audit.manualGuildPointHistory.afterRemove.detailsOpen,
    buttonReorderRecalculatesBudget:
      audit.buttonReorder.groupOrder[0] === gymHrid &&
      compactNumber(audit.buttonReorder.affordable) === "4/9" &&
      compactNumber(audit.buttonReorder.budgetSummary).includes("1900"),
    pointerDragShowsInsertionMarker:
      audit.pointerDuringDrag.draggingCount === 1 && audit.pointerDuringDrag.markerCount === 1,
    pointerDragCommitted:
      audit.pointerReorder.groupOrder[0] === gymHrid && audit.pointerReorder.focus.role === "construction-drag-handle",
    escapeCancelsDrag:
      audit.dragCancelled.groupOrder.join("|") === expectedOrder.join("|") &&
      audit.dragCancelled.draggingCount === 0 &&
      audit.dragCancelled.markerCount === 0,
    clearOffersFocusedUndo:
      audit.cleared.groupCount === 0 &&
      audit.cleared.storedPlans.length === 0 &&
      audit.cleared.undoVisible &&
      audit.cleared.focus.role === "undo-clear-building-plans",
    undoRestoresExactOrder:
      audit.restored.groupOrder.join("|") === expectedOrder.join("|") &&
      audit.restored.storedPlans.length === 3 &&
      audit.restored.focus.role === "building-target",
    finalSampleReady:
      audit.final.pickerOpen &&
      audit.final.groupOrder.join("|") === expectedOrder.join("|") &&
      audit.final.visibleTileCount === 28 &&
      audit.final.visibleStepCount === 0 &&
      compactNumber(audit.final.affordable) === "1/9"
  };
  return audit;
};

const prepareConstructionAudit = async () => {
  document.getElementById("test-exchange-modal")?.remove();
  const creditTab = await waitFor(() => document.querySelector('[data-mwi-credit-tab="true"]'));
  creditTab.click();
  const panel = await waitFor(() => document.getElementById("mwi-credit-optimizer"));
  const constructionViewTab = await waitFor(() => panel.querySelector('[data-role="view-construction"]'));
  constructionViewTab.click();
  await waitFor(() => panel.querySelectorAll(".mwi-building-tile").length === 28);
  await waitFor(
    () =>
      panel.querySelectorAll(
        '.mwi-building-grid .mwi-building-icon[data-icon-source="game"] svg use[href*="misc_sprite"]'
      ).length === 28
  );
  window.__mwiConstructionInteractionAudit = await runConstructionInteractionAudit(panel);
  const report = window.__mwiCollectConstructionAudit();
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.constructionAuditReady = "true";
  return report;
};

window.__mwiConstructionAuditReady = constructionAudit ? prepareConstructionAudit() : Promise.resolve(null);

const prepareConstructionSnapshotAudit = async () => {
  document.getElementById("test-exchange-modal")?.remove();
  const creditTab = await waitFor(() => document.querySelector('[data-mwi-credit-tab="true"]'));
  creditTab.click();
  const panel = await waitFor(() => document.getElementById("mwi-credit-optimizer"));
  const constructionViewTab = await waitFor(() => panel.querySelector('[data-role="view-construction"]'));
  constructionViewTab.click();
  const tiles = await waitFor(() => {
    const candidates = Array.from(panel.querySelectorAll('[data-role="building-tile"]'));
    return candidates.length === 28 ? candidates : null;
  });
  const builtBuildingHrids = new Set([
    "/guild_buildings/guild_hall",
    "/guild_buildings/skilling_encampment",
    "/guild_buildings/gym"
  ]);
  const omittedTiles = tiles.filter((tile) => !builtBuildingHrids.has(tile.dataset.buildingHrid));
  const initial = {
    tileCount: tiles.length,
    knownLevelCount: tiles.filter((tile) => tile.dataset.levelKnown === "true").length,
    unknownLevelCount: tiles.filter((tile) => tile.dataset.levelKnown === "false").length,
    reportedKnownCount: Number(panel.querySelector(".mwi-building-level-status")?.dataset.knownCount || 0),
    omittedLevelBadges: omittedTiles.map((tile) => ({
      buildingHrid: tile.dataset.buildingHrid,
      level: tile.dataset.currentLevel,
      known: tile.dataset.levelKnown === "true"
    })),
    pendingStartForm: Boolean(panel.querySelector('[data-role="pending-building-start"]'))
  };

  const omittedBuildingHrid = "/guild_buildings/builders_hall";
  const omittedTile = tiles.find((tile) => tile.dataset.buildingHrid === omittedBuildingHrid);
  omittedTile.click();
  const addedGroup = await waitFor(() =>
    panel.querySelector(`.mwi-construction-group[data-building-hrid="${omittedBuildingHrid}"]`)
  );
  const target = addedGroup.querySelector('[data-role="building-target"]');
  const storedPlan = savedConstructionPlans().find((plan) => plan.buildingHrid === omittedBuildingHrid);
  const added = {
    groupCount: panel.querySelectorAll(".mwi-construction-group").length,
    startLevel: storedPlan?.startLevel ?? null,
    targetLevel: storedPlan?.targetLevel ?? null,
    targetValue: target?.value || "",
    pendingStartForm: Boolean(panel.querySelector('[data-role="pending-building-start"]')),
    focus: activeConstructionControl(panel)
  };
  const report = {
    source: "initClientData",
    initial,
    added,
    checks: {
      completeSnapshotCoversCatalog:
        initial.tileCount === 28 &&
        initial.knownLevelCount === 28 &&
        initial.unknownLevelCount === 0 &&
        initial.reportedKnownCount === 28,
      omittedBuildingsAreKnownZero:
        initial.omittedLevelBadges.length === 25 &&
        initial.omittedLevelBadges.every((entry) => entry.known && entry.level === "0"),
      omittedBuildingAddsWithoutPrompt:
        !initial.pendingStartForm &&
        !added.pendingStartForm &&
        added.groupCount === 1 &&
        added.startLevel === 0 &&
        added.targetLevel === 1 &&
        added.targetValue === "1",
      addedPlanReceivesFocus:
        added.focus.role === "building-target" &&
        added.focus.buildingHrid === omittedBuildingHrid &&
        added.focus.inViewport
    }
  };
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.constructionSnapshotAuditReady = "true";
  return report;
};

window.__mwiConstructionSnapshotAuditReady = constructionSnapshotAudit
  ? prepareConstructionSnapshotAudit()
  : Promise.resolve(null);
