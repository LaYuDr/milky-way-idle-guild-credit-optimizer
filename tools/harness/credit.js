/* exported prepareCreditAudit, prepareMarketFilterAudit */
/* global creditAudit, marketFilterAudit, english, sidebarWidth, waitFor, elementRect, normalizedText */
const prepareCreditAudit = async () => {
  document.getElementById("test-exchange-modal")?.remove();
  const creditTab = await waitFor(() => document.querySelector('[data-mwi-credit-tab="true"]'));
  creditTab.click();
  const panel = await waitFor(() => document.getElementById("mwi-credit-optimizer"));
  const defaultView = panel.dataset.activeView;
  const creditViewTab = await waitFor(() => panel.querySelector('[data-role="view-credit"]'));
  creditViewTab.click();
  await waitFor(() => panel.querySelectorAll(".mwi-credit-section").length === 8);
  await new Promise((resolve) => {
    setTimeout(resolve, 80);
  });
  const sections = Array.from(panel.querySelectorAll(".mwi-credit-section"));
  const cards = sections.map((section) => {
    const body = section.querySelector(".mwi-credit-body");
    const expanded = Boolean(body && !body.hidden);
    const rows = Array.from(section.querySelectorAll("tbody tr"));
    const firstRow = rows[0] || null;
    const targetCells = rows.map((row) => row.cells[3]).filter(Boolean);
    const rowHeights = rows.map((row) => row.getBoundingClientRect().height);
    const table = section.querySelector("table");
    const firstItemLink = firstRow?.querySelector(".mwi-market-item-link") || null;
    const rect = section.getBoundingClientRect();
    const bodyRect = body?.getBoundingClientRect() || null;
    return {
      width: rect.width,
      left: rect.left,
      mode: !expanded ? "collapsed" : !firstRow ? "empty" : getComputedStyle(firstRow).display,
      rowHeights,
      standardDensity:
        !firstRow ||
        (getComputedStyle(table).fontSize === "11px" &&
          getComputedStyle(firstRow.cells[0]).padding === "5px 6px" &&
          (!firstItemLink || Math.abs(firstItemLink.getBoundingClientRect().width - 24) <= 1)),
      scrollContained:
        Boolean(bodyRect) &&
        bodyRect.left >= rect.left - 1 &&
        bodyRect.right <= rect.right + 1 &&
        getComputedStyle(body).overflowX === "auto",
      tableWidth: table?.getBoundingClientRect().width || 0,
      cellsFit: rows.every((row) =>
        Array.from(row.cells).every(
          (cell) => cell.scrollWidth <= cell.clientWidth + 1 && cell.scrollHeight <= cell.clientHeight + 1
        )
      ),
      cellsHaveLabels: rows.every((row) => Array.from(row.cells).every((cell) => cell.dataset.label)),
      targetCostsFit: targetCells.every((cell) => {
        return cell.scrollWidth <= cell.clientWidth + 1;
      })
    };
  });
  const columnLefts = [];
  for (const card of cards) {
    if (!columnLefts.some((left) => Math.abs(left - card.left) <= 1)) columnLefts.push(card.left);
  }
  const report = {
    defaultView,
    requestedSidebarWidth: sidebarWidth,
    columnCount: columnLefts.length,
    cards
  };
  report.checks = {
    allCreditSectionsRendered: cards.length === 8,
    allCreditRowsKeepTableFlow: cards.every(
      (card) => card.mode === "collapsed" || card.mode === "empty" || card.mode === "table-row"
    ),
    everyCreditCardUsesStandardDensity: cards.every((card) => card.standardDensity),
    everyCreditBodyContainsItsScroller: cards.every((card) => card.scrollContained),
    everyPopulatedTableKeepsStandardMinimumWidth: cards.every(
      (card) => card.mode === "collapsed" || card.mode === "empty" || card.tableWidth >= 359
    ),
    everyCreditCellFits: cards.every((card) => card.cellsFit),
    everyCellKeepsItsResponsiveLabel: cards.every((card) => card.cellsHaveLabels),
    everyTargetCostFitsItsCard: cards.every((card) => card.targetCostsFit)
  };
  document.body.dataset.creditAuditDefaultView = defaultView;
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.creditAuditReady = "true";
  return report;
};

window.__mwiCreditLayoutAuditReady = creditAudit ? prepareCreditAudit() : Promise.resolve(null);

const prepareMarketFilterAudit = async () => {
  document.getElementById("test-exchange-modal")?.remove();
  const creditTab = await waitFor(() => document.querySelector('[data-mwi-credit-tab="true"]'));
  creditTab.click();
  const panel = await waitFor(() => document.getElementById("mwi-credit-optimizer"));
  panel.querySelector('[data-role="view-credit"]')?.click();
  const rightPrice = await waitFor(() =>
    panel.querySelector('[data-role="price-reference"][data-price-reference="b"]')
  );
  rightPrice.click();
  const greenRows = () =>
    Array.from(
      panel.querySelectorAll('[data-credit-item-hrid="/items/green_guild_credit"] .mwi-item-name'),
      (element) => normalizedText(element)
    );
  await waitFor(() => greenRows().includes("Grandmaster Enhancing Charm"));
  const rowsBeforeFilter = greenRows();
  const targetInput = panel.querySelector('[data-role="target"]');
  const targetStepper = targetInput.closest(".mwi-number-stepper");
  const targetIncrease = targetStepper.querySelector('[data-role="number-step"][data-direction="1"]');
  const targetDecrease = targetStepper.querySelector('[data-role="number-step"][data-direction="-1"]');
  const priceLimitInput = panel.querySelector('[data-role="max-item-unit-price-millions"]');
  const priceLimitControl = priceLimitInput.closest(".mwi-price-limit");
  const priceStepper = priceLimitInput.closest(".mwi-number-stepper");
  const priceIncrease = priceStepper.querySelector('[data-role="number-step"][data-direction="1"]');
  const priceDecrease = priceStepper.querySelector('[data-role="number-step"][data-direction="-1"]');
  const dispatchPointerStep = (button, type, pointerId) =>
    button.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        isPrimary: true,
        pointerId,
        pointerType: "mouse"
      })
    );
  const finishPointerStep = (button, pointerId, type = "pointerup") => {
    dispatchPointerStep(button, type, pointerId);
    if (type === "pointerup") button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
  };
  const waitForRepeat = (milliseconds) =>
    new Promise((resolve) => {
      setTimeout(resolve, milliseconds);
    });
  const controlHeights = [
    targetStepper,
    panel.querySelector(".mwi-price-reference"),
    panel.querySelector('[data-role="refresh"]'),
    priceLimitControl
  ].map((element) => elementRect(element).height);
  targetInput.value = "100";
  dispatchPointerStep(targetIncrease, "pointerdown", 11);
  finishPointerStep(targetIncrease, 11);
  const targetAfterShortPointerPress = targetInput.value;
  targetInput.value = "100";
  dispatchPointerStep(targetIncrease, "pointerdown", 12);
  await waitForRepeat(680);
  const targetLongPressValue = Number(targetInput.value);
  const targetPressedDuringHold = targetIncrease.dataset.pressed === "true";
  finishPointerStep(targetIncrease, 12);
  const targetValueAtRelease = targetInput.value;
  await waitForRepeat(220);
  const targetValueAfterRelease = targetInput.value;
  const targetReleasedVisualState = targetIncrease.dataset.pressed !== "true";
  targetInput.value = "100";
  dispatchPointerStep(targetIncrease, "pointerdown", 13);
  finishPointerStep(targetIncrease, 13, "pointercancel");
  const targetValueAtCancel = targetInput.value;
  await waitForRepeat(600);
  const targetValueAfterCancel = targetInput.value;
  priceLimitInput.value = "500";
  dispatchPointerStep(priceDecrease, "pointerdown", 14);
  await waitForRepeat(680);
  const priceLongPressValue = Number(priceLimitInput.value);
  finishPointerStep(priceDecrease, 14);
  const priceValueAtRelease = priceLimitInput.value;
  await waitForRepeat(220);
  const priceValueAfterRelease = priceLimitInput.value;
  targetInput.value = "100";
  targetIncrease.click();
  const targetAfterIncrease = targetInput.value;
  targetDecrease.click();
  const targetAfterDecrease = targetInput.value;
  targetInput.value = "1";
  targetDecrease.click();
  const targetAtMinimum = targetInput.value;
  targetInput.value = "100";
  priceLimitInput.value = "";
  priceDecrease.click();
  const priceAfterEmptyDecrease = priceLimitInput.value;
  priceIncrease.click();
  const priceAfterEmptyIncrease = priceLimitInput.value;
  priceLimitInput.value = "100";
  priceIncrease.click();
  const valueAfterStepUp = priceLimitInput.value;
  priceDecrease.click();
  const valueAfterStepDown = priceLimitInput.value;
  priceLimitInput.value = "55";
  priceLimitInput.dispatchEvent(new Event("change", { bubbles: true }));
  await waitFor(
    () => !greenRows().includes("Sage Market Charm") && !greenRows().includes("Grandmaster Enhancing Charm")
  );
  const storedLimited = JSON.parse(localStorage.getItem("mwi-guild-credit-ui-state-v1") || "{}");
  const rowsWithLimit = greenRows();
  priceLimitInput.value = "-1";
  priceLimitInput.dispatchEvent(new Event("change", { bubbles: true }));
  const validationError = panel.querySelector('[data-role="max-item-unit-price-error"]');
  const rowsAfterInvalid = greenRows();
  const invalidInputPreserved =
    !validationError.hidden &&
    priceLimitInput.getAttribute("aria-invalid") === "true" &&
    priceLimitInput.value === "-1" &&
    JSON.stringify(rowsAfterInvalid) === JSON.stringify(rowsWithLimit);
  priceLimitInput.value = "";
  priceLimitInput.dispatchEvent(new Event("change", { bubbles: true }));
  await waitFor(() => greenRows().includes("Grandmaster Enhancing Charm"));
  const storedCleared = JSON.parse(localStorage.getItem("mwi-guild-credit-ui-state-v1") || "{}");
  const controls = panel.querySelector(".mwi-controls");
  const report = {
    rowsBeforeFilter,
    rowsWithLimit,
    rowsAfterInvalid,
    controlHeights,
    priceLimitInput: elementRect(priceLimitInput),
    targetStepper: elementRect(targetStepper),
    priceStepper: elementRect(priceStepper),
    numberStepperInteraction: {
      targetAfterShortPointerPress,
      targetLongPressValue,
      targetValueAtRelease,
      targetValueAfterRelease,
      targetValueAtCancel,
      targetValueAfterCancel,
      priceLongPressValue,
      priceValueAtRelease,
      priceValueAfterRelease
    },
    checks: {
      rightPriceSelected: rightPrice.dataset.active === "true",
      unvisitedLowBidIgnored: !rowsBeforeFilter.includes("Unvisited Material"),
      belowRangeBidIgnored: !rowsBeforeFilter.includes("Below Range Material"),
      sageInitiallyIncluded: rowsBeforeFilter.includes("Sage Market Charm"),
      masterCharmsInitiallyIncluded:
        rowsBeforeFilter.includes("Master Milking Charm") && rowsBeforeFilter.includes("Grandmaster Enhancing Charm"),
      pricesAboveLimitExcluded:
        !rowsWithLimit.includes("Sage Market Charm") &&
        rowsWithLimit.includes("Master Milking Charm") &&
        !rowsWithLimit.includes("Grandmaster Enhancing Charm"),
      thresholdPersistedInCoins: storedLimited.maxConversionItemUnitPrice === 55_000_000,
      invalidInputPreservesFilter: invalidInputPreserved,
      clearedThresholdPersisted: storedCleared.maxConversionItemUnitPrice === null,
      priceLimitAccessible:
        priceLimitInput.getAttribute("aria-label") ===
        (english ? "Exclude conversion items priced over this many million gold" : "屏蔽单价超过多少 M 金币的兑换物品"),
      customSteppersAccessible:
        targetIncrease.getAttribute("aria-label") ===
          (english ? "Increase target credits by 100" : "增加 100 目标信用点") &&
        targetDecrease.getAttribute("aria-label") ===
          (english ? "Decrease target credits by 100" : "减少 100 目标信用点") &&
        priceIncrease.getAttribute("aria-label") ===
          (english ? "Increase the price limit by 10M" : "增加 10M 屏蔽单价上限") &&
        priceDecrease.getAttribute("aria-label") ===
          (english ? "Decrease the price limit by 10M" : "减少 10M 屏蔽单价上限"),
      controlsHaveMatchingHeight: Math.max(...controlHeights) - Math.min(...controlHeights) <= 1,
      priceInputIsCompact:
        Math.abs(elementRect(priceLimitInput).width - 68) <= 1 && elementRect(priceLimitInput).height <= 39,
      stepperButtonsAreLarger: [targetIncrease, targetDecrease, priceIncrease, priceDecrease].every(
        (button) => elementRect(button).width >= 33 && elementRect(button).height >= 18
      ),
      shortPointerPressStepsOnce: targetAfterShortPointerPress === "200",
      heldIncreaseRepeatsUntilRelease:
        targetLongPressValue >= 300 &&
        targetValueAtRelease === String(targetLongPressValue) &&
        targetValueAfterRelease === targetValueAtRelease,
      heldDecreaseRepeatsUntilRelease:
        priceLongPressValue <= 480 &&
        priceValueAtRelease === String(priceLongPressValue) &&
        priceValueAfterRelease === priceValueAtRelease,
      pointerCancelStopsRepeating: targetValueAtCancel === "200" && targetValueAfterCancel === targetValueAtCancel,
      heldStepperExposesPressedState: targetPressedDuringHold && targetReleasedVisualState,
      targetInputUsesHundredCreditSteps:
        targetInput.min === "1" &&
        targetInput.step === "100" &&
        targetAfterIncrease === "200" &&
        targetAfterDecrease === "100" &&
        targetAtMinimum === "1",
      emptyPriceLimitUsesSafeSteps: priceAfterEmptyDecrease === "" && priceAfterEmptyIncrease === "10",
      priceInputUsesTenMillionSteps:
        priceLimitInput.min === "10" &&
        priceLimitInput.step === "10" &&
        valueAfterStepUp === "110" &&
        valueAfterStepDown === "100",
      panelHasNoHorizontalOverflow: panel.scrollWidth <= panel.clientWidth + 1,
      controlsHaveNoHorizontalOverflow: controls.scrollWidth <= controls.clientWidth + 1
    }
  };
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.marketFilterAuditFailed = "false";
  document.body.dataset.marketFilterAuditReady = "true";
  return report;
};

window.__mwiMarketFilterAuditReady = marketFilterAudit
  ? prepareMarketFilterAudit().catch((error) => {
      const report = {
        error: { name: error.name, message: error.message, stack: error.stack },
        checks: { auditCompleted: false }
      };
      document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
      document.body.dataset.marketFilterAuditFailed = "true";
      document.body.dataset.marketFilterAuditReady = "true";
      return report;
    })
  : Promise.resolve(null);
