/* exported waitFor, elementRect, elementIsVisible, normalizedText, constructionPlannerStorageKey, savedConstructionPlans, activeConstructionControl, constructionGroupOrder, constructionStateSnapshot, dispatchAuditPointer, settleConstructionAudit */
document.getElementById("close-exchange-modal").addEventListener("click", () => {
  document.getElementById("test-exchange-modal")?.remove();
});
document.querySelector(".GuildPanel_exchangeModalContent__test").addEventListener("click", (event) => {
  const selectedItem = event.target.closest('[data-test-exchange-item]:not([data-test-exchange-item$="credit"])');
  const exchangeContent = event.currentTarget;
  const firstItem = exchangeContent.querySelector("[data-test-exchange-item]");
  if (selectedItem && firstItem && selectedItem !== firstItem) exchangeContent.insertBefore(selectedItem, firstItem);
});

const waitFor = (predicate, timeoutMs = 4000) =>
  new Promise((resolve, reject) => {
    const startedAt = performance.now();
    const check = () => {
      const result = predicate();
      if (result) return resolve(result);
      if (performance.now() - startedAt >= timeoutMs) return reject(new Error("Layout audit setup timed out"));
      setTimeout(check, 25);
    };
    check();
  });

const elementRect = (element) => {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return {
    x: rect.x,
    y: rect.y,
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    right: rect.right,
    bottom: rect.bottom
  };
};

const elementIsVisible = (element) => {
  if (!element) return false;
  if (element.closest("[hidden]")) return false;
  const closedDetails = element.closest("details:not([open])");
  if (closedDetails && !closedDetails.querySelector("summary")?.contains(element)) return false;
  const style = getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
};

const normalizedText = (element) =>
  String(element?.textContent || "")
    .replace(/\s+/g, " ")
    .trim();

const constructionPlannerStorageKey = `mwi-guild-building-planner-v1:${location.hostname}:default`;

const savedConstructionPlans = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(constructionPlannerStorageKey) || "{}");
    return Array.isArray(saved.plans) ? saved.plans.map((plan) => ({ ...plan })) : [];
  } catch (_) {
    return [];
  }
};

const activeConstructionControl = (panel) => {
  const active = document.activeElement;
  const root = document.getElementById("mwi-credit-optimizer");
  const activeRect = panel?.contains(active) ? elementRect(active) : null;
  const rootRect = elementRect(root);
  return {
    role: panel?.contains(active) ? active.getAttribute("data-role") || active.tagName : "",
    buildingHrid: panel?.contains(active) ? active.dataset.buildingHrid || "" : "",
    value: panel?.contains(active) && "value" in active ? active.value : "",
    inViewport: Boolean(
      activeRect &&
      rootRect &&
      activeRect.height > 0 &&
      activeRect.top >= Math.max(0, rootRect.top) - 1 &&
      activeRect.bottom <= Math.min(window.innerHeight, rootRect.bottom) + 1
    )
  };
};

const constructionGroupOrder = (panel) =>
  Array.from(panel.querySelectorAll(".mwi-construction-group"), (group) => group.dataset.buildingHrid);

const constructionStateSnapshot = (panel) => {
  const groups = Array.from(panel.querySelectorAll(".mwi-construction-group"));
  const tiles = Array.from(panel.querySelectorAll(".mwi-building-tile"));
  const pendingInput = panel.querySelector('[data-role="pending-building-start-level"]');
  const status = panel.querySelector('[data-role="construction-status"]');
  const undo = panel.querySelector('[data-role="undo-clear-building-plans"]');
  return {
    groupCount: groups.length,
    groupOrder: constructionGroupOrder(panel),
    allStepCount: panel.querySelectorAll(".mwi-construction-step").length,
    visibleStepCount: Array.from(panel.querySelectorAll(".mwi-construction-step")).filter(elementIsVisible).length,
    expandedGroupCount: groups.filter((group) => group.dataset.expanded === "true").length,
    cutoffCount: panel.querySelectorAll(".mwi-budget-cutoff").length,
    cutoffText: normalizedText(panel.querySelector(".mwi-budget-cutoff")),
    plannedSpend: normalizedText(panel.querySelector('[data-role="construction-planned-spend"]')),
    affordable: normalizedText(panel.querySelector('[data-role="construction-affordable"]')),
    budgetSummary: normalizedText(panel.querySelector('[data-role="construction-budget-summary"]')),
    pickerOpen: panel.querySelector('[data-role="toggle-building-picker"]')?.getAttribute("aria-expanded") === "true",
    tileCount: tiles.length,
    visibleTileCount: tiles.filter(elementIsVisible).length,
    knownLevelCount: tiles.filter((tile) => tile.dataset.levelKnown === "true").length,
    unknownLevelCount: tiles.filter((tile) => tile.dataset.levelKnown === "false").length,
    levelStatus: normalizedText(panel.querySelector(".mwi-building-level-status")),
    pendingStart: pendingInput
      ? {
          buildingHrid: pendingInput.dataset.buildingHrid || "",
          value: pendingInput.value,
          ariaInvalid: pendingInput.getAttribute("aria-invalid") === "true",
          error: normalizedText(panel.querySelector("#mwi-pending-building-level-error"))
        }
      : null,
    status: status && !status.hidden ? normalizedText(status) : "",
    undoVisible: elementIsVisible(undo),
    storedPlans: savedConstructionPlans(),
    focus: activeConstructionControl(panel)
  };
};

const dispatchAuditPointer = (target, type, init) => {
  const PointerEventConstructor = window.PointerEvent || window.MouseEvent;
  target.dispatchEvent(
    new PointerEventConstructor(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
      isPrimary: true,
      pointerId: 41,
      pointerType: "mouse",
      ...init
    })
  );
};

const settleConstructionAudit = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 60);
  });
