/* exported prepareSidebarIntegrationAudit, prepareSidebarStartupAudit, prepareSidebarResizeAudit */
/* global searchParams, sidebarResizeAudit, sidebarStartupAudit, waitFor, elementRect, elementIsVisible, normalizedText, dispatchAuditPointer */
const prepareSidebarIntegrationAudit = async () => {
  const checks = {};
  let tab = await waitFor(() => document.querySelector('#test-tabs [data-mwi-credit-tab="true"]'));
  let bar = tab.parentElement;
  const panel = document.getElementById("mwi-credit-optimizer");
  let host = panel.parentElement;
  const native = bar.querySelector("button");
  const nativePanel = Array.from(host.children).find((node) => node !== panel);
  nativePanel.style.display = "block";
  native.setAttribute("aria-selected", "true");
  native.classList.add("Mui-selected");
  native.tabIndex = 0;
  checks.ownedAriaLinks =
    tab.getAttribute("aria-controls") === panel.id && panel.getAttribute("aria-labelledby") === tab.id;
  tab.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
  checks.pointerDownDoesNotActivate = panel.hidden;
  tab.click();
  checks.openHidesNative =
    !panel.hidden && nativePanel.style.display === "none" && tab.tabIndex === 0 && native.tabIndex === -1;
  // Simulate a delayed visibility write while the Guild tab stays selected.
  const retainedContent = panel.firstElementChild;
  for (const node of [panel, host]) {
    node.hidden = true;
    node.style.setProperty("display", "none", "important");
    await waitFor(() => !node.hidden && getComputedStyle(node).display !== "none", 4000);
  }
  checks.selectedGuildVisibilityRecovers =
    elementIsVisible(panel) &&
    panel.firstElementChild === retainedContent &&
    tab.getAttribute("aria-selected") === "true";
  window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
  panel.hidden = true;
  window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  await waitFor(() => elementIsVisible(panel), 4000);
  checks.cachedPageResumeKeepsRuntimeAlive = panel.firstElementChild === retainedContent;
  const latePanel = document.createElement("section");
  latePanel.style.setProperty("display", "grid", "important");
  host.append(latePanel);
  await waitFor(() => latePanel.style.display === "none", 1000);
  checks.newSiblingPanelIsHidden = !panel.hidden && latePanel.style.display === "none";
  const foreign = document.createElement("button");
  foreign.textContent = "Foreign";
  foreign.setAttribute("role", "tab");
  foreign.tabIndex = -1;
  bar.append(foreign);
  const foreignPanel = document.createElement("section");
  foreignPanel.hidden = true;
  host.parentElement.append(foreignPanel);
  // Model MWITools: hide the whole native panel host, and close at document capture.
  const closeForeign = (event) => {
    if (bar.contains(event.target) && !foreign.contains(event.target)) {
      host.hidden = false;
      host.style.display = "";
      foreignPanel.hidden = true;
      foreign.setAttribute("aria-selected", "false");
    }
  };
  document.addEventListener("click", closeForeign, true);
  const openForeign = (event) => {
    if (!foreign.contains(event.target)) return;
    event.stopImmediatePropagation();
    host.hidden = true;
    host.style.display = "none";
    foreignPanel.hidden = false;
    foreign.setAttribute("aria-selected", "true");
  };
  foreign.disabled = true;
  foreign.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  checks.disabledForeignDoesNotCloseGuild = !panel.hidden;
  foreign.disabled = false;
  // Modified clicks remain the owning plugin/browser's decision.
  native.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
  checks.modifiedNativeDoesNotCloseGuild = !panel.hidden;
  document.addEventListener("click", openForeign, true);
  foreign.click();
  checks.captureStoppedForeignClosesGuild =
    panel.hidden && nativePanel.style.display === "block" && !foreignPanel.hidden;
  tab.click();
  checks.foreignCleanupPrecedesGuildOpen =
    !panel.hidden &&
    !host.hidden &&
    host.style.display === "" &&
    foreignPanel.hidden &&
    nativePanel.style.display === "none";
  // Target-level stopPropagation is the other common plugin pattern.
  document.removeEventListener("click", openForeign, true);
  foreign.addEventListener("click", openForeign);
  foreign.click();
  checks.targetStoppedForeignClosesGuild = panel.hidden && !foreignPanel.hidden;
  tab.click();
  checks.targetStoppedReturnToGuild = !panel.hidden && !host.hidden && foreignPanel.hidden;
  native.click();
  checks.originalDisplayRestored = panel.hidden && nativePanel.style.display === "block";
  checks.importantDisplayRestored =
    latePanel.style.display === "grid" && latePanel.style.getPropertyPriority("display") === "important";
  latePanel.remove();
  tab.focus();
  const key = (value) =>
    document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true, cancelable: true }));
  key("Home");
  checks.homeFocusesFirstWithoutOpening = document.activeElement === native && panel.hidden;
  key("End");
  checks.endFocusesLast = document.activeElement === foreign;
  key("ArrowLeft");
  checks.arrowReachesGuild = document.activeElement === tab;
  key("Enter");
  checks.enterOpensGuild = !panel.hidden && document.activeElement === tab;
  // A sibling changing selection without a click must also close Guild.
  foreign.setAttribute("aria-selected", "true");
  await waitFor(() => panel.hidden, 1000);
  checks.externalSelectionClosesGuild = panel.hidden;
  foreign.setAttribute("aria-selected", "false");
  tab.click();
  tab.setAttribute("aria-selected", "false");
  await waitFor(() => panel.hidden, 1000);
  tab.click();
  checks.partialOwnedSelectionRecovers = !panel.hidden && tab.getAttribute("aria-selected") === "true";
  // MWITools may use Guild as its template, inheriting our data marker.
  const clonedAsset = tab.cloneNode(true);
  clonedAsset.id = "mwitools-asset-history-tab";
  clonedAsset.dataset.mwitoolsCharacterTab = "true";
  clonedAsset.setAttribute("aria-selected", "false");
  clonedAsset.classList.remove("Mui-selected");
  clonedAsset.textContent = "P/L";
  const clonedPlanning = clonedAsset.cloneNode(true);
  clonedPlanning.id = "mwitools-planning-tab";
  clonedPlanning.textContent = "Planning";
  bar.append(clonedAsset, clonedPlanning);
  let clonedTabClicks = 0;
  clonedAsset.addEventListener("click", () => clonedTabClicks++);
  clonedPlanning.addEventListener("click", () => clonedTabClicks++);
  await new Promise((resolve) => {
    setTimeout(resolve, 180);
  });
  clonedAsset.click();
  clonedPlanning.click();
  checks.foreignClonesRemainVisibleAndClickable =
    !clonedAsset.hidden &&
    !clonedPlanning.hidden &&
    !clonedAsset.inert &&
    !clonedPlanning.inert &&
    clonedTabClicks === 2;
  checks.foreignCloneIdsPreserved =
    clonedAsset.id === "mwitools-asset-history-tab" && clonedPlanning.id === "mwitools-planning-tab";
  clonedAsset.remove();
  clonedPlanning.remove();
  tab.click();
  const staleTab = tab.cloneNode(true);
  const stalePanel = panel.cloneNode(true);
  bar.prepend(staleTab);
  host.prepend(stalePanel);
  await waitFor(() => staleTab.hidden && stalePanel.hidden, 1000);
  checks.staleMountsInertAndIdsUnique =
    staleTab.inert &&
    stalePanel.inert &&
    !stalePanel.querySelector("[id]") &&
    document.querySelectorAll("#mwi-credit-optimizer").length === 1 &&
    document.querySelectorAll("#mwi-credit-sidebar-tab").length === 1;
  checks.staleSelectionTransfers = !panel.hidden && tab.getAttribute("aria-selected") === "true";
  const removedTab = tab;
  removedTab.remove();
  tab = await waitFor(
    () =>
      Array.from(bar.querySelectorAll('[data-mwi-credit-tab="true"]')).find(
        (node) => !node.hidden && node !== removedTab
      ),
    1000
  );
  checks.removedTabRecovers = tab.isConnected && !panel.hidden;
  checks.remountAriaLinks =
    tab.getAttribute("aria-controls") === panel.id && panel.getAttribute("aria-labelledby") === tab.id;
  // Mutating panel content must not repeatedly rebuild the outer tab.
  const noise = document.createElement("span");
  panel.append(noise);
  for (let i = 0; i < 20; i++) noise.textContent = String(i);
  await new Promise((resolve) => {
    setTimeout(resolve, 150);
  });
  checks.contentDoesNotRemountTab = tab.isConnected;
  noise.remove();
  document.removeEventListener("click", closeForeign, true);
  foreign.removeEventListener("click", openForeign);
  foreign.remove();
  foreignPanel.remove();
  // React may replace only the tab bar (including copied data markers), or
  // discard the panel container. Reuse the owned panel and release old listeners.
  const oldBar = bar;
  const newBar = oldBar.cloneNode(false);
  oldBar.replaceWith(newBar);
  for (const child of Array.from(oldBar.children)) {
    if (child !== tab && !child.hidden) newBar.append(child);
  }
  bar = newBar;
  tab = await waitFor(() => bar.querySelector("#mwi-credit-sidebar-tab"), 1000);
  checks.replacedBarRecovers = !panel.hidden && tab.isConnected;
  checks.oldBarWheelReleased = !oldBar.hasAttribute("data-mwi-sidebar-wheel-scroll") && oldBar.style.overflowX === "";
  const priorHost = host;
  host = priorHost.cloneNode(false);
  priorHost.replaceWith(host);
  host.append(nativePanel);
  await waitFor(() => panel.parentElement === host, 1000);
  tab = bar.querySelector("#mwi-credit-sidebar-tab");
  checks.replacedHostReusesPanel = !panel.hidden && panel.parentElement === host;
  const originalButtonWidths = Array.from(bar.children, (button) => button.style.flex);
  for (const button of bar.children) button.style.flex = "0 0 220px";
  bar.scrollLeft = 0;
  const wheel = new WheelEvent("wheel", { deltaY: 120, bubbles: true, cancelable: true });
  bar.dispatchEvent(wheel);
  checks.clonedBarWheelWorks = bar.scrollLeft > 0 && wheel.defaultPrevented;
  bar.scrollLeft = bar.scrollWidth;
  const boundaryWheel = new WheelEvent("wheel", { deltaY: 120, bubbles: true, cancelable: true });
  bar.dispatchEvent(boundaryWheel);
  checks.wheelBoundaryFallsThrough = !boundaryWheel.defaultPrevented;
  Array.from(bar.children).forEach((button, index) => {
    button.style.flex = originalButtonWidths[index];
  });
  const replacementState = {};
  let replacementMounts = 0;
  let replacementLocale = "zh-CN";
  const createReplacementPanel = () => {
    const replacementPanel = document.createElement("section");
    replacementPanel.id = "mwi-credit-optimizer";
    return replacementPanel;
  };
  const replacementController = window.MwiGuildCreditSidebarIntegration.createController({
    window,
    state: replacementState,
    getLocale: () => replacementLocale,
    getLabel: () => (replacementLocale === "zh-CN" ? "公会替换" : "Guild replacement"),
    createPanel: createReplacementPanel,
    recreatePanel: (previous) => {
      previous.remove();
      return createReplacementPanel();
    },
    onMount: () => replacementMounts++
  });
  replacementController.start();
  replacementController.start();
  await new Promise((resolve) => {
    setTimeout(resolve, 180);
  });
  checks.replacementRetiresPreviousController =
    panel.hidden &&
    tab.hidden &&
    !replacementState.panel.hidden &&
    nativePanel.style.display === "none" &&
    replacementMounts === 1 &&
    document.querySelectorAll("#mwi-credit-sidebar-tab").length === 1;
  checks.replacementKeepsWheel = bar.style.overflowX === "auto";
  // MWITools 26.4.17 can anchor P/L immediately after Guild and Planning
  // after P/L. Moving Guild makes it tear down both mounted panels.
  const anchor = replacementState.creditTab;
  const assetFollower = anchor.cloneNode(true);
  assetFollower.id = "mwitools-asset-history-tab";
  assetFollower.dataset.mwitoolsCharacterTab = "true";
  assetFollower.textContent = "P/L";
  assetFollower.setAttribute("aria-selected", "false");
  assetFollower.classList.remove("Mui-selected");
  const planningFollower = assetFollower.cloneNode(true);
  planningFollower.id = "mwitools-planning-tab";
  planningFollower.textContent = "Planning";
  anchor.after(assetFollower, planningFollower);
  assetFollower.addEventListener("click", (event) => {
    event.stopPropagation();
    assetFollower.setAttribute("aria-selected", "true");
    assetFollower.classList.add("Mui-selected");
    host.hidden = true;
    host.style.display = "none";
  });
  assetFollower.click();
  const priorLocalePanel = replacementState.panel;
  replacementLocale = "en";
  replacementController.refresh();
  await new Promise((resolve) => {
    setTimeout(resolve, 180);
  });
  checks.localeRefreshPreservesForeignAnchor =
    replacementState.creditTab === anchor &&
    assetFollower.previousElementSibling === anchor &&
    planningFollower.previousElementSibling === assetFollower;
  checks.localeRefreshLeavesForeignSelection =
    host.hidden &&
    host.style.display === "none" &&
    assetFollower.getAttribute("aria-selected") === "true" &&
    replacementState.panel.hidden;
  checks.localeRefreshUpdatesPanelAndAria =
    replacementState.panel !== priorLocalePanel &&
    !priorLocalePanel.isConnected &&
    anchor.textContent === "Guild replacement" &&
    anchor.getAttribute("aria-controls") === replacementState.panel.id &&
    replacementState.panel.getAttribute("aria-labelledby") === anchor.id;
  assetFollower.remove();
  planningFollower.remove();
  host.hidden = false;
  host.style.display = "";
  anchor.click();
  const replacementHost = host.cloneNode(false);
  host.replaceWith(replacementHost);
  replacementHost.append(nativePanel);
  host = replacementHost;
  replacementController.refresh();
  checks.hostReplacementPreservesTabAndFocus =
    replacementState.creditTab === anchor &&
    document.activeElement === anchor &&
    !replacementState.panel.hidden &&
    replacementState.panel.parentElement === host;
  replacementController.destroy();
  replacementController.destroy();
  replacementController.start();
  checks.replacementDisposesOnce = replacementState.panel.hidden && nativePanel.style.display === "block";
  window.dispatchEvent(new Event("pagehide"));
  checks.disposeRestoresNative = panel.hidden && nativePanel.style.display === "block";
  tab.click();
  checks.disposedListenersDoNotReopen = panel.hidden;
  checks.disposedWheelReleased = !bar.hasAttribute("data-mwi-sidebar-wheel-scroll");
  const closedWheel = new WheelEvent("wheel", { deltaY: 120, bubbles: true, cancelable: true });
  bar.dispatchEvent(closedWheel);
  checks.disposedWheelFallsThrough = !closedWheel.defaultPrevented;
  const report = { checks };
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  return report;
};
if (searchParams.get("sidebarIntegrationAudit") === "1") {
  prepareSidebarIntegrationAudit().catch((error) => {
    document.getElementById("layout-audit-output").textContent = JSON.stringify({
      error: error.stack,
      checks: { auditCompleted: false }
    });
  });
}

const prepareSidebarStartupAudit = async () => {
  const fixtureInsertedAt = Number(await waitFor(() => document.body.dataset.sidebarStartupFixtureInsertedAt, 2000));
  const creditTab = await waitFor(() => document.querySelector('#test-tabs [data-mwi-credit-tab="true"]'), 1000);
  const mountedAt = performance.now();
  const panel = await waitFor(() => document.getElementById("mwi-credit-optimizer"), 1000);
  creditTab.click();
  await waitFor(() => !panel.hidden, 1000);
  const noise = document.createElement("span");
  noise.hidden = true;
  document.body.append(noise);
  noise.remove();
  await new Promise((resolve) => {
    setTimeout(resolve, 180);
  });

  const report = {
    fixtureRemovedAt: Number(document.body.dataset.sidebarStartupFixtureRemovedAt),
    fixtureInsertedAt,
    mountedAt,
    mountLatencyMs: mountedAt - fixtureInsertedAt,
    creditTabBeforeFixtureInsert: document.body.dataset.sidebarStartupCreditTabBeforeInsert,
    mutationCountAtMeasurement: Number(document.body.dataset.sidebarStartupMutationCount || 0),
    creditTabLabel: normalizedText(creditTab),
    creditTabCount: document.querySelectorAll('[data-mwi-credit-tab="true"]').length,
    panelConnected: panel.isConnected,
    panelVisibleAfterClick: !panel.hidden
  };
  report.checks = {
    fixtureActuallyDelaysSidebar:
      Number.isFinite(report.fixtureRemovedAt) &&
      report.fixtureInsertedAt > report.fixtureRemovedAt &&
      report.creditTabBeforeFixtureInsert === "false" &&
      report.mutationCountAtMeasurement >= 5,
    creditTabMountsWithinHalfSecond: report.mountLatencyMs >= 0 && report.mountLatencyMs < 500,
    creditTabUsesChineseGameLocale: report.creditTabLabel === "公会",
    exactlyOneCreditTabAfterFurtherMutations: report.creditTabCount === 1,
    mountedPanelOpensNormally: report.panelConnected && report.panelVisibleAfterClick
  };
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.sidebarStartupAuditFailed = "false";
  document.body.dataset.sidebarStartupAuditReady = "true";
  return report;
};

window.__mwiSidebarStartupAuditReady = sidebarStartupAudit
  ? prepareSidebarStartupAudit().catch((error) => {
      const report = {
        failed: true,
        error: {
          name: String(error?.name || "Error"),
          message: String(error?.message || error || "Unknown sidebar startup audit error"),
          stack: String(error?.stack || "")
        },
        checks: { auditCompleted: false }
      };
      document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
      document.body.dataset.sidebarStartupAuditFailed = "true";
      document.body.dataset.sidebarStartupAuditReady = "true";
      return report;
    })
  : Promise.resolve(null);

const prepareSidebarResizeAudit = async () => {
  const creditTab = await waitFor(() => document.querySelector('#test-tabs [data-mwi-credit-tab="true"]'), 6000);
  creditTab.click();
  const root = await waitFor(() => {
    const candidate = document.getElementById("mwi-credit-optimizer");
    return candidate && !candidate.hidden ? candidate : null;
  }, 6000);
  const wrapper = document.getElementById("test-sidebar-wrapper");
  const gutter = document.getElementById("test-sidebar-resize-gutter");
  const initialWrapperRect = elementRect(wrapper);
  const initialGutterRect = elementRect(gutter);
  const initialGutterStyle = getComputedStyle(gutter);
  const initialCenter = {
    x: initialGutterRect.left + initialGutterRect.width / 2,
    y: initialGutterRect.top + initialGutterRect.height / 2
  };
  const initialHit = document.elementFromPoint(initialCenter.x, initialCenter.y);
  const pointerId = 91;
  dispatchAuditPointer(gutter, "pointerdown", {
    pointerId,
    pointerType: "mouse",
    isPrimary: true,
    button: 0,
    buttons: 1,
    clientX: initialCenter.x,
    clientY: initialCenter.y
  });
  dispatchAuditPointer(window, "pointermove", {
    pointerId,
    pointerType: "mouse",
    isPrimary: true,
    button: -1,
    buttons: 1,
    clientX: initialCenter.x - 64,
    clientY: initialCenter.y
  });
  dispatchAuditPointer(window, "pointerup", {
    pointerId,
    pointerType: "mouse",
    isPrimary: true,
    button: 0,
    buttons: 0,
    clientX: initialCenter.x - 64,
    clientY: initialCenter.y
  });
  await new Promise((resolve) => {
    setTimeout(resolve, 240);
  });

  const finalWrapperRect = elementRect(wrapper);
  const finalGutterRect = elementRect(gutter);
  const finalCenter = {
    x: finalGutterRect.left + finalGutterRect.width / 2,
    y: finalGutterRect.top + finalGutterRect.height / 2
  };
  const finalHit = document.elementFromPoint(finalCenter.x, finalCenter.y);
  const report = {
    requestedSidebarWidth: Number(searchParams.get("sidebarWidth")) || null,
    initial: {
      wrapper: initialWrapperRect,
      gutter: initialGutterRect,
      gutterCursor: initialGutterStyle.cursor,
      gutterZIndex: initialGutterStyle.zIndex,
      overlapWithSidebar: initialGutterRect.right - initialWrapperRect.left,
      centerHit: {
        id: initialHit?.id || "",
        className: String(initialHit?.className || "")
      }
    },
    final: {
      wrapper: finalWrapperRect,
      gutter: finalGutterRect,
      centerHit: {
        id: finalHit?.id || "",
        className: String(finalHit?.className || "")
      },
      widthDelta: finalWrapperRect.width - initialWrapperRect.width,
      rootOverflow: Math.max(0, root.scrollWidth - root.clientWidth)
    }
  };
  report.checks = {
    nativeGutterFixtureMatchesContract:
      Math.abs(initialGutterRect.width - 10) <= 0.5 &&
      Math.abs(report.initial.overlapWithSidebar - 5) <= 0.5 &&
      report.initial.gutterCursor === "col-resize" &&
      report.initial.gutterZIndex === "1",
    gutterCenterWinsHitTesting: initialHit === gutter,
    pointerDragChangesSidebarWidth: report.final.widthDelta >= 60,
    gutterRemainsReachableAfterResize: finalHit === gutter,
    pluginHasNoHorizontalOverflow: report.final.rootOverflow === 0
  };
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.sidebarResizeAuditFailed = "false";
  document.body.dataset.sidebarResizeAuditReady = "true";
  return report;
};

window.__mwiSidebarResizeAuditReady = sidebarResizeAudit
  ? prepareSidebarResizeAudit().catch((error) => {
      const report = {
        failed: true,
        error: {
          name: String(error?.name || "Error"),
          message: String(error?.message || error || "Unknown sidebar resize audit error"),
          stack: String(error?.stack || "")
        },
        checks: { auditCompleted: false }
      };
      document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
      document.body.dataset.sidebarResizeAuditFailed = "true";
      document.body.dataset.sidebarResizeAuditReady = "true";
      return report;
    })
  : Promise.resolve(null);
