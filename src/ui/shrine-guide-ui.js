(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditShrineGuideUi = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function shrineGuideAutofillQuantity(step) {
    const quantity = Number(step && step.suggestedCredits);
    return Number.isSafeInteger(quantity) && quantity >= 0 ? quantity : null;
  }

  function setNativeInputValue(input, value) {
    if (!input) return false;
    const nextValue = String(value);
    if (String(input.value) === nextValue) return false;
    const view = (input.ownerDocument && input.ownerDocument.defaultView) || globalThis;
    const prototype = view.HTMLInputElement && view.HTMLInputElement.prototype;
    const descriptor = prototype && Object.getOwnPropertyDescriptor(prototype, "value");
    if (descriptor && descriptor.set) descriptor.set.call(input, nextValue);
    else input.value = nextValue;
    const EventConstructor = view.Event || Event;
    input.dispatchEvent(new EventConstructor("input", { bubbles: true }));
    input.dispatchEvent(new EventConstructor("change", { bubbles: true }));
    return true;
  }

  function createShrineGuideUi(dependencies) {
    const {
      state,
      document,
      window,
      stylesApi,
      t,
      ui,
      formatNumber,
      itemNameForMaterial,
      CREDIT_TYPES,
      shrineGuideApi,
      actionStepperApi = null,
      getBridge = () => null,
      hydrateBridgeData = () => {},
      openMarketplaceForItem = null,
      refreshGuildUpgrade,
      persistPluginUiState,
      scheduleGuildExchangeAdvisor,
      guildExchangeMutationObserver,
      findGuildExchangeModal
    } = dependencies;

    const SHRINE_GUIDE_STYLE_ID = "mwi-shrine-guide-native-style";
    const SHRINE_GUIDE_QUANTITY_HINT_ID = "mwi-shrine-guide-quantity-hint";
    const creditColorByHrid = new Map(CREDIT_TYPES);
    const creditOrder = CREDIT_TYPES.map(([itemHrid]) => itemHrid);
    let autofillInput = null;
    let autofillSignature = "";

    function formatShrineStepperCopy(view) {
      if (!view) return { label: t("shrineStepIdle"), hint: "", isWarn: false, kind: "" };
      let label = t("shrineStepIdle");
      let hint = "";
      let isWarn = false;
      let kind = "";
      if (view.phase === "pending") {
        label = view.pendingKind === "buy_buff" ? t("shrineStepUpgrading") : t("shrineStepExchanging");
        kind = view.pendingKind || "pending";
      } else if (view.phase === "exchange_credit" && view.nextStep) {
        kind = "exchange_credit";
        label = t("shrineStepExchange", {
          credits: formatNumber(view.nextStep.gainCredits),
          credit: itemNameForMaterial(view.nextStep.creditItemHrid),
          items: formatNumber(view.nextStep.spendItems),
          item: itemNameForMaterial(view.nextStep.itemHrid)
        });
      } else if (view.phase === "open_market" && view.nextStep) {
        kind = "open_market";
        label = t("shrineStepBuyMarket", {
          items: formatNumber(view.nextStep.buyQuantity),
          item: itemNameForMaterial(view.nextStep.itemHrid)
        });
        if (view.nextStep.hasEnhancedOnly) {
          hint = t("shrineStepMarketEnhancedOnly");
          isWarn = true;
        }
      } else if (view.phase === "buy_buff" && view.nextStep) {
        kind = "buy_buff";
        label = t("shrineStepBuyBuff", {
          shrine: view.nextStep.label,
          from: formatNumber(view.nextStep.currentLevel),
          to: formatNumber(view.nextStep.nextLevel),
          remaining: formatNumber(view.nextStep.remainingSteps)
        });
      } else if (view.phase === "complete") {
        label = t("shrineStepComplete");
      } else if (view.phase === "above_cap") {
        label = t("shrineStepAboveCap");
      } else if (view.phase === "no_guild") {
        label = t("shrineStepNoGuild");
      } else if (view.phase === "no_plans") {
        label = t("shrineStepNoPlans");
      } else if (view.phase === "loading") {
        label = t("shrineStepLoading");
      } else if (view.phase === "blocked") {
        label = t("shrineStepBlocked");
        isWarn = true;
        const data = view.blockData || {};
        if (view.blockReason === "item_locked") {
          hint = t("shrineStepBlockedLocked", { item: itemNameForMaterial(data.itemHrid) });
        } else if (view.blockReason === "token_reserve") {
          hint = t("shrineStepBlockedTokenReserve", {
            reserve: formatNumber(data.reserve),
            owned: formatNumber(data.owned)
          });
        } else if (view.blockReason === "token_shortfall") {
          hint = t("shrineStepBlockedTokenShortfall", {
            needed: formatNumber(data.needed),
            owned: formatNumber(data.owned)
          });
        } else if (view.blockReason === "no_material_plan") {
          hint = t("shrineStepBlockedNoMaterial", { credit: itemNameForMaterial(data.creditItemHrid) });
        } else if (view.blockReason === "missing_blocker") {
          const items = (data.blockers || [])
            .map((entry) => `${itemNameForMaterial(entry.itemHrid)} × ${formatNumber(entry.missing)}`)
            .join(ui().locale === "zh-CN" ? "、" : ", ");
          hint = t("shrineStepBlockedBlocker", { items });
        } else if (view.blockReason === "buff_levels_unknown") {
          hint = t("shrineStepBlockedBuffUnknown");
        } else if (view.blockReason === "cap_unknown") {
          hint = t("shrineStepBlockedCapUnknown");
        } else if (view.blockReason === "capability_unavailable") {
          hint = t("shrineStepBlockedUnavailable");
        }
      }
      if (view.notice && view.notice.key) {
        const noticeValues = { ...(view.notice.values || {}) };
        if (noticeValues.itemHrid) {
          noticeValues.item = itemNameForMaterial(noticeValues.itemHrid);
          delete noticeValues.itemHrid;
        }
        if (typeof noticeValues.items === "number") noticeValues.items = formatNumber(noticeValues.items);
        hint = t(view.notice.key, noticeValues);
        isWarn = Boolean(view.notice.isWarn);
      }
      return { label, hint, isWarn, kind };
    }

    function buildShrineStepperSnapshot() {
      hydrateBridgeData();
      const bridge = getBridge?.() || null;
      const live = bridge?.readLiveGuildState?.() || null;
      const context = state.shrineGuideContext || {};
      const characterItems =
        (live && Array.isArray(live.characterItems) ? live.characterItems : state.characterItems) || null;
      const characterItemMarks =
        (live && live.characterItemMarks) || context.characterItemMarks || state.characterItemMarks || null;
      const guildBuffLevels = (live && live.guildBuffLevels) || state.guildBuffLevels || null;
      const guildBuffLevelsKnown =
        guildBuffLevels != null || context.guildBuffLevelsKnown === true || state.guildBuffLevels != null;
      const basePlans = Array.isArray(context.plans) ? context.plans : [];
      const plans = basePlans.map((plan) => {
        if (!actionStepperApi || !guildBuffLevels) return plan;
        const liveLevel = actionStepperApi.readBuffLevel(guildBuffLevels, plan.guildBuffHrid);
        return liveLevel === null ? plan : { ...plan, currentLevel: liveLevel };
      });
      const rawEstimate = context.estimate || null;
      const estimate =
        actionStepperApi && rawEstimate && Array.isArray(characterItems)
          ? actionStepperApi.reconcileShrineEstimateWithLiveInventory(rawEstimate, characterItems, characterItemMarks)
          : rawEstimate;
      return {
        guildStatus:
          (live && live.guildStatus && live.guildStatus !== "unknown" ? live.guildStatus : null) ||
          context.guildStatus ||
          state.guildStatus,
        plans,
        estimate,
        creditMaterialPlans: context.creditMaterialPlans || {},
        creditOrder,
        characterItems,
        characterItemMarks,
        guildBuffLevels,
        guildBuffLevelsKnown,
        capabilities: (live && live.capabilities) || bridge?.getActionCapabilities?.() || {}
      };
    }

    function updateShrineStepperUi(viewOverride = null) {
      const panel = state.panel;
      if (!panel || !shrineStepper) return;
      const container = panel.querySelector('[data-role="shrine-stepper"]');
      const actionBtn = panel.querySelector('[data-role="shrine-stepper-action"]');
      const resetBtn = panel.querySelector('[data-role="shrine-stepper-reset"]');
      const hintNode = panel.querySelector('[data-role="shrine-stepper-hint"]');
      if (!container || !actionBtn) return;
      const view = viewOverride || shrineStepper.getView();
      container.hidden = !view.visible;
      container.dataset.phase = view.phase || "idle";
      const copy = formatShrineStepperCopy(view);
      setGuideText(actionBtn, copy.label);
      actionBtn.disabled = !view.canExecute || view.inFlight;
      actionBtn.dataset.kind = copy.kind;
      actionBtn.dataset.phase = view.phase || "idle";
      if (resetBtn) {
        resetBtn.hidden = !view.canReset;
        setGuideText(resetBtn, t("shrineStepReset"));
      }
      if (hintNode) {
        setGuideText(hintNode, copy.hint);
        hintNode.dataset.warn = String(Boolean(copy.isWarn));
      }
    }

    const shrineStepper = actionStepperApi
      ? actionStepperApi.createShrineStepperController({
          getSnapshot: buildShrineStepperSnapshot,
          exchangeGuildCredits: (itemHrid, creditItemHrid, batchCount) =>
            getBridge?.()?.exchangeGuildCredits?.(itemHrid, creditItemHrid, batchCount) === true,
          buyGuildBuff: (guildBuffHrid, currentLevel) =>
            getBridge?.()?.buyGuildBuff?.(guildBuffHrid, currentLevel) === true,
          openMarketplace: (itemHrid, quantity) => {
            if (typeof openMarketplaceForItem !== "function") return false;
            openMarketplaceForItem(itemHrid, itemNameForMaterial(itemHrid), quantity);
            return true;
          },
          subscribePacket: (listener) => getBridge?.()?.subscribePacket?.(listener) || (() => {}),
          onConfirmed: () => {
            if (state.panel && state.panel.isConnected && !state.panel.hidden) refreshGuildUpgrade(state.panel);
          },
          onChange: (view) => updateShrineStepperUi(view),
          setTimeout: (...args) => window.setTimeout(...args),
          clearTimeout: (id) => window.clearTimeout(id),
          setInterval: (...args) => window.setInterval(...args),
          clearInterval: (id) => window.clearInterval(id)
        })
      : null;

    function ensureShrineGuideStyle() {
      if (document.getElementById(SHRINE_GUIDE_STYLE_ID)) return;
      const style = document.createElement("style");
      style.id = SHRINE_GUIDE_STYLE_ID;
      style.textContent = stylesApi.shrineGuideStyles(SHRINE_GUIDE_QUANTITY_HINT_ID);
      (document.head || document.documentElement).append(style);
    }

    function clearShrineGuideHighlights() {
      for (const node of state.shrineGuideObservedNodes) {
        if (!node || !node.removeAttribute) continue;
        node.removeAttribute("data-mwi-shrine-guide");
        if (node.style) node.style.removeProperty("--mwi-guide-color");
      }
      state.shrineGuideObservedNodes.clear();
    }

    function removeShrineGuideQuantityHint() {
      const hint = document.getElementById(SHRINE_GUIDE_QUANTITY_HINT_ID);
      const input = hint && hint.__mwiGuideQuantityInput;
      if (input && input.getAttribute) {
        const ids = String(input.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .filter((id) => id && id !== SHRINE_GUIDE_QUANTITY_HINT_ID);
        if (ids.length) input.setAttribute("aria-describedby", ids.join(" "));
        else input.removeAttribute("aria-describedby");
      }
      if (hint) hint.remove();
      const visualHint = state.exchangeAdvisorUi && state.exchangeAdvisorUi.quantityHint;
      if (visualHint && !visualHint.hidden) {
        visualHint.hidden = true;
        scheduleGuildExchangeAdvisor();
      }
    }

    function resetShrineGuideAutofill() {
      autofillInput = null;
      autofillSignature = "";
    }

    function prefillShrineGuideQuantityInput(modal, step) {
      const input = modal && modal.quantityInput;
      const quantity = shrineGuideAutofillQuantity(step);
      if (!input || !input.isConnected || quantity === null) return false;
      const signature = [step.creditItemHrid, step.recommendedItemHrid, quantity].join(":");
      if (autofillInput === input && autofillSignature === signature) return false;
      autofillInput = input;
      autofillSignature = signature;
      return setNativeInputValue(input, quantity);
    }

    function shrineGuideQuantityRow(modal) {
      const input = modal && modal.quantityInput;
      const surface = modal && modal.element;
      if (!input || !surface || !surface.contains(input)) return null;
      const targetQuantityGroup = input.closest && input.closest('[class*="GuildPanel_quantityInputs"]');
      if (targetQuantityGroup && surface.contains(targetQuantityGroup)) return targetQuantityGroup;
      let fallback = input.parentElement;
      let candidate = fallback;
      for (let depth = 0; candidate && candidate !== surface && depth < 4; depth += 1) {
        if (candidate.querySelectorAll("input").length === 1 && candidate.querySelector("button")) return candidate;
        candidate = candidate.parentElement;
      }
      return fallback && fallback !== surface ? fallback : input.parentElement;
    }

    function shrineGuideQuantityInputIsTopmost(modal) {
      const input = modal && modal.quantityInput;
      if (!visibleGuideNode(input) || typeof document.elementFromPoint !== "function")
        return Boolean(input && input.isConnected);
      const rect = input.getBoundingClientRect();
      const x = Math.max(
        0,
        Math.min((document.documentElement.clientWidth || window.innerWidth) - 1, rect.left + rect.width / 2)
      );
      const y = Math.max(
        0,
        Math.min((document.documentElement.clientHeight || window.innerHeight) - 1, rect.top + rect.height / 2)
      );
      const topNode = document.elementFromPoint(x, y);
      return topNode === input || Boolean(topNode && topNode.closest && topNode.closest("input") === input);
    }

    function updateShrineGuideQuantityHint(modal, step, color) {
      const input = modal && modal.quantityInput;
      const quantityRow = shrineGuideQuantityRow(modal);
      if (
        !input ||
        !input.isConnected ||
        !quantityRow ||
        !step ||
        !Number.isSafeInteger(step.suggestedBatches) ||
        step.suggestedBatches < 0 ||
        !shrineGuideQuantityInputIsTopmost(modal)
      ) {
        removeShrineGuideQuantityHint();
        return;
      }
      ensureShrineGuideStyle();
      let hint = document.getElementById(SHRINE_GUIDE_QUANTITY_HINT_ID);
      if (!hint) {
        hint = document.createElement("aside");
        hint.id = SHRINE_GUIDE_QUANTITY_HINT_ID;
        hint.setAttribute("role", "status");
        hint.setAttribute("aria-live", "polite");
      }
      if (hint.previousElementSibling !== quantityRow || hint.parentElement !== quantityRow.parentElement)
        quantityRow.insertAdjacentElement("afterend", hint);
      if (hint.__mwiGuideQuantityInput && hint.__mwiGuideQuantityInput !== input) {
        const previous = hint.__mwiGuideQuantityInput;
        const previousIds = String(previous.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .filter((id) => id && id !== SHRINE_GUIDE_QUANTITY_HINT_ID);
        if (previousIds.length) previous.setAttribute("aria-describedby", previousIds.join(" "));
        else previous.removeAttribute("aria-describedby");
      }
      hint.__mwiGuideQuantityInput = input;
      const describedBy = new Set(
        String(input.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .filter(Boolean)
      );
      describedBy.add(SHRINE_GUIDE_QUANTITY_HINT_ID);
      input.setAttribute("aria-describedby", Array.from(describedBy).join(" "));
      const suggestedBatches = formatNumber(step.suggestedBatches);
      const limited = step.suggestedBatches < step.batches;
      const detail =
        step.method === "guild_token"
          ? t("guideTokenQuantityDetail", {
              batches: suggestedBatches,
              items: formatNumber(step.suggestedItems)
            })
          : limited
            ? t("guideQuantityCurrentExchange", { count: suggestedBatches })
            : "";
      const planSummary = t("guideQuantityPlanSummary", {
        item: itemNameForMaterial(step.recommendedItemHrid),
        items: formatNumber(step.requiredItems),
        credit: itemNameForMaterial(step.creditItemHrid),
        credits: formatNumber(step.actualCredits)
      });
      const accessibleText = detail ? `${planSummary} ${detail}` : planSummary;
      setGuideText(hint, accessibleText);
      hint.setAttribute("aria-label", accessibleText);

      const advisorUi = state.exchangeAdvisorUi;
      const visualHint = advisorUi && advisorUi.quantityHint;
      if (!visualHint) return;
      advisorUi.surface.style.setProperty("--credit", color || "#63e6c8");
      setGuideText(visualHint.querySelector('[data-role="quantity-hint-summary"]'), planSummary);
      const detailNode = visualHint.querySelector('[data-role="quantity-hint-detail"]');
      detailNode.hidden = !detail;
      setGuideText(detailNode, detail);
      visualHint.hidden = false;
      scheduleGuildExchangeAdvisor();
    }

    function guideCreditColor(itemHrid) {
      return creditColorByHrid.get(itemHrid) || "#63e6c8";
    }

    function visibleGuideNode(node) {
      if (!node || !node.isConnected || node.closest("#mwi-credit-optimizer")) return false;
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    }

    function buildUseIndex() {
      const byFragment = new Map();
      for (const use of document.querySelectorAll("use")) {
        const href = use.getAttribute("href") || use.getAttribute("xlink:href") || "";
        const hash = href.lastIndexOf("#");
        if (hash < 0) continue;
        const fragment = href.slice(hash + 1);
        let list = byFragment.get(fragment);
        if (!list) {
          list = [];
          byFragment.set(fragment, list);
        }
        list.push(use);
      }
      return byFragment;
    }

    function nativeUseNodes(fragment, useIndex) {
      if (useIndex) return useIndex.get(fragment) || [];
      return Array.from(document.querySelectorAll("use")).filter((use) => {
        const href = use.getAttribute("href") || use.getAttribute("xlink:href") || "";
        return href.endsWith(`#${fragment}`);
      });
    }

    function nativeCreditCards(itemHrid, useIndex) {
      const fragment = String(itemHrid || "")
        .split("/")
        .pop();
      return nativeUseNodes(fragment, useIndex).flatMap((use) => {
        const tile = use.closest('[class*="GuildPanel_guildTile"]');
        return tile && visibleGuideNode(tile) ? [tile] : [];
      });
    }

    function nativeRecommendedItems(itemHrid, useIndex) {
      const fragment = String(itemHrid || "")
        .split("/")
        .pop();
      return nativeUseNodes(fragment, useIndex).flatMap((use) => {
        const item = use.closest('[class*="Item_item"]');
        const exchangeSurface =
          item &&
          item.closest('[class*="GuildPanel_exchangeModalContent"],[class*="Modal_modal"],[class*="ItemSelector"]');
        return item && exchangeSurface && visibleGuideNode(item) ? [item] : [];
      });
    }

    function nativeShrineCards(plan, useIndex) {
      const fragment = `guild_shrine_${String(plan.shrineHrid || "")
        .split("/")
        .pop()}`;
      const domainAliases =
        plan.domain === "combat" ? [t("domainCombat"), "Combat"] : [t("domainLife"), "Life", "Skilling"];
      const cards = nativeUseNodes(fragment, useIndex).flatMap((use) => {
        const tile = use.closest('[class*="GuildPanel_guildTile"]');
        return tile && visibleGuideNode(tile) ? [tile] : [];
      });
      const exact = cards.filter((card) =>
        domainAliases.some((alias) => String(card.textContent || "").includes(alias))
      );
      return exact.length ? exact : cards;
    }

    function nativeGuildTab(aliases) {
      return (
        Array.from(document.querySelectorAll('[role="tab"]')).find(
          (tab) => aliases.includes(String(tab.textContent || "").trim()) && visibleGuideNode(tab)
        ) || null
      );
    }

    function guideAttributeSelectorValue(value) {
      if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(String(value || ""));
      return String(value || "")
        .replaceAll("\\", "\\\\")
        .replaceAll('"', '\\"');
    }

    function shrineGuideStatusCopy(model) {
      if (!model || model.status === "inactive") return { title: t("guideReady"), detail: "" };
      if (model.status === "no_guild") return { title: t("guideNoGuild"), detail: t("guideNoGuildHint") };
      if (model.status === "no_plans") return { title: t("guideNoPlans"), detail: "" };
      if (model.status === "above_cap") return { title: t("guideAboveCap"), detail: t("guideAboveCapHint") };
      if (model.status === "loading") return { title: t("guideLoading"), detail: t("guideLoadingHint") };
      if (model.status === "complete") return { title: t("guideComplete"), detail: t("guideCompleteHint") };
      if (model.status === "choose_credit") {
        const names = model.missingCredits
          .map((step) => itemNameForMaterial(step.creditItemHrid))
          .join(ui().locale === "zh-CN" ? "、" : ", ");
        return {
          title: t("guideMissingCredits", { count: formatNumber(model.missingCredits.length) }),
          detail: t("guideMissingCreditsHint", { items: names })
        };
      }
      if (model.status === "choose_item") {
        const step = model.activeCredit;
        return {
          title: t("guideChooseItem", { item: itemNameForMaterial(step.recommendedItemHrid) }),
          detail: t("guideChooseItemHint", { credit: itemNameForMaterial(step.creditItemHrid) })
        };
      }
      if (model.status === "set_quantity") {
        const step = model.activeCredit;
        const limited = step.suggestedBatches < step.batches;
        return {
          title: t("guideSetQuantity", { count: formatNumber(step.suggestedBatches) }),
          detail: limited
            ? t("guideSetQuantityLimitHint", {
                remaining: formatNumber(step.batches),
                max: formatNumber(step.maxBatches)
              })
            : t("guideSetQuantityHint", {
                items: formatNumber(step.suggestedItems),
                item: itemNameForMaterial(step.recommendedItemHrid),
                credits: formatNumber(step.suggestedCredits)
              })
        };
      }
      if (model.status === "use_guild_token") {
        const step = model.activeCredit;
        return {
          title: t("guideUseGuildTokens", { count: formatNumber(step.requiredItems) }),
          detail: t("guideUseGuildTokensHint", { credit: itemNameForMaterial(step.creditItemHrid) })
        };
      }
      if (model.status === "unavailable") return { title: t("guideUnavailable"), detail: t("guideUnavailableHint") };
      if (model.status === "blocked") {
        const items = model.blockers
          .map((item) => `${itemNameForMaterial(item.itemHrid)} × ${formatNumber(item.missing)}`)
          .join(ui().locale === "zh-CN" ? "、" : ", ");
        return { title: t("guideBlocked"), detail: t("guideBlockedHint", { items }) };
      }
      const names = model.targetPlans.map((plan) => plan.label).join(ui().locale === "zh-CN" ? "、" : ", ");
      return { title: t("guideUpgradeShrine"), detail: t("guideUpgradeShrineHint", { shrines: names }) };
    }

    function setGuideText(node, value) {
      if (node && node.textContent !== value) node.textContent = value;
    }

    function updateShrineGuideUi(model) {
      const panel = state.panel;
      if (!panel) return;
      const route = panel.querySelector('[data-role="shrine-guide-route"]');
      const button = panel.querySelector('[data-role="toggle-shrine-guide"]');
      if (!route || !button) return;
      const copy = shrineGuideStatusCopy(model);
      route.dataset.active = String(state.shrineGuideEnabled);
      route.dataset.status = (model && model.status) || "inactive";
      button.setAttribute("aria-pressed", String(state.shrineGuideEnabled));
      setGuideText(
        button.querySelector("span:last-child"),
        state.shrineGuideEnabled ? t("guideDisable") : t("guideEnable")
      );
      setGuideText(route.querySelector('[data-role="shrine-guide-title"]'), copy.title);
      setGuideText(route.querySelector('[data-role="shrine-guide-detail"]'), copy.detail);
      if (shrineStepper) {
        shrineStepper.sync();
        updateShrineStepperUi();
      }
    }

    function applyShrineGuide(model, modal) {
      updateShrineGuideUi(model);
      if (!state.shrineGuideEnabled || !model || model.status !== "set_quantity") {
        resetShrineGuideAutofill();
        removeShrineGuideQuantityHint();
      }
      if (
        !state.shrineGuideEnabled ||
        !model ||
        ["inactive", "no_guild", "no_plans", "above_cap", "complete"].includes(model.status)
      ) {
        clearShrineGuideHighlights();
        return;
      }
      ensureShrineGuideStyle();

      const desiredNodes = new Map();
      const stageMark = (node, role, color) => {
        if (!node || !node.setAttribute) return;
        desiredNodes.set(node, { role, color: color || "#63e6c8" });
      };
      const useIndex = buildUseIndex();

      let foundNativeShrine = false;
      for (const plan of model.targetPlans) {
        const selector = `.mwi-upgrade-plan[data-guild-buff-hrid="${guideAttributeSelectorValue(plan.guildBuffHrid)}"]`;
        stageMark(
          state.panel && state.panel.querySelector(selector),
          model.status === "upgrade_shrine" ? "active" : "goal",
          "#9b8cff"
        );
        for (const card of nativeShrineCards(plan, useIndex)) {
          foundNativeShrine = true;
          stageMark(card, model.status === "upgrade_shrine" ? "active" : "goal", "#9b8cff");
        }
      }

      let foundNativeCredit = false;
      for (const step of model.missingCredits) {
        const active = model.activeCredit && model.activeCredit.creditItemHrid === step.creditItemHrid;
        const role = active ? "active" : "pending";
        const color = guideCreditColor(step.creditItemHrid);
        const selector = `.mwi-material-row[data-item-hrid="${guideAttributeSelectorValue(step.creditItemHrid)}"]`;
        stageMark(state.panel && state.panel.querySelector(selector), role, color);
        for (const card of nativeCreditCards(step.creditItemHrid, useIndex)) {
          foundNativeCredit = true;
          stageMark(card, role, color);
        }
      }

      if (model.missingCredits.length && !foundNativeCredit && !modal) {
        stageMark(nativeGuildTab([t("nativeGuildShopTab"), "Shop"]), "active", "#63e6c8");
      }
      if (model.activeCredit) {
        const step = model.activeCredit;
        const color = guideCreditColor(step.creditItemHrid);
        const pluginItem =
          state.panel &&
          state.panel.querySelector(
            `[data-guide-item-hrid="${guideAttributeSelectorValue(step.recommendedItemHrid)}"]`
          );
        stageMark(pluginItem, "active", color);
        if (step.recommendedItemHrid) {
          for (const item of nativeRecommendedItems(step.recommendedItemHrid, useIndex))
            stageMark(item, "active", color);
        }
        if (model.status === "set_quantity" && modal && modal.quantityInput) {
          stageMark(modal.quantityInput, "active", color);
          prefillShrineGuideQuantityInput(modal, step);
          updateShrineGuideQuantityHint(modal, step, color);
        }
      }
      if (model.status === "upgrade_shrine" && !foundNativeShrine) {
        stageMark(nativeGuildTab([t("nativeGuildShopTab"), "Shop"]), "active", "#9b8cff");
      }

      for (const node of state.shrineGuideObservedNodes) {
        if (desiredNodes.has(node)) continue;
        if (node && node.removeAttribute) {
          node.removeAttribute("data-mwi-shrine-guide");
          if (node.style) node.style.removeProperty("--mwi-guide-color");
        }
        state.shrineGuideObservedNodes.delete(node);
      }
      for (const [node, { role, color }] of desiredNodes) {
        if (node.getAttribute?.("data-mwi-shrine-guide") !== role) node.setAttribute("data-mwi-shrine-guide", role);
        if (node.style && node.style.getPropertyValue?.("--mwi-guide-color") !== color)
          node.style.setProperty("--mwi-guide-color", color);
        state.shrineGuideObservedNodes.add(node);
      }
    }

    function refreshShrineGuide() {
      const modal = findGuildExchangeModal();
      const context = state.shrineGuideContext || {};
      const model = shrineGuideApi.deriveShrineGuide({
        enabled: state.shrineGuideEnabled,
        guildStatus: context.guildStatus ?? state.guildStatus,
        plans: context.plans || [],
        estimate: context.estimate || null,
        creditMaterialPlans: context.creditMaterialPlans || {},
        creditOrder: CREDIT_TYPES.map(([itemHrid]) => itemHrid),
        characterItems: state.characterItems,
        characterItemMarks: context.characterItemMarks ?? state.characterItemMarks,
        modal
      });
      state.shrineGuideModel = model;
      applyShrineGuide(model, modal);
    }

    function scheduleShrineGuide() {
      if (state.shrineGuideFrame !== null) return;
      const requestFrame =
        typeof window.requestAnimationFrame === "function"
          ? window.requestAnimationFrame.bind(window)
          : (handler) => window.setTimeout(handler, 0);
      state.shrineGuideFrame = requestFrame(() => {
        state.shrineGuideFrame = null;
        refreshShrineGuide();
      });
    }

    function guideMutationMayMatter(node) {
      if (!node || node.nodeType !== 1) return false;
      if (node.dataset?.mwiInternalStage === "true" || node.closest?.('[data-mwi-internal-stage="true"]')) return false;
      if (node.id === "mwi-credit-optimizer" || (node.closest && node.closest("#mwi-credit-optimizer"))) return true;
      const selector =
        '[class*="GuildPanel_guildTile"],[class*="GuildPanel_exchangeModalContent"],[class*="Modal_modal"],[class*="ItemSelector"],[class*="Item_item"],[role="tab"]';
      if (node.matches && node.matches(selector)) return true;
      return Boolean(node.querySelector && node.querySelector(selector));
    }

    function guideInteractionMayMatter(target) {
      if (!target || typeof target.closest !== "function") return false;
      return Boolean(
        target.closest(
          '#mwi-credit-optimizer,[class*="GuildPanel"],[class*="Modal_modal"],[class*="ItemSelector"],[role="tab"]'
        )
      );
    }

    function startShrineGuideObserver() {
      ensureShrineGuideStyle();
      if (document.body && !state.shrineGuideObserver) {
        const Observer = guildExchangeMutationObserver();
        if (Observer) {
          state.shrineGuideObserver = new Observer((mutations) => {
            if (document.hidden) return;
            for (const mutation of mutations) {
              const added = mutation.addedNodes;
              if (added) {
                for (let index = 0; index < added.length; index += 1) {
                  if (guideMutationMayMatter(added[index])) {
                    scheduleShrineGuide();
                    return;
                  }
                }
              }
              const removed = mutation.removedNodes;
              if (removed) {
                for (let index = 0; index < removed.length; index += 1) {
                  if (guideMutationMayMatter(removed[index])) {
                    scheduleShrineGuide();
                    return;
                  }
                }
              }
            }
          });
          state.shrineGuideObserver.observe(document.body, { childList: true, subtree: true });
        }
      }
      if (!state.shrineGuideDocumentListenersInstalled) {
        const schedule = (event) => {
          if (state.shrineGuideEnabled && guideInteractionMayMatter(event.target)) scheduleShrineGuide();
        };
        const schedulePosition = () => {
          if (state.shrineGuideEnabled && !document.hidden) scheduleShrineGuide();
        };
        document.addEventListener("click", schedule, true);
        document.addEventListener("input", schedule, true);
        document.addEventListener("change", schedule, true);
        document.addEventListener("scroll", schedulePosition, { capture: true, passive: true });
        window.addEventListener("resize", schedulePosition, { capture: true, passive: true });
        state.shrineGuideDocumentHandlers = { schedule, schedulePosition };
        state.shrineGuideDocumentListenersInstalled = true;
      }
    }

    function stopShrineGuideObserver() {
      if (state.shrineGuideObserver) state.shrineGuideObserver.disconnect();
      state.shrineGuideObserver = null;
      if (state.shrineGuideDocumentHandlers) {
        const { schedule, schedulePosition } = state.shrineGuideDocumentHandlers;
        document.removeEventListener("click", schedule, true);
        document.removeEventListener("input", schedule, true);
        document.removeEventListener("change", schedule, true);
        document.removeEventListener("scroll", schedulePosition, true);
        window.removeEventListener("resize", schedulePosition, true);
      }
      state.shrineGuideDocumentHandlers = null;
      state.shrineGuideDocumentListenersInstalled = false;
      clearShrineGuideHighlights();
      removeShrineGuideQuantityHint();
    }

    function setShrineGuideEnabled(panel, enabled) {
      state.shrineGuideEnabled = enabled === true;
      persistPluginUiState();
      if (state.shrineGuideEnabled) {
        startShrineGuideObserver();
        scheduleShrineGuide();
        refreshGuildUpgrade(panel);
      } else {
        stopShrineGuideObserver();
        scheduleShrineGuide();
      }
      scheduleGuildExchangeAdvisor(true);
    }

    return {
      scheduleShrineGuide,
      startShrineGuideObserver,
      stopShrineGuideObserver,
      setShrineGuideEnabled,
      triggerShrineStep: () => (shrineStepper ? shrineStepper.trigger() : false),
      resetShrineStep: () => (shrineStepper ? shrineStepper.reset() : false),
      syncShrineStepper: () => {
        if (!shrineStepper) return;
        shrineStepper.sync();
        updateShrineStepperUi();
      },
      disposeShrineStepper: () => shrineStepper?.dispose()
    };
  }

  return { createShrineGuideUi, shrineGuideAutofillQuantity, setNativeInputValue };
});
