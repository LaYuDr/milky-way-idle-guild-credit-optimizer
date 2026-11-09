/* exported prepareLayoutAudit */
/* global searchParams, layoutAudit, sidebarWidth, waitFor, elementRect */
window.__mwiLayoutAuditContract = {
  widths: [320, 360, 420, 460, 480, 520, 560, 610, 720, 900, 1200],
  breakpoints: { compactMax: 400, intermediateMax: 520, summaryMax: 650 },
  budgetSnapPercentages: [20, 40, 50, 60, 80, 100],
  maximumHorizontalOverflow: 0,
  // Shrine plans include an always-visible effect/cost summary; height follows content.
  targetPlans: 4
};

window.__mwiCollectLayoutAudit = () => {
  const root = document.getElementById("mwi-credit-optimizer");
  if (!root) throw new Error("Plugin panel is unavailable");
  const planRows = Array.from(root.querySelectorAll(".mwi-upgrade-plan"));
  const planColumns = root.querySelector(".mwi-upgrade-plan-columns");
  const budget = root.querySelector(".mwi-token-budget");
  const budgetHeading = root.querySelector(".mwi-token-budget-heading");
  const budgetInputs = root.querySelector(".mwi-token-budget-inputs");
  const budgetAvailable = root.querySelector(".mwi-token-budget-available");
  const budgetRange = root.querySelector('[data-role="guild-token-budget-range"]');
  const budgetPercentage = root.querySelector('[data-role="guild-token-budget-percent"]');
  const materialRows = Array.from(root.querySelectorAll(".mwi-material-row"));
  const plannedMaterialRow = materialRows.find((row) => row.querySelector(".mwi-material-plan"));
  const plannedMaterialMethods = plannedMaterialRow && plannedMaterialRow.querySelector(".mwi-material-plans");
  const auditElements = Array.from(
    root.querySelectorAll(
      ".mwi-upgrade-planner,.mwi-upgrade-planner *,.mwi-token-budget,.mwi-token-budget *,.mwi-upgrade-cost-summary,.mwi-upgrade-cost-summary *,.mwi-material-row,.mwi-material-row *"
    )
  );
  const visibleAuditElements = auditElements.filter((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    // Closed native details may retain geometry for unpainted descendants.
    return (
      element.checkVisibility() &&
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      rect.width > 0 &&
      rect.height > 0
    );
  });
  const overflow = visibleAuditElements
    .filter((element) => {
      const style = getComputedStyle(element);
      const intentionallyEllipsized = style.textOverflow === "ellipsis" && ["hidden", "clip"].includes(style.overflowX);
      return (
        (!intentionallyEllipsized && element.scrollWidth > element.clientWidth + 2) ||
        element.scrollHeight > element.clientHeight + 2
      );
    })
    .map((element) => ({
      className: String(element.className || ""),
      role: element.getAttribute("data-role") || "",
      clientWidth: element.clientWidth,
      clientHeight: element.clientHeight,
      scrollWidth: element.scrollWidth,
      scrollHeight: element.scrollHeight
    }));
  const boundaryOverflow = visibleAuditElements
    .filter((element) => {
      const parent = element.parentElement;
      if (!parent || parent === root || getComputedStyle(parent).overflow === "visible") return false;
      const rect = element.getBoundingClientRect();
      const parentRect = parent.getBoundingClientRect();
      return (
        rect.left < parentRect.left - 1 ||
        rect.right > parentRect.right + 1 ||
        rect.top < parentRect.top - 1 ||
        rect.bottom > parentRect.bottom + 1
      );
    })
    .map((element) => ({
      className: String(element.className || ""),
      role: element.getAttribute("data-role") || "",
      parentClassName: String(element.parentElement?.className || "")
    }));
  const interactiveElements = visibleAuditElements.filter((element) =>
    ["BUTTON", "INPUT", "SELECT"].includes(element.tagName)
  );
  const controlOverlaps = [];
  for (let leftIndex = 0; leftIndex < interactiveElements.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < interactiveElements.length; rightIndex += 1) {
      const left = interactiveElements[leftIndex];
      const right = interactiveElements[rightIndex];
      if (left.contains(right) || right.contains(left)) continue;
      const leftRect = left.getBoundingClientRect();
      const rightRect = right.getBoundingClientRect();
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
  const headingRect = elementRect(budgetHeading);
  const inputsRect = elementRect(budgetInputs);
  const availableRect = elementRect(budgetAvailable);
  const rootStyle = getComputedStyle(root);
  const contentWidth = root.clientWidth - parseFloat(rootStyle.paddingLeft) - parseFloat(rootStyle.paddingRight);
  const breakpoints = window.__mwiLayoutAuditContract.breakpoints;
  return {
    requestedSidebarWidth: sidebarWidth,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    sidebar: elementRect(document.getElementById("test-sidebar-wrapper")),
    panel: {
      band:
        contentWidth <= breakpoints.compactMax
          ? "compact"
          : contentWidth <= breakpoints.intermediateMax
            ? "intermediate"
            : "wide",
      contentWidth,
      clientWidth: root.clientWidth,
      scrollWidth: root.scrollWidth,
      scrollHeight: root.scrollHeight
    },
    overflow,
    boundaryOverflow,
    controlOverlaps,
    shrine: {
      count: planRows.length,
      mode: planColumns && getComputedStyle(planColumns).display !== "none" ? "inline" : "condensed",
      columns: planRows[0] ? getComputedStyle(planRows[0]).gridTemplateColumns : "",
      rowHeights: planRows.map((row) => elementRect(row).height),
      plannerHeight: elementRect(root.querySelector(".mwi-upgrade-planner"))?.height || 0
    },
    budget: {
      height: elementRect(budget)?.height || 0,
      mode: headingRect && inputsRect && Math.abs(headingRect.y - inputsRect.y) < 8 ? "inline" : "wrapped",
      heading: headingRect,
      inputs: inputsRect,
      available: availableRect,
      range: elementRect(budgetRange),
      percentage: budgetPercentage?.textContent || "",
      snapPercentages: Array.from(root.querySelectorAll(".mwi-token-budget-snap-points i"), (mark) =>
        Number(mark.dataset.percentage)
      )
    },
    materials: {
      rowCount: materialRows.length,
      mode:
        plannedMaterialMethods && getComputedStyle(plannedMaterialMethods).gridColumnStart === "4"
          ? "inline"
          : "wrapped",
      rowColumns: plannedMaterialRow ? getComputedStyle(plannedMaterialRow).gridTemplateColumns : "",
      methodColumns: plannedMaterialMethods ? getComputedStyle(plannedMaterialMethods).gridTemplateColumns : "",
      rowHeights: materialRows.map((row) => elementRect(row).height)
    },
    summary: {
      planHeight: elementRect(root.querySelector(".mwi-plan-summary"))?.height || 0,
      costHeight: elementRect(root.querySelector(".mwi-upgrade-cost-summary"))?.height || 0
    }
  };
};

const prepareLayoutAudit = async () => {
  document.getElementById("test-exchange-modal")?.remove();
  const creditTab = await waitFor(() => document.querySelector('[data-mwi-credit-tab="true"]'));
  creditTab.click();
  const upgradeTab = await waitFor(() => document.querySelector('[data-role="view-upgrade"]'));
  upgradeTab.click();
  const list = await waitFor(() => document.querySelector('[data-role="upgrade-plan-list"]'));
  const targetPlans = Math.min(
    4,
    Math.max(1, Number(searchParams.get("auditPlans")) || window.__mwiLayoutAuditContract.targetPlans)
  );
  while (list.querySelectorAll(".mwi-upgrade-plan").length < targetPlans) {
    const add = document.querySelector('[data-role="add-upgrade-plan"]');
    if (!add || add.disabled) break;
    add.click();
    await new Promise((resolve) => {
      setTimeout(resolve, 40);
    });
  }
  await new Promise((resolve) => {
    setTimeout(resolve, 250);
  });
  const report = window.__mwiCollectLayoutAudit();
  if (!searchParams.has("shrineUpgradeAudit"))
    document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.layoutAuditReady = "true";
  return report;
};

window.__mwiLayoutAuditReady = layoutAudit ? prepareLayoutAudit() : Promise.resolve(null);
