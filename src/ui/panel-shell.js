(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditPanelShell = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const NUMBER_STEP_REPEAT_DELAY_MS = 450;
  const NUMBER_STEP_REPEAT_INTERVAL_MS = 90;

  function createPanelShell(dependencies) {
    const {
      state,
      document,
      stylesApi,
      sortableApi,
      t,
      escapeHtml,
      PANEL_VIEWS,
      DEFAULT_PANEL_ORDER,
      CREDIT_TYPES,
      FALLBACK_INSTALL_URL,
      priceReference,
      normalizePanelView,
      persistPluginUiState,
      normalizeSidebarDisplayName,
      checkPluginUpdate,
      refreshPanel,
      refreshGuildUpgrade,
      refreshGuildConstruction,
      refreshTrialHistory,
      bindTrialHistory,
      refreshGuildExchangeAdvisor,
      renderSettingsMarkup,
      refreshSettings,
      renderGuildTokenCreditPlanToggle,
      renderGuildTokenBudgetControl,
      updateGuildTokenCreditPlanButton,
      setGuildTokenBudget,
      setShrineGuideEnabled,
      triggerShrineStep = () => false,
      resetShrineStep = () => false,
      guildBuffEntries,
      currentGuildBuffLevel,
      applyGuildShrineTargets,
      addGuildUpgradePlan,
      clearGuildUpgradePlans,
      removeGuildUpgradePlan,
      guildTokenCreditSelectionState,
      guildBuildingDefinitions,
      addGuildBuildingPlan,
      setGuildBuildingTarget,
      removeGuildBuildingPlan,
      moveGuildBuildingPlan,
      reorderGuildBuildingPlan,
      setGuildBuildingPickerOpen,
      toggleGuildBuildingSteps,
      clearGuildBuildingPlans,
      undoClearGuildBuildingPlans,
      hasGuildBuildingClearUndo,
      applyGuildBuildingFilters,
      refreshGuildConstructionBudgetPreview,
      copyGuildConstructionPlan,
      exportGuildConstructionCsv,
      exportGuildPointHistoryCsv,
      constructionView,
      resetGuildPointHistory,
      persistGuildBuildingPlannerState,
      setPriceReference,
      openGuildCreditExchange,
      openMarketplaceForItem
    } = dependencies;
    const sortableControllers = [];
    const numberStepperCleanups = [];
    const creditTypeSet = new Set(CREDIT_TYPES.map(([hrid]) => hrid));

    function refreshPriceSensitiveViews(panel) {
      if (state.activeView === "upgrade") {
        refreshGuildUpgrade(panel);
      } else {
        if (state.activeView === "credit") refreshPanel(panel);
        if (state.shrineGuideEnabled) refreshGuildUpgrade(panel);
      }
    }

    const panelViewLabels = {
      upgrade: "shrineUpgrade",
      credit: "creditValue",
      construction: "guildConstruction",
      trials: "trialHistory"
    };

    function panelViewEnabled(view) {
      if (view === "construction") return state.showConstructionView === true;
      if (view === "trials") return state.showTrialHistoryView === true;
      return true;
    }

    function normalizedPanelOrder() {
      state.panelOrder = sortableApi.normalizeOrder(state.panelOrder, PANEL_VIEWS, DEFAULT_PANEL_ORDER);
      return state.panelOrder;
    }

    function visiblePanelOrder() {
      return normalizedPanelOrder().filter(panelViewEnabled);
    }

    function nearestVisiblePanelView(view) {
      const order = normalizedPanelOrder();
      const index = order.indexOf(view);
      for (let distance = 1; distance < order.length; distance += 1) {
        const after = order[index + distance];
        if (after && panelViewEnabled(after)) return after;
        const before = order[index - distance];
        if (before && panelViewEnabled(before)) return before;
      }
      return visiblePanelOrder()[0] || "credit";
    }

    function renderPanelTabs() {
      return normalizedPanelOrder()
        .map(
          (view) =>
            `<span class="mwi-view-tab-item" data-sort-key="${view}"${panelViewEnabled(view) ? "" : " hidden"}><button id="mwi-view-tab-${view}" class="mwi-view-tab${state.activeView === view ? " mwi-view-tab-active" : ""}" data-role="view-${view}" role="tab" aria-controls="mwi-view-panel-${view}" aria-selected="${String(state.activeView === view)}" tabindex="${state.activeView === view ? "0" : "-1"}" type="button">${escapeHtml(t(panelViewLabels[view]))}</button></span>`
        )
        .join("");
    }

    function reorderPanelView(panel, view, targetIndex) {
      const visibleOrder = visiblePanelOrder();
      const nextOrder = sortableApi.reorderVisibleByIndex(state.panelOrder, visibleOrder, view, targetIndex);
      if (nextOrder.every((candidate, index) => candidate === state.panelOrder[index])) return false;
      state.panelOrder = nextOrder;
      const tabList = panel.querySelector(".mwi-view-tabs");
      for (const candidate of state.panelOrder) {
        const item = tabList.querySelector(`[data-sort-key="${candidate}"]`);
        if (item) tabList.append(item);
      }
      persistPluginUiState();
      return true;
    }

    function syncPanelViewVisibility(panel) {
      for (const candidate of PANEL_VIEWS) {
        const enabled = panelViewEnabled(candidate);
        const item = panel.querySelector(`.mwi-view-tab-item[data-sort-key="${candidate}"]`);
        const tab = panel.querySelector(`[data-role="view-${candidate}"]`);
        const content = panel.querySelector(`[data-role="${candidate}-view"]`);
        if (item) item.hidden = !enabled;
        if (!enabled && tab) {
          tab.setAttribute("aria-selected", "false");
          tab.setAttribute("tabindex", "-1");
          tab.classList.remove("mwi-view-tab-active");
        }
        if (!enabled && content) content.hidden = true;
      }
    }

    function findConstructionControl(panel, target) {
      if (!target || !target.role) return null;
      return Array.from(panel.querySelectorAll(`[data-role="${target.role}"]`)).find((element) => {
        if (target.buildingHrid && element.dataset.buildingHrid !== target.buildingHrid) return false;
        if (target.direction !== undefined && element.dataset.direction !== String(target.direction)) return false;
        if (target.delta !== undefined && element.dataset.delta !== String(target.delta)) return false;
        if (target.weekStartAt !== undefined && element.dataset.weekStartAt !== String(target.weekStartAt))
          return false;
        return !element.disabled && !element.hidden && !element.closest("[hidden]");
      });
    }

    function focusConstructionControl(panel, target, reveal = true) {
      const control = findConstructionControl(panel, target);
      if (!control) return false;
      try {
        control.focus({ preventScroll: true });
      } catch (_) {
        control.focus();
      }
      if (reveal && typeof control.scrollIntoView === "function") {
        control.scrollIntoView({ block: "nearest", inline: "nearest" });
        const controlRect = control.getBoundingClientRect();
        const panelRect = panel.getBoundingClientRect();
        const viewportHeight = document.defaultView ? document.defaultView.innerHeight : panelRect.bottom;
        const visibleTop = Math.max(0, panelRect.top);
        const visibleBottom = Math.min(viewportHeight, panelRect.bottom);
        if (controlRect.top < visibleTop) panel.scrollTop += controlRect.top - visibleTop;
        else if (controlRect.bottom > visibleBottom) panel.scrollTop += controlRect.bottom - visibleBottom;
      }
      return true;
    }

    function refreshConstructionAndFocus(panel, target, fallbackTarget = null) {
      refreshGuildConstruction(panel);
      return focusConstructionControl(panel, target) || focusConstructionControl(panel, fallbackTarget);
    }

    function setGuildPointBudgetValidity(panel, input, valid) {
      const error = panel.querySelector("#mwi-guild-point-budget-error");
      if (valid) input.removeAttribute("aria-invalid");
      else input.setAttribute("aria-invalid", "true");
      if (error) error.hidden = valid;
    }

    function guildPointBudgetInputValue(input) {
      const raw = input.value.trim();
      if (raw === "") return { valid: true, value: null };
      const value = Number(raw);
      return Number.isSafeInteger(value) && value >= 0
        ? { valid: true, value }
        : { valid: false, value: state.manualGuildPoints };
    }

    function clearConstructionNotice(panel) {
      state.buildingPlanNotice = "";
      const status = panel.querySelector('[data-role="construction-status"]');
      const statusText = status && status.querySelector('[data-role="construction-status-text"]');
      if (statusText) statusText.textContent = "";
      if (status) status.hidden = !hasGuildBuildingClearUndo();
    }

    function setPanelView(panel, view, { preserveSettings = false } = {}) {
      const selectedView = normalizePanelView(view);
      if (!panelViewEnabled(selectedView)) return false;
      if (!preserveSettings) state.settingsOpen = false;
      panel.dataset.activeView = selectedView;
      state.activeView = selectedView;
      const persisted = persistPluginUiState();
      syncSettingsPage(panel);
      if (selectedView === "upgrade") refreshGuildUpgrade(panel);
      else if (selectedView === "construction") refreshGuildConstruction(panel);
      else if (selectedView === "trials") refreshTrialHistory(panel);
      else refreshPanel(panel);
      const selectedTab = panel.querySelector(`[data-role="view-${selectedView}"]`);
      const tabList = panel.querySelector(".mwi-view-tabs");
      if (selectedTab && tabList) {
        const tabRect = selectedTab.getBoundingClientRect();
        const listRect = tabList.getBoundingClientRect();
        if (tabRect.left < listRect.left) tabList.scrollLeft += tabRect.left - listRect.left;
        else if (tabRect.right > listRect.right) tabList.scrollLeft += tabRect.right - listRect.right;
      }
      return persisted;
    }

    function setSettingsStatus(panel, key) {
      const status = panel.querySelector('[data-role="settings-status"]');
      if (status) {
        status.textContent = key ? t(key) : "";
        status.dataset.error = String(key === "settingsSaveFailed");
      }
    }

    function syncSettingsPage(panel) {
      panel.dataset.settingsOpen = String(state.settingsOpen);
      const trigger = panel.querySelector('[data-role="toggle-settings"]');
      const settings = panel.querySelector('[data-role="settings-panel"]');
      if (settings) settings.hidden = !state.settingsOpen;
      if (trigger) {
        trigger.setAttribute("aria-expanded", String(state.settingsOpen));
        const label = t(state.settingsOpen ? "closeInterfaceSettings" : "openInterfaceSettings");
        trigger.setAttribute("aria-label", label);
        trigger.setAttribute("title", label);
      }
      trigger?.setAttribute("aria-current", state.settingsOpen ? "page" : "false");
      for (const candidate of PANEL_VIEWS) {
        const active = candidate === state.activeView && !state.settingsOpen;
        const content = panel.querySelector(`[data-role="${candidate}-view"]`);
        const tab = panel.querySelector(`[data-role="view-${candidate}"]`);
        if (content) content.hidden = !active;
        if (tab) {
          tab.setAttribute("aria-selected", String(active));
          tab.setAttribute("tabindex", candidate === state.activeView ? "0" : "-1");
          tab.classList.toggle("mwi-view-tab-active", active);
        }
      }
    }

    function setSettingsOpen(panel, open, { restoreFocus = false } = {}) {
      state.settingsOpen = Boolean(open);
      persistPluginUiState();
      syncSettingsPage(panel);
      const trigger = panel.querySelector('[data-role="toggle-settings"]');
      if (state.settingsOpen) {
        const refreshedSettings = refreshSettings(panel);
        const firstControl =
          refreshedSettings &&
          (refreshedSettings.querySelector('[data-role="settings-shrine-autofill"]') ||
            refreshedSettings.querySelector('[data-role="settings-show-construction"]') ||
            refreshedSettings);
        if (firstControl) {
          try {
            firstControl.focus({ preventScroll: true });
          } catch (_) {
            firstControl.focus();
          }
          if (typeof firstControl.scrollIntoView === "function")
            firstControl.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      }
      if (restoreFocus && trigger) trigger.focus();
    }

    function setOptionalViewVisibility(panel, view, visible) {
      const construction = view === "construction";
      const stateKey = construction ? "showConstructionView" : "showTrialHistoryView";
      const statusPrefix = construction ? "constructionView" : "trialHistoryView";
      state[stateKey] = Boolean(visible);
      if (!state[stateKey] && state.activeView === view) {
        setPanelView(panel, nearestVisiblePanelView(view), { preserveSettings: true });
      }
      syncPanelViewVisibility(panel);
      const persisted = persistPluginUiState();
      setSettingsStatus(
        panel,
        persisted === false ? "settingsSaveFailed" : `${statusPrefix}${visible ? "Shown" : "Hidden"}`
      );
    }

    function updatePriceReferenceButtons(panel) {
      for (const button of panel.querySelectorAll('[data-role="price-reference"]')) {
        const active = button.dataset.priceReference === state.priceReference;
        button.dataset.active = String(active);
        button.setAttribute("aria-pressed", String(active));
      }
    }

    function maxItemUnitPriceMillionsValue() {
      return Number.isSafeInteger(state.maxConversionItemUnitPrice) && state.maxConversionItemUnitPrice > 0
        ? String(state.maxConversionItemUnitPrice / 1_000_000)
        : "";
    }

    function setMaxItemUnitPriceError(panel, key = "") {
      const input = panel.querySelector('[data-role="max-item-unit-price-millions"]');
      const error = panel.querySelector('[data-role="max-item-unit-price-error"]');
      if (!input || !error) return;
      const hasError = Boolean(key);
      input.setAttribute("aria-invalid", String(hasError));
      error.hidden = !hasError;
      error.textContent = hasError ? t(key) : "";
    }

    function parseMaxItemUnitPrice(input) {
      const rawValue = String(input.value || "").trim();
      if (!rawValue) return { valid: true, value: null };
      const millions = Number(rawValue);
      const coins = Math.round(millions * 1_000_000);
      return !Number.isFinite(millions) || millions <= 0 || !Number.isSafeInteger(coins) || coins <= 0
        ? { valid: false, value: null }
        : { valid: true, value: coins };
    }

    function applyMaxItemUnitPrice(panel, input) {
      const parsed = parseMaxItemUnitPrice(input);
      if (!parsed.valid) {
        setMaxItemUnitPriceError(panel, "maxItemUnitPriceInvalid");
        return false;
      }
      const nextValue = parsed.value;
      state.maxConversionItemUnitPrice = nextValue;
      const persisted = persistPluginUiState();
      setMaxItemUnitPriceError(panel, persisted === false ? "maxItemUnitPriceSaveFailed" : "");
      refreshPriceSensitiveViews(panel);
      refreshGuildExchangeAdvisor(true);
      return true;
    }

    function numberInputForStepButton(panel, button) {
      const inputRole = button.dataset.inputRole;
      const input = button.closest(".mwi-number-stepper")?.querySelector("input[data-role]");
      return input && input.dataset.role === inputRole && panel.contains(input) ? input : null;
    }

    function dispatchNumberInputChange(input) {
      const EventConstructor = input.ownerDocument.defaultView.Event;
      input.dispatchEvent(new EventConstructor("change", { bubbles: true }));
    }

    function adjustNumberInput(panel, button, { commit = true } = {}) {
      const input = numberInputForStepButton(panel, button);
      const direction = Number(button.dataset.direction);
      const step = Number(input && input.step);
      if (!input || (direction !== -1 && direction !== 1) || !Number.isFinite(step) || step <= 0) return false;

      const rawValue = String(input.value || "").trim();
      const min = input.min === "" ? null : Number(input.min);
      const max = input.max === "" ? null : Number(input.max);
      if (!rawValue) {
        if (direction < 0) return false;
        input.value = String(min !== null && Number.isFinite(min) ? min : step);
      } else {
        const current = Number(rawValue);
        if (!Number.isFinite(current)) return false;
        let next = current + direction * step;
        if (min !== null && Number.isFinite(min)) next = Math.max(min, next);
        if (max !== null && Number.isFinite(max)) next = Math.min(max, next);
        if (next === current) return false;
        input.value = String(next);
      }

      const EventConstructor = input.ownerDocument.defaultView.Event;
      input.dispatchEvent(new EventConstructor("input", { bubbles: true }));
      if (commit) dispatchNumberInputChange(input);
      return true;
    }

    function bindNumberStepperControls(panel) {
      const controls = panel;
      const view = document.defaultView;
      let activeButton = null;
      let activeInput = null;
      let activePointerId = null;
      let adjusted = false;
      let repeatDelayTimer = null;
      let repeatIntervalTimer = null;

      function clearRepeatTimers() {
        if (repeatDelayTimer !== null) view.clearTimeout(repeatDelayTimer);
        if (repeatIntervalTimer !== null) view.clearInterval(repeatIntervalTimer);
        repeatDelayTimer = null;
        repeatIntervalTimer = null;
      }

      function finishNumberStep(event = null, { commit = true } = {}) {
        if (event && activePointerId !== null && event.pointerId !== activePointerId) return;
        clearRepeatTimers();
        const input = activeInput;
        const shouldCommit = commit && adjusted && input;
        if (activeButton) delete activeButton.dataset.pressed;
        activeButton = null;
        activeInput = null;
        activePointerId = null;
        adjusted = false;
        if (shouldCommit) dispatchNumberInputChange(input);
      }

      function finishPointerStep(event) {
        if (!activeButton || (activePointerId !== null && event.pointerId !== activePointerId)) return;
        finishNumberStep(event);
      }

      function finishBlurredStep() {
        finishNumberStep();
      }

      controls.addEventListener("pointerdown", (event) => {
        const button = event.target.closest('[data-role="number-step"]');
        if (!button || button.disabled || event.button !== 0 || event.isPrimary === false) return;
        finishNumberStep();
        event.preventDefault();
        activeButton = button;
        activeInput = numberInputForStepButton(panel, button);
        activePointerId = event.pointerId;
        button.dataset.pressed = "true";
        try {
          button.focus({ preventScroll: true });
        } catch (_) {
          button.focus();
        }
        try {
          button.setPointerCapture(event.pointerId);
        } catch (_) {
          // Synthetic events and older browsers can reject pointer capture; local listeners still handle release.
        }
        adjusted = adjustNumberInput(panel, button, { commit: false });
        repeatDelayTimer = view.setTimeout(() => {
          repeatDelayTimer = null;
          repeatIntervalTimer = view.setInterval(() => {
            adjusted = adjustNumberInput(panel, button, { commit: false }) || adjusted;
          }, NUMBER_STEP_REPEAT_INTERVAL_MS);
        }, NUMBER_STEP_REPEAT_DELAY_MS);
      });

      controls.addEventListener("lostpointercapture", finishPointerStep);
      controls.addEventListener("contextmenu", (event) => {
        if (event.target.closest('[data-role="number-step"]')) event.preventDefault();
      });
      controls.addEventListener("click", (event) => {
        const button = event.target.closest('[data-role="number-step"]');
        if (!button || event.detail !== 0) return;
        adjustNumberInput(panel, button);
      });
      view.addEventListener("pointerup", finishPointerStep, true);
      view.addEventListener("pointercancel", finishPointerStep, true);
      view.addEventListener("blur", finishBlurredStep);

      return () => {
        finishNumberStep();
        view.removeEventListener("pointerup", finishPointerStep, true);
        view.removeEventListener("pointercancel", finishPointerStep, true);
        view.removeEventListener("blur", finishBlurredStep);
      };
    }

    function ensurePanelStyles() {
      const styleId = "mwi-credit-optimizer-style";
      const existing = document.getElementById && document.getElementById(styleId);
      if (existing) {
        if (existing.textContent !== stylesApi.PANEL_STYLES) existing.textContent = stylesApi.PANEL_STYLES;
        return true;
      }
      const target = document.head || document.documentElement;
      if (!target || typeof document.createElement !== "function" || typeof target.appendChild !== "function")
        return false;
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = stylesApi.PANEL_STYLES;
      target.appendChild(style);
      return true;
    }

    function createPanel() {
      const savedActiveView = state.activeView;
      normalizedPanelOrder();
      if (!panelViewEnabled(state.activeView)) state.activeView = nearestVisiblePanelView(state.activeView);
      const hasSharedStyle = ensurePanelStyles();
      const panel = document.createElement("section");
      panel.id = "mwi-credit-optimizer";
      panel.dataset.activeView = state.activeView;
      panel.innerHTML = `
        ${hasSharedStyle ? "" : `<style>${stylesApi.PANEL_STYLES}</style>`}
        <h3>${escapeHtml(t("panelTitle"))}</h3>
        <div class="mwi-plugin-version" data-role="version-status" aria-live="polite"></div>
        <div class="mwi-view-tabs-shell">
          <div class="mwi-view-tabs" role="tablist" aria-label="${escapeHtml(t("panelViewOrder"))}">${renderPanelTabs()}</div>
          <button class="mwi-settings-trigger" data-role="toggle-settings" type="button" aria-expanded="${String(state.settingsOpen)}" aria-controls="mwi-settings-panel" aria-label="${escapeHtml(t(state.settingsOpen ? "closeInterfaceSettings" : "openInterfaceSettings"))}" title="${escapeHtml(t(state.settingsOpen ? "closeInterfaceSettings" : "openInterfaceSettings"))}">${escapeHtml(t("interfaceSettings"))}</button>
        </div>
        <div class="mwi-status" data-role="credit-navigation-status" role="status" hidden></div>
        ${renderSettingsMarkup()}
        <div id="mwi-view-panel-credit" data-role="credit-view" role="tabpanel" aria-labelledby="mwi-view-tab-credit"${state.activeView === "credit" ? "" : " hidden"}>
          <div class="mwi-controls">
            <div class="mwi-number-field"><label for="mwi-target-credit">${escapeHtml(t("targetCredits"))}</label><span class="mwi-number-stepper mwi-target-credit-stepper"><input id="mwi-target-credit" data-role="target" type="number" min="1" step="100" inputmode="numeric" value="${state.targetCredit}"><span class="mwi-stepper-buttons"><button class="mwi-stepper-button mwi-stepper-up" data-role="number-step" data-input-role="target" data-direction="1" type="button" aria-label="${escapeHtml(t("increaseTargetCredits"))}" title="${escapeHtml(t("increaseTargetCredits"))}"><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M2 8 8 2l6 6"></path></svg></button><button class="mwi-stepper-button mwi-stepper-down" data-role="number-step" data-input-role="target" data-direction="-1" type="button" aria-label="${escapeHtml(t("decreaseTargetCredits"))}" title="${escapeHtml(t("decreaseTargetCredits"))}"><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M2 2l6 6 6-6"></path></svg></button></span></span></div>
            <div class="mwi-price-reference" role="group" aria-label="${escapeHtml(t("marketReference"))}"><span class="mwi-price-reference-label">${escapeHtml(t("priceReference"))}</span><button data-role="price-reference" data-price-reference="a" type="button">${escapeHtml(priceReference("a").label)}</button><button data-role="price-reference" data-price-reference="b" type="button">${escapeHtml(priceReference("b").label)}</button></div>
            <button data-role="refresh" type="button">${escapeHtml(t("refreshEstimate"))}</button>
            <div class="mwi-price-limit-control">
              <div class="mwi-price-limit"><span>${escapeHtml(t("maxItemUnitPricePrefix"))}</span><span class="mwi-number-stepper mwi-price-limit-stepper"><input data-role="max-item-unit-price-millions" type="number" min="10" step="10" inputmode="decimal" value="${escapeHtml(maxItemUnitPriceMillionsValue())}" placeholder="${escapeHtml(t("maxItemUnitPricePlaceholder"))}" aria-label="${escapeHtml(t("maxItemUnitPriceInput"))}" aria-describedby="mwi-max-item-unit-price-error" aria-invalid="false"><span class="mwi-stepper-buttons"><button class="mwi-stepper-button mwi-stepper-up" data-role="number-step" data-input-role="max-item-unit-price-millions" data-direction="1" type="button" aria-label="${escapeHtml(t("increaseMaxItemUnitPrice"))}" title="${escapeHtml(t("increaseMaxItemUnitPrice"))}"><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M2 8 8 2l6 6"></path></svg></button><button class="mwi-stepper-button mwi-stepper-down" data-role="number-step" data-input-role="max-item-unit-price-millions" data-direction="-1" type="button" aria-label="${escapeHtml(t("decreaseMaxItemUnitPrice"))}" title="${escapeHtml(t("decreaseMaxItemUnitPrice"))}"><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M2 2l6 6 6-6"></path></svg></button></span></span><span>${escapeHtml(t("maxItemUnitPriceSuffix"))}</span></div>
              <small id="mwi-max-item-unit-price-error" class="mwi-price-limit-error" data-role="max-item-unit-price-error" role="status" aria-live="polite" hidden></small>
            </div>
          </div>
          <div class="mwi-status" data-role="status">${escapeHtml(t("waitingExchangeRules"))}</div>
          <div data-role="results"></div>
        </div>
        <div id="mwi-view-panel-upgrade" data-role="upgrade-view" role="tabpanel" aria-labelledby="mwi-view-tab-upgrade"${state.activeView === "upgrade" ? "" : " hidden"}>
          <section class="mwi-upgrade-planner" aria-label="${escapeHtml(t("guildShrineBatchPlan"))}">
            <div class="mwi-upgrade-preset">
              <div class="mwi-upgrade-preset-copy"><strong>${escapeHtml(t("guildShrineBatchPlan"))}</strong><small data-role="guild-shrine-target-status" role="status" aria-live="polite">${escapeHtml(t("shrineLevelsReading"))}</small></div>
              <div class="mwi-upgrade-preset-buttons"><button data-role="set-guild-shrine-target" data-domain="life" type="button">${escapeHtml(t("setGuildLifeTarget"))}</button><button data-role="set-guild-shrine-target" data-domain="combat" type="button">${escapeHtml(t("setGuildCombatTarget"))}</button></div>
            </div>
            <div class="mwi-upgrade-plan-list" data-role="upgrade-plan-list"></div>
            <div class="mwi-upgrade-actions"><small data-role="upgrade-plan-count">${escapeHtml(t("selectedUpgradePlanCount", { count: "0" }))}</small><span><button data-role="add-upgrade-plan" type="button">＋ ${escapeHtml(t("addShrine"))}</button><button class="mwi-clear-upgrade-plans" data-role="clear-upgrade-plans" type="button">${escapeHtml(t("clearAll"))}</button></span></div>
          </section>
          <section class="mwi-shrine-guide-route" data-role="shrine-guide-route" data-active="${String(state.shrineGuideEnabled)}" data-status="inactive" aria-live="polite">
            <button class="mwi-shrine-guide-toggle" data-role="toggle-shrine-guide" type="button" aria-pressed="${String(state.shrineGuideEnabled)}"><span class="mwi-shrine-guide-beacon" aria-hidden="true"></span><span>${escapeHtml(state.shrineGuideEnabled ? t("guideDisable") : t("guideEnable"))}</span></button>
            <span class="mwi-shrine-guide-copy"><strong data-role="shrine-guide-title">${escapeHtml(t("guideReady"))}</strong><small data-role="shrine-guide-detail"></small></span>
            <div class="mwi-shrine-stepper" data-role="shrine-stepper" hidden>
              <div class="mwi-shrine-stepper-row">
                <button class="mwi-shrine-step-btn" data-role="shrine-stepper-action" type="button" disabled>${escapeHtml(t("shrineStepIdle"))}</button>
                <button class="mwi-shrine-step-reset" data-role="shrine-stepper-reset" type="button" hidden>${escapeHtml(t("shrineStepReset"))}</button>
              </div>
              <small class="mwi-shrine-stepper-hint" data-role="shrine-stepper-hint" role="status" aria-live="polite"></small>
            </div>
          </section>
          ${renderGuildTokenBudgetControl()}
          ${renderGuildTokenCreditPlanToggle()}
          <div class="mwi-status" data-role="upgrade-status">${escapeHtml(t("waitingUpgradeRules"))}</div>
          <div data-role="upgrade-results"></div>
          <div data-role="upgrade-token-values"></div>
        </div>
        <div id="mwi-view-panel-construction" data-role="construction-view" role="tabpanel" aria-labelledby="mwi-view-tab-construction"${state.activeView === "construction" ? "" : " hidden"}>
          <div class="mwi-status mwi-construction-status" data-role="construction-status" hidden><span data-role="construction-status-text" role="status" aria-live="polite" aria-atomic="true"></span><button data-role="undo-clear-building-plans" type="button" hidden>${escapeHtml(t("undoClearBuildingPlans"))}</button></div>
          <div data-role="construction-results"></div>
        </div>
        <div id="mwi-view-panel-trials" data-role="trials-view" role="tabpanel" aria-labelledby="mwi-view-tab-trials"${state.activeView === "trials" ? "" : " hidden"}></div>
        <footer class="mwi-plugin-footer">${escapeHtml(t("author"))}<br>${escapeHtml(t("support"))}<br><a href="${escapeHtml(FALLBACK_INSTALL_URL)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t("fallbackInstaller"))}</a></footer>`;
      panel.querySelector('[data-role="refresh"]').addEventListener("click", () => refreshPanel(panel, true));
      const numberStepperCleanup = bindNumberStepperControls(panel);
      panel.__mwiNumberStepperCleanup = numberStepperCleanup;
      numberStepperCleanups.push(numberStepperCleanup);
      panel.querySelector('[data-role="target"]').addEventListener("change", (event) => {
        const target = Number(event.target.value);
        if (Number.isSafeInteger(target) && target > 0) state.targetCredit = target;
        else event.target.value = String(state.targetCredit);
        persistPluginUiState();
        refreshPanel(panel);
      });
      const maxItemUnitPriceInput = panel.querySelector('[data-role="max-item-unit-price-millions"]');
      maxItemUnitPriceInput.addEventListener("input", (event) => {
        setMaxItemUnitPriceError(panel, parseMaxItemUnitPrice(event.target).valid ? "" : "maxItemUnitPriceInvalid");
      });
      maxItemUnitPriceInput.addEventListener("change", (event) => {
        applyMaxItemUnitPrice(panel, event.target);
      });
      maxItemUnitPriceInput.addEventListener("blur", (event) => {
        const inputValue = String(event.target.value || "").trim();
        if (inputValue === maxItemUnitPriceMillionsValue() && event.target.getAttribute("aria-invalid") !== "true")
          return;
        applyMaxItemUnitPrice(panel, event.target);
      });
      panel.addEventListener(
        "toggle",
        (event) => {
          if (!event.target.isConnected) return;
          if (event.target.matches("[data-settings-help-topic]")) {
            const topics = new Set(state.openHelpTopics || []);
            const key = event.target.dataset.settingsHelpTopic;
            if (event.target.open) topics.add(key);
            else topics.delete(key);
            state.openHelpTopics = [...topics];
            persistPluginUiState();
          }
          if (event.target.matches("[data-shrine-steps]")) {
            const id = event.target.closest("[data-plan-id]")?.dataset.planId;
            const plan = state.upgradePlans.find((entry) => entry.id === id);
            if (plan && plan.stepsExpanded !== event.target.open) {
              plan.stepsExpanded = event.target.open;
              persistPluginUiState();
            }
          }
        },
        true
      );
      const settingsTrigger = panel.querySelector('[data-role="toggle-settings"]');
      const settingsPanel = panel.querySelector('[data-role="settings-panel"]');
      settingsTrigger.addEventListener("click", () => setSettingsOpen(panel, !state.settingsOpen));
      settingsPanel.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || !state.settingsOpen) return;
        event.preventDefault();
        event.stopPropagation();
        setSettingsOpen(panel, false, { restoreFocus: true });
      });
      function saveSidebarName(reset = false) {
        const input = settingsPanel.querySelector('[data-role="settings-sidebar-name"]');
        state.sidebarDisplayName = normalizeSidebarDisplayName(reset ? "" : input.value);
        if (state.creditTab) state.creditTab.textContent = state.sidebarDisplayName || t("sidebarCredit");
        const persisted = persistPluginUiState();
        input.value = state.sidebarDisplayName;
        setSettingsStatus(panel, persisted === false ? "settingsSaveFailed" : "settingsSaved");
      }
      settingsPanel.addEventListener("submit", (event) => {
        if (!event.target.matches('[data-role="settings-sidebar-name-form"]')) return;
        event.preventDefault();
        saveSidebarName();
      });
      settingsPanel.addEventListener("click", (event) => {
        if (event.target.closest('[data-role="settings-sidebar-name-reset"]')) saveSidebarName(true);
      });
      settingsPanel.addEventListener("change", (event) => {
        if (event.target.matches('[data-role="settings-shrine-autofill"]')) {
          const guildBuffHrid = event.target.dataset.guildBuffHrid;
          if (!guildBuffEntries().some((entry) => entry.hrid === guildBuffHrid)) return;
          if (event.target.checked) state.guildShrineAutofillExcludedBuffHrids.delete(guildBuffHrid);
          else state.guildShrineAutofillExcludedBuffHrids.add(guildBuffHrid);
          const persisted = persistPluginUiState();
          setSettingsStatus(panel, persisted === false ? "settingsSaveFailed" : "settingsSaved");
          if (state.activeView === "upgrade") refreshGuildUpgrade(panel);
          return;
        }
        if (event.target.matches('[data-role="settings-show-construction"]')) {
          setOptionalViewVisibility(panel, "construction", event.target.checked);
        }
        if (event.target.matches('[data-role="settings-show-trials"]')) {
          setOptionalViewVisibility(panel, "trials", event.target.checked);
        }
      });
      panel.querySelector(".mwi-price-reference").addEventListener("click", (event) => {
        const button = event.target.closest('[data-role="price-reference"]');
        if (!button || button.dataset.priceReference === state.priceReference) return;
        setPriceReference(button.dataset.priceReference);
        updatePriceReferenceButtons(panel);
        refreshPriceSensitiveViews(panel);
        refreshGuildExchangeAdvisor();
      });
      updatePriceReferenceButtons(panel);
      panel.querySelector('[data-role="results"]').addEventListener("click", (event) => {
        const target = event.target && (event.target.nodeType === 1 ? event.target : event.target.parentElement);
        if (!target) return;
        const toggle = target.closest('[data-role="toggle-credit-section"]');
        const section = toggle && toggle.closest("[data-credit-item-hrid]");
        if (!section) return;
        const creditItemHrid = section.dataset.creditItemHrid;
        const collapsed = !state.collapsedCreditSections.has(creditItemHrid);
        if (collapsed) state.collapsedCreditSections.add(creditItemHrid);
        else state.collapsedCreditSections.delete(creditItemHrid);
        section.dataset.collapsed = String(collapsed);
        toggle.setAttribute("aria-expanded", String(!collapsed));
        const icon = toggle.querySelector(".mwi-collapse-icon");
        if (icon) icon.textContent = collapsed ? "▸" : "▾";
        const body = section.querySelector(".mwi-credit-body");
        if (body) body.hidden = collapsed;
        persistPluginUiState();
      });
      bindTrialHistory(panel);
      panel.querySelector('[data-role="view-trials"]').addEventListener("click", () => setPanelView(panel, "trials"));
      panel.querySelector('[data-role="view-credit"]').addEventListener("click", () => setPanelView(panel, "credit"));
      panel.querySelector('[data-role="view-upgrade"]').addEventListener("click", () => setPanelView(panel, "upgrade"));
      panel
        .querySelector('[data-role="view-construction"]')
        .addEventListener("click", () => setPanelView(panel, "construction"));
      panel.querySelector(".mwi-view-tabs").addEventListener("keydown", (event) => {
        if (event.altKey) return;
        const tabs = Array.from(panel.querySelectorAll(".mwi-view-tab-item:not([hidden]) .mwi-view-tab"));
        const current = event.target.closest(".mwi-view-tab");
        const index = tabs.indexOf(current);
        if (index < 0) return;
        let nextIndex = index;
        if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabs.length - 1;
        else return;
        event.preventDefault();
        tabs[nextIndex].focus();
        setPanelView(panel, tabs[nextIndex].dataset.role.replace("view-", ""));
      });
      const constructionResults = panel.querySelector('[data-role="construction-results"]');
      constructionResults.addEventListener("input", (event) => {
        if (event.target.matches('[data-role="guild-point-budget"]')) {
          const parsed = guildPointBudgetInputValue(event.target);
          setGuildPointBudgetValidity(panel, event.target, parsed.valid);
          if (!parsed.valid) return;
          state.manualGuildPoints = parsed.value;
          clearConstructionNotice(panel);
          refreshGuildConstructionBudgetPreview(panel);
          return;
        }
        if (event.target.matches('[data-role="building-search"]')) {
          state.buildingSearch = event.target.value;
          persistGuildBuildingPlannerState();
          applyGuildBuildingFilters(constructionResults);
        }
      });
      constructionResults.addEventListener("change", (event) => {
        if (event.target.matches('[data-role="guild-point-forecast-start-week"]')) {
          const valid = constructionView.setGuildPointForecastStartWeek(event.target.value);
          const error = panel.querySelector("#mwi-guild-point-start-error");
          if (error) error.hidden = valid;
          if (!valid) {
            event.target.setAttribute("aria-invalid", "true");
            return;
          }
          clearConstructionNotice(panel);
          refreshConstructionAndFocus(panel, { role: "guild-point-forecast-start-week" }, null);
          return;
        }
        if (event.target.matches('[data-role="guild-point-planning-weeks"]')) {
          const weeks = Number(event.target.value);
          state.guildPointPlanningWeeks = Number.isSafeInteger(weeks) && weeks >= 0 && weeks <= 12 ? weeks : 0;
          clearConstructionNotice(panel);
          persistGuildBuildingPlannerState();
          refreshConstructionAndFocus(panel, { role: "guild-point-planning-weeks" }, null);
          return;
        }
        if (event.target.matches('[data-role="guild-point-budget"]')) {
          const parsed = guildPointBudgetInputValue(event.target);
          setGuildPointBudgetValidity(panel, event.target, parsed.valid);
          if (!parsed.valid) return;
          const needsPreview = state.manualGuildPoints !== parsed.value;
          state.manualGuildPoints = parsed.value;
          clearConstructionNotice(panel);
          persistGuildBuildingPlannerState();
          // Input already refreshed the preview. Preserve the control receiving
          // the blur/click so committing a budget does not swallow that click.
          if (needsPreview) refreshGuildConstructionBudgetPreview(panel);
          return;
        }
        if (event.target.matches('[data-role="building-search"]')) {
          state.buildingSearch = event.target.value;
          persistGuildBuildingPlannerState();
          applyGuildBuildingFilters(constructionResults);
          return;
        }
        if (event.target.matches('[data-role="building-target"]')) {
          const buildingHrid = event.target.dataset.buildingHrid;
          setGuildBuildingTarget(guildBuildingDefinitions(), buildingHrid, Number(event.target.value));
          refreshConstructionAndFocus(panel, { role: "building-target", buildingHrid });
        }
      });
      constructionResults.addEventListener("keydown", (event) => {
        const trackedEditDialog = event.target.closest('[data-role="tracked-guild-point-edit-dialog"]');
        if (trackedEditDialog) {
          if (event.key === "Escape") {
            event.preventDefault();
            const weekStartAt = constructionView.cancelTrackedGuildPointEditWarning();
            refreshConstructionAndFocus(panel, { role: "edit-tracked-guild-point-week", weekStartAt });
            return;
          }
          if (event.key === "Tab") {
            const controls = Array.from(trackedEditDialog.querySelectorAll("button:not([disabled])"));
            if (!controls.length) return;
            const currentIndex = controls.indexOf(document.activeElement);
            const nextIndex = event.shiftKey
              ? currentIndex <= 0
                ? controls.length - 1
                : currentIndex - 1
              : currentIndex < 0 || currentIndex >= controls.length - 1
                ? 0
                : currentIndex + 1;
            event.preventDefault();
            controls[nextIndex].focus();
          }
          return;
        }
        if (event.key !== "Escape" || !event.target.closest(".mwi-building-picker-body")) return;
        event.preventDefault();
        setGuildBuildingPickerOpen(false);
        refreshConstructionAndFocus(panel, { role: "toggle-building-picker" });
      });
      constructionResults.addEventListener(
        "toggle",
        (event) => {
          if (event.target.matches(".mwi-guild-point-history"))
            constructionView.setGuildPointHistoryOpen(event.target.open);
        },
        true
      );
      constructionResults.addEventListener("click", (event) => {
        // Native toggle is queued; preserve the intended state before a refresh can replace the node.
        const disclosure = event.target.closest("summary")?.parentElement;
        if (!event.defaultPrevented && disclosure?.matches(".mwi-guild-point-history"))
          constructionView.setGuildPointHistoryOpen(!disclosure.open);
        const button = event.target.closest("button");
        if (!button) return;
        if (button.matches('[data-role="toggle-building-picker"]')) {
          const open = button.getAttribute("aria-expanded") !== "true";
          setGuildBuildingPickerOpen(open);
          refreshConstructionAndFocus(panel, { role: open ? "building-search" : "toggle-building-picker" });
          return;
        }
        if (button.matches('[data-role="building-tile"]')) {
          const buildingHrid = button.dataset.buildingHrid;
          const result = addGuildBuildingPlan(guildBuildingDefinitions(), buildingHrid);
          if (result.status === "added") {
            refreshConstructionAndFocus(panel, { role: "building-target", buildingHrid });
            return;
          }
          if (result.status === "already_planned") {
            focusConstructionControl(panel, { role: "building-target", buildingHrid });
            return;
          }
          return;
        }
        if (button.matches('[data-role="building-category"]')) {
          state.buildingCategory = button.dataset.category;
          persistGuildBuildingPlannerState();
          applyGuildBuildingFilters(constructionResults);
          return;
        }
        if (button.matches('[data-role="adjust-building-target"]')) {
          const definitions = guildBuildingDefinitions();
          const definition = definitions.find((entry) => entry.hrid === button.dataset.buildingHrid);
          if (!definition) return;
          const existing = state.buildingPlans.find((plan) => plan.buildingHrid === definition.hrid);
          if (!existing) return;
          const delta = Number(button.dataset.delta || 0);
          const targetLevel = Math.min(definition.maxLevel, existing.targetLevel + delta);
          setGuildBuildingTarget(definitions, definition.hrid, targetLevel);
          refreshConstructionAndFocus(
            panel,
            { role: "adjust-building-target", buildingHrid: definition.hrid, delta },
            { role: "building-target", buildingHrid: definition.hrid }
          );
          return;
        }
        if (button.matches('[data-role="remove-building-plan"]')) {
          const result = removeGuildBuildingPlan(guildBuildingDefinitions(), button.dataset.buildingHrid);
          if (result.status !== "removed") return;
          const neighbor = state.buildingPlans[Math.min(result.removedIndex, state.buildingPlans.length - 1)];
          refreshConstructionAndFocus(
            panel,
            neighbor
              ? { role: "building-target", buildingHrid: neighbor.buildingHrid }
              : { role: "toggle-building-picker" }
          );
          return;
        }
        if (button.matches('[data-role="move-building-plan"]')) {
          const buildingHrid = button.dataset.buildingHrid;
          if (moveGuildBuildingPlan(buildingHrid, Number(button.dataset.direction)))
            refreshConstructionAndFocus(panel, { role: "construction-drag-handle", buildingHrid });
          return;
        }
        if (button.matches('[data-role="toggle-building-steps"]')) {
          const buildingHrid = button.dataset.buildingHrid;
          const definition = guildBuildingDefinitions().find((entry) => entry.hrid === buildingHrid);
          if (!definition) return;
          const expanded = toggleGuildBuildingSteps(buildingHrid);
          const group = button.closest(".mwi-construction-group");
          const details = group && group.querySelector(".mwi-construction-group-steps");
          if (group) group.dataset.expanded = String(expanded);
          if (details) details.hidden = !expanded;
          button.setAttribute("aria-expanded", String(expanded));
          button.setAttribute(
            "aria-label",
            t(expanded ? "collapseBuildingSteps" : "expandBuildingSteps", {
              building: definition.nameKey ? t(definition.nameKey) : buildingHrid
            })
          );
          button.setAttribute("title", button.getAttribute("aria-label"));
          const icon = button.querySelector("span");
          if (icon) icon.textContent = expanded ? "▴" : "▾";
          return;
        }
        if (button.matches('[data-role="clear-building-plans"]')) {
          if (
            clearGuildBuildingPlans(() => {
              const undo = panel.querySelector('[data-role="undo-clear-building-plans"]');
              if (!undo) return;
              if (document.activeElement === undo) {
                const restored = focusConstructionControl(panel, { role: "toggle-building-picker" });
                if (!restored) panel.querySelector('[data-role="view-construction"]')?.focus();
              }
              undo.hidden = true;
            })
          )
            refreshConstructionAndFocus(panel, { role: "undo-clear-building-plans" });
          return;
        }
        if (button.matches('[data-role="copy-building-plan"]')) {
          void copyGuildConstructionPlan(panel).then(() => {
            if (state.activeView !== "construction") return;
            if (document.activeElement && document.activeElement !== document.body) return;
            focusConstructionControl(panel, { role: "copy-building-plan" });
          });
          return;
        }
        if (button.matches('[data-role="export-building-plan"]')) {
          exportGuildConstructionCsv();
          return;
        }
        if (button.matches('[data-role="export-guild-point-history"]')) {
          exportGuildPointHistoryCsv();
          return;
        }
        if (button.matches('[data-role="edit-tracked-guild-point-week"]')) {
          const weekStartAt = Number(button.dataset.weekStartAt);
          if (!constructionView.openTrackedGuildPointEditWarning(weekStartAt)) return;
          refreshConstructionAndFocus(panel, { role: "confirm-tracked-guild-point-edit", weekStartAt });
          return;
        }
        if (button.matches('[data-role="cancel-tracked-guild-point-edit"]')) {
          const weekStartAt = constructionView.cancelTrackedGuildPointEditWarning();
          refreshConstructionAndFocus(panel, { role: "edit-tracked-guild-point-week", weekStartAt });
          return;
        }
        if (button.matches('[data-role="confirm-tracked-guild-point-edit"]')) {
          const weekStartAt = constructionView.confirmTrackedGuildPointEditWarning();
          refreshConstructionAndFocus(panel, { role: "manual-guild-point-earned", weekStartAt });
          return;
        }
        if (button.matches('[data-role="save-manual-guild-point-history"]')) {
          const form = button.closest('[data-role="manual-guild-point-form"]');
          const inputs = form ? Array.from(form.querySelectorAll('[data-role="manual-guild-point-earned"]')) : [];
          const invalid = inputs.find((input) => !input.reportValidity());
          if (invalid) {
            invalid.focus();
            return;
          }
          const result = constructionView.saveManualGuildPointHistory(
            inputs.map((input) => ({
              weekStartAt: input.dataset.weekStartAt,
              earnedPoints: input.value,
              trackedOriginalPoints: input.dataset.trackedOriginalPoints
            }))
          );
          refreshConstructionAndFocus(
            panel,
            result.status === "saved"
              ? { role: "save-manual-guild-point-history" }
              : { role: "manual-guild-point-earned", weekStartAt: result.weekStartAt }
          );
          return;
        }
        if (button.matches('[data-role="reset-guild-point-history"]')) resetGuildPointHistory(panel);
      });
      panel.querySelector('[data-role="undo-clear-building-plans"]').addEventListener("click", () => {
        if (!undoClearGuildBuildingPlans()) return;
        const firstPlan = state.buildingPlans[0];
        refreshConstructionAndFocus(
          panel,
          firstPlan
            ? { role: "building-target", buildingHrid: firstPlan.buildingHrid }
            : { role: "toggle-building-picker" }
        );
      });
      panel.addEventListener("click", (event) => {
        const tokenToggle = event.target.closest('[data-role="toggle-token-values"]');
        if (tokenToggle) {
          const section = tokenToggle.closest(".mwi-token-value-section");
          const body = section?.querySelector(".mwi-token-value-body");
          if (!body) return;
          const key =
            section.dataset.tokenValuesContext === "upgrade"
              ? "guildTokenValuesUpgradeCollapsed"
              : "guildTokenValuesCollapsed";
          state[key] = !state[key];
          section.dataset.collapsed = String(state[key]);
          tokenToggle.setAttribute("aria-expanded", String(!state[key]));
          const icon = tokenToggle.querySelector(".mwi-collapse-icon");
          if (icon) icon.textContent = state[key] ? "▸" : "▾";
          body.hidden = state[key];
          persistPluginUiState();
          return;
        }
        const creditLink = event.target.closest('[data-role="guild-credit-link"]');
        if (creditLink) {
          event.preventDefault();
          event.stopPropagation();
          openGuildCreditExchange(creditLink.dataset.creditHrid);
          return;
        }
        const modeButton = event.target.closest('[data-role="toggle-credit-token-mode"]');
        if (modeButton) {
          const creditItemHrid = modeButton.dataset.creditHrid;
          if (!creditTypeSet.has(creditItemHrid)) return;
          if (state.guildTokenCreditHrids.has(creditItemHrid)) state.guildTokenCreditHrids.delete(creditItemHrid);
          else state.guildTokenCreditHrids.add(creditItemHrid);
          updateGuildTokenCreditPlanButton(panel);
          persistPluginUiState();
          refreshGuildUpgrade(panel);
          return;
        }
        const button = event.target.closest('[data-role="market-item-link"]');
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        openMarketplaceForItem(button.dataset.itemHrid, button.dataset.itemName, button.dataset.purchaseQuantity);
      });
      panel.querySelector('[data-role="add-upgrade-plan"]').addEventListener("click", () => {
        addGuildUpgradePlan(guildBuffEntries());
        persistPluginUiState();
        refreshGuildUpgrade(panel);
      });
      panel.querySelector('[data-role="clear-upgrade-plans"]').addEventListener("click", () => {
        clearGuildUpgradePlans();
        persistPluginUiState();
        refreshGuildUpgrade(panel);
      });
      panel
        .querySelector('[data-role="toggle-shrine-guide"]')
        .addEventListener("click", () => setShrineGuideEnabled(panel, !state.shrineGuideEnabled));
      panel.querySelector('[data-role="shrine-stepper-action"]').addEventListener("click", () => {
        triggerShrineStep();
      });
      panel.querySelector('[data-role="shrine-stepper-reset"]').addEventListener("click", () => {
        resetShrineStep();
      });
      const guildTokenBudgetControl = panel.querySelector('[data-role="guild-token-budget-control"]');
      const guildTokenBudgetRange = panel.querySelector('[data-role="guild-token-budget-range"]');
      guildTokenBudgetControl.addEventListener("input", (event) => {
        if (!event.target.matches('[data-role="guild-token-budget-range"], [data-role="guild-token-budget-number"]'))
          return;
        const snap = event.target === guildTokenBudgetRange && guildTokenBudgetRange.dataset.dragging === "true";
        setGuildTokenBudget(panel, event.target.value, { snap });
      });
      guildTokenBudgetRange.addEventListener("pointerdown", () => {
        guildTokenBudgetRange.dataset.dragging = "true";
      });
      for (const eventName of ["pointerup", "pointercancel", "blur"]) {
        guildTokenBudgetRange.addEventListener(eventName, () => {
          guildTokenBudgetRange.dataset.dragging = "false";
        });
      }
      const guildTokenCreditPlanToggle = panel.querySelector('[data-role="toggle-guild-token-credit-plan"]');
      if (guildTokenCreditPlanToggle) {
        guildTokenCreditPlanToggle.addEventListener("click", () => {
          const selectAll = !guildTokenCreditSelectionState().allSelected;
          state.guildTokenCreditHrids = new Set(selectAll ? CREDIT_TYPES.map(([hrid]) => hrid) : []);
          updateGuildTokenCreditPlanButton(panel);
          persistPluginUiState();
          refreshGuildUpgrade(panel);
        });
      }
      panel.querySelector(".mwi-upgrade-preset-buttons").addEventListener("click", (event) => {
        const button = event.target.closest('[data-role="set-guild-shrine-target"]');
        if (!button || button.disabled) return;
        if (!applyGuildShrineTargets(guildBuffEntries(), button.dataset.domain)) return;
        persistPluginUiState();
        refreshGuildUpgrade(panel);
      });
      panel.querySelector('[data-role="upgrade-plan-list"]').addEventListener("change", (event) => {
        const row = event.target.closest("[data-plan-id]");
        const plan = row && state.upgradePlans.find((candidate) => candidate.id === row.dataset.planId);
        if (!plan) return;
        const entries = guildBuffEntries();
        if (event.target.matches('[data-role="plan-buff"]')) {
          const targetHrid = event.target.value;
          if (
            state.upgradePlans.some((candidate) => candidate.id !== plan.id && candidate.guildBuffHrid === targetHrid)
          )
            return;
          const entry = entries.find((candidate) => candidate.hrid === targetHrid);
          if (!entry || currentGuildBuffLevel(entry) >= entry.maxLevel) return;
          plan.guildBuffHrid = entry.hrid;
          plan.collapsed = false;
          plan.startLevel = currentGuildBuffLevel(entry);
          plan.targetLevel = Math.min(plan.startLevel + 1, entry.maxLevel);
        } else if (event.target.matches('[data-role="plan-start"]')) {
          plan.startLevel = Number(event.target.value);
          const entry = entries.find((candidate) => candidate.hrid === plan.guildBuffHrid);
          plan.targetLevel = Math.max(plan.startLevel + 1, Math.min(plan.targetLevel, entry.maxLevel));
        } else if (event.target.matches('[data-role="plan-target"]')) {
          plan.targetLevel = Number(event.target.value);
        }
        state.upgradePresetNotice = "";
        persistPluginUiState();
        refreshGuildUpgrade(panel);
      });
      panel.querySelector('[data-role="upgrade-plan-list"]').addEventListener("click", (event) => {
        const collapseButton = event.target.closest('[data-role="toggle-plan"]');
        if (collapseButton) {
          const row = collapseButton.closest("[data-plan-id]");
          const plan = state.upgradePlans.find((candidate) => candidate.id === row.dataset.planId);
          if (plan) {
            plan.collapsed = plan.collapsed !== true;
            persistPluginUiState();
            refreshGuildUpgrade(panel);
          }
          return;
        }
        const targetButton = event.target.closest('[data-role="shrine-target-next"],[data-role="shrine-target-cap"]');
        if (targetButton && !targetButton.disabled) {
          const row = targetButton.closest("[data-plan-id]");
          const select = row.querySelector('[data-role="plan-target"]');
          const start = Number(row.querySelector('[data-role="plan-start"]').value);
          const entry = guildBuffEntries().find((candidate) => candidate.hrid === row.dataset.guildBuffHrid);
          const cap =
            targetButton.dataset.role === "shrine-target-cap" ? Number(targetButton.dataset.targetLevel) : start + 1;
          if (entry && Number.isSafeInteger(cap) && cap > start && cap <= entry.maxLevel) {
            select.value = String(cap);
            select.dispatchEvent(new Event("change", { bubbles: true }));
            row.isConnected && targetButton.focus({ preventScroll: true });
          }
          return;
        }
        const button = event.target.closest('[data-role="remove-plan"]');
        const row = button && button.closest("[data-plan-id]");
        if (!row) return;
        if (!removeGuildUpgradePlan(row.dataset.planId)) return;
        persistPluginUiState();
        refreshGuildUpgrade(panel);
      });
      const tabSortable = sortableApi.createPointerSortable({
        root: panel,
        containerSelector: ".mwi-view-tabs",
        itemSelector: ".mwi-view-tab-item:not([hidden])",
        handleSelector: ".mwi-view-tab-item:not([hidden])",
        axis: "x",
        onCommit: ({ key, toIndex }) => reorderPanelView(panel, key, toIndex)
      });
      const constructionSortable = sortableApi.createPointerSortable({
        root: panel,
        containerSelector: '[data-role="construction-sort-list"]',
        itemSelector: ".mwi-construction-group",
        handleSelector: ".mwi-construction-drag-handle",
        axis: "y",
        onCommit: ({ key, toIndex }) => {
          if (!reorderGuildBuildingPlan(key, toIndex)) return;
          refreshConstructionAndFocus(panel, { role: "construction-drag-handle", buildingHrid: key });
        }
      });
      panel.__mwiSortableControllers = [tabSortable, constructionSortable];
      sortableControllers.push(tabSortable, constructionSortable);
      if (state.activeView !== savedActiveView) persistPluginUiState();
      syncSettingsPage(panel);
      checkPluginUpdate(panel);
      return panel;
    }

    function destroyPanel(panel) {
      const numberStepperCleanup = panel && panel.__mwiNumberStepperCleanup;
      if (numberStepperCleanup) {
        const cleanupIndex = numberStepperCleanups.indexOf(numberStepperCleanup);
        if (cleanupIndex >= 0) numberStepperCleanups.splice(cleanupIndex, 1);
        numberStepperCleanup();
        delete panel.__mwiNumberStepperCleanup;
      }
      const controllers = Array.isArray(panel && panel.__mwiSortableControllers) ? panel.__mwiSortableControllers : [];
      for (const controller of controllers) {
        const index = sortableControllers.indexOf(controller);
        if (index >= 0) sortableControllers.splice(index, 1);
        controller.destroy();
      }
      if (panel) delete panel.__mwiSortableControllers;
    }

    function recreatePanel(previousPanel) {
      const active = previousPanel && previousPanel.contains(document.activeElement) ? document.activeElement : null;
      const focusSnapshot = active
        ? { id: active.id || "", role: active.dataset.role || "", dataset: { ...active.dataset } }
        : null;
      const scrollTop = previousPanel ? previousPanel.scrollTop : 0;
      destroyPanel(previousPanel);
      if (previousPanel) previousPanel.remove();
      const panel = createPanel();
      Promise.resolve().then(() => {
        if (!panel.isConnected) return;
        panel.scrollTop = scrollTop;
        if (!focusSnapshot) return;
        const candidates = Array.from(panel.querySelectorAll(focusSnapshot.role ? "[data-role]" : "[id]"));
        const target = candidates.find((candidate) => {
          if (focusSnapshot.role && candidate.dataset.role !== focusSnapshot.role) return false;
          if (!focusSnapshot.role && candidate.id !== focusSnapshot.id) return false;
          return Object.entries(focusSnapshot.dataset).every(([key, value]) => candidate.dataset[key] === value);
        });
        if (!target || target.disabled || target.closest("[hidden]")) return;
        try {
          target.focus({ preventScroll: true });
        } catch (_) {
          target.focus();
        }
      });
      return panel;
    }

    function dispose() {
      for (const cleanup of numberStepperCleanups.splice(0)) cleanup();
      for (const controller of sortableControllers.splice(0)) controller.destroy();
    }

    return { createPanel, recreatePanel, dispose };
  }

  return { createPanelShell };
});
