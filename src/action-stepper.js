(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildActionStepper = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MAX_EXCHANGE_BATCH_COUNT = 1_000_000;
  const ACTION_TIMEOUT_MS = 3000;
  const POLL_INTERVAL_MS = 80;
  const GUILD_TOKEN_HRID = "/items/guild_token";
  const INVENTORY_LOCATION = "/item_locations/inventory";

  function positiveInteger(value) {
    const number = Number(value);
    return Number.isSafeInteger(number) && number > 0 ? number : null;
  }

  function nonNegativeInteger(value) {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isSafeInteger(number) && number >= 0 ? number : null;
  }

  function nonNegativeNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : 0;
  }

  function isItemLockedAtZero(characterItemMarks, itemHrid) {
    if (!characterItemMarks || typeof characterItemMarks !== "object" || typeof itemHrid !== "string" || !itemHrid)
      return false;
    const lockRanges = characterItemMarks[itemHrid]?.lock;
    if (!Array.isArray(lockRanges)) return false;
    return lockRanges.some((range) => {
      if (!range || typeof range !== "object") return false;
      const min = Number(range.min);
      const max = Number(range.max);
      return Number.isFinite(min) && Number.isFinite(max) && min <= 0 && max >= 0;
    });
  }

  function unlockedUnenhancedCount(characterItems, itemHrid, characterItemMarks = null) {
    if (!Array.isArray(characterItems) || typeof itemHrid !== "string" || !itemHrid) return null;
    if (isItemLockedAtZero(characterItemMarks, itemHrid)) return 0;
    let total = 0;
    for (const item of characterItems) {
      if (!item || item.itemHrid !== itemHrid || item.itemLocationHrid !== INVENTORY_LOCATION) continue;
      if ((Number(item.enhancementLevel) || 0) !== 0) continue;
      const count = nonNegativeInteger(item.count);
      if (count !== null) total += count;
    }
    return total;
  }

  function hasEnhancedOnlyInInventory(characterItems, itemHrid) {
    if (!Array.isArray(characterItems) || typeof itemHrid !== "string" || !itemHrid) return false;
    let hasZero = false;
    let hasEnhanced = false;
    for (const item of characterItems) {
      if (!item || item.itemHrid !== itemHrid || item.itemLocationHrid !== INVENTORY_LOCATION) continue;
      const count = nonNegativeInteger(item.count);
      if (!count) continue;
      if ((Number(item.enhancementLevel) || 0) === 0) hasZero = true;
      else hasEnhanced = true;
    }
    return !hasZero && hasEnhanced;
  }

  function readNumericLevel(record) {
    const raw =
      record && typeof record === "object"
        ? (record.level ?? record.currentLevel ?? record.guildBuildingLevel ?? record.buildingLevel)
        : record;
    return nonNegativeInteger(raw);
  }

  function readBuffLevel(guildBuffLevels, guildBuffHrid) {
    if (!guildBuffLevels || typeof guildBuffLevels !== "object" || !guildBuffHrid) return null;
    const stored = Array.isArray(guildBuffLevels)
      ? guildBuffLevels.find((entry) => entry && (entry.guildBuffHrid || entry.hrid) === guildBuffHrid)
      : Object.hasOwn(guildBuffLevels, guildBuffHrid)
        ? guildBuffLevels[guildBuffHrid]
        : null;
    if (stored === null || stored === undefined) return 0;
    return readNumericLevel(stored) ?? 0;
  }

  function normalizeCreditStep(row, materialPlan) {
    if (!row || !row.itemHrid) return null;
    const remainingMissing = Math.ceil(nonNegativeNumber(row.remainingMissing ?? row.missing));
    const automaticExchange = row.guildTokenExchange ? null : row.autoGuildTokenExchange;
    const hasAutomaticExchange = Boolean(
      automaticExchange &&
      positiveInteger(automaticExchange.batches) &&
      positiveInteger(automaticExchange.spentGuildTokens) &&
      positiveInteger(automaticExchange.actualCredits)
    );
    if (remainingMissing <= 0 && !hasAutomaticExchange) return null;
    const materialStep = materialPlan
      ? (() => {
          const itemCount = positiveInteger(materialPlan.itemCount) || 0;
          const creditCount = positiveInteger(materialPlan.creditCount) || 0;
          const missingForMaterial =
            remainingMissing > 0 ? remainingMissing : Math.ceil(nonNegativeNumber(row.missing));
          const batches =
            positiveInteger(materialPlan.batches) || (creditCount ? Math.ceil(missingForMaterial / creditCount) : 0);
          return {
            creditItemHrid: row.itemHrid,
            remainingMissing: missingForMaterial,
            method: "market_item",
            recommendedItemHrid: materialPlan.itemHrid || null,
            batches,
            requiredItems: positiveInteger(materialPlan.requiredItems) || batches * itemCount,
            actualCredits: positiveInteger(materialPlan.actualCredits) || batches * creditCount,
            itemCount,
            creditCount
          };
        })()
      : null;
    if (row.guildTokenExchange || hasAutomaticExchange) {
      const exchange = row.guildTokenExchange || automaticExchange;
      return {
        creditItemHrid: row.itemHrid,
        remainingMissing: hasAutomaticExchange ? Math.ceil(nonNegativeNumber(row.missing)) : remainingMissing,
        method: "guild_token",
        manualTokenMode: Boolean(row.guildTokenExchange),
        recommendedItemHrid: GUILD_TOKEN_HRID,
        batches: positiveInteger(exchange.batches) || 0,
        requiredItems: positiveInteger(exchange.requiredGuildTokens) || positiveInteger(exchange.spentGuildTokens) || 0,
        actualCredits: positiveInteger(exchange.actualCredits) || 0,
        itemCount: positiveInteger(exchange.guildTokenCount) || 0,
        creditCount: positiveInteger(exchange.creditCount) || 0,
        fallbackMaterialStep: row.guildTokenExchange ? null : materialStep
      };
    }
    if (!materialStep || !materialStep.recommendedItemHrid || !materialStep.itemCount || !materialStep.creditCount) {
      return {
        creditItemHrid: row.itemHrid,
        remainingMissing,
        method: "unavailable",
        recommendedItemHrid: null,
        batches: 0,
        requiredItems: 0,
        actualCredits: 0,
        itemCount: 0,
        creditCount: 0,
        fallbackMaterialStep: null
      };
    }
    return { ...materialStep, manualTokenMode: false, fallbackMaterialStep: null };
  }

  function reconcileShrineEstimateWithLiveInventory(estimate, characterItems, characterItemMarks = null) {
    if (!estimate || !Array.isArray(estimate.rows) || !Array.isArray(characterItems)) return estimate;
    let changed = false;
    const rows = estimate.rows.map((row) => {
      if (!row || typeof row.itemHrid !== "string") return row;
      const liveOwned = unlockedUnenhancedCount(characterItems, row.itemHrid, characterItemMarks);
      if (liveOwned === null) return row;
      const prevOwned = nonNegativeInteger(row.owned) ?? 0;
      if (liveOwned === prevOwned) return row;
      changed = true;
      const required = Math.max(0, Math.ceil(nonNegativeNumber(row.required)));
      const nextMissing = Math.max(0, required - liveOwned);
      const nextRow = { ...row, owned: liveOwned, missing: nextMissing };
      if (row.guildTokenExchange) {
        const creditCount = positiveInteger(row.guildTokenExchange.creditCount) || 1;
        const guildTokenCount = positiveInteger(row.guildTokenExchange.guildTokenCount) || 1;
        const batches = nextMissing > 0 ? Math.ceil(nextMissing / creditCount) : 0;
        nextRow.guildTokenExchange =
          batches > 0
            ? {
                ...row.guildTokenExchange,
                batches,
                actualCredits: batches * creditCount,
                requiredGuildTokens: batches * guildTokenCount
              }
            : null;
      }
      if (row.autoGuildTokenExchange) {
        const creditCount = positiveInteger(row.autoGuildTokenExchange.creditCount) || 1;
        const guildTokenCount = positiveInteger(row.autoGuildTokenExchange.guildTokenCount) || 1;
        const prevBatches = positiveInteger(row.autoGuildTokenExchange.batches) || 0;
        const neededBatches = nextMissing > 0 ? Math.ceil(nextMissing / creditCount) : 0;
        const batches = Math.min(prevBatches, neededBatches);
        nextRow.autoGuildTokenExchange =
          batches > 0
            ? {
                ...row.autoGuildTokenExchange,
                batches,
                actualCredits: batches * creditCount,
                coveredCredits: Math.min(nextMissing, batches * creditCount),
                spentGuildTokens: batches * guildTokenCount
              }
            : null;
      }
      if ("remainingMissing" in row) {
        const autoCovered = nextRow.autoGuildTokenExchange
          ? nonNegativeNumber(nextRow.autoGuildTokenExchange.coveredCredits)
          : 0;
        nextRow.remainingMissing = Math.max(0, nextMissing - autoCovered);
      }
      return nextRow;
    });
    return changed ? { ...estimate, rows } : estimate;
  }

  function planShrineStep(snapshot, runtime = {}) {
    const data = snapshot && typeof snapshot === "object" ? snapshot : {};
    const pending = runtime.pending || null;
    const notice = runtime.notice || null;
    const caps = data.capabilities || {};
    const plans = (Array.isArray(data.plans) ? data.plans : [])
      .filter((plan) => plan && typeof plan.guildBuffHrid === "string" && positiveInteger(plan.targetLevel))
      .map((plan) => ({
        guildBuffHrid: plan.guildBuffHrid,
        shrineHrid: String(plan.shrineHrid || ""),
        domain: plan.domain === "combat" ? "combat" : "life",
        label: String(plan.label || plan.guildBuffHrid),
        currentLevel: Math.max(0, Math.floor(Number(plan.currentLevel) || 0)),
        targetLevel: positiveInteger(plan.targetLevel),
        cap: nonNegativeInteger(plan.cap)
      }));

    if (pending) {
      return {
        visible: true,
        phase: "pending",
        inFlight: true,
        canExecute: false,
        canReset: true,
        pendingKind: pending.kind,
        nextStep: null,
        blockReason: "",
        blockData: null,
        notice
      };
    }
    if (data.guildStatus === "none") {
      return {
        visible: plans.length > 0 || Boolean(notice),
        phase: "no_guild",
        inFlight: false,
        canExecute: false,
        canReset: Boolean(notice),
        nextStep: null,
        blockReason: "no_guild",
        blockData: null,
        notice
      };
    }
    if (!plans.length) {
      return {
        visible: Boolean(notice),
        phase: "no_plans",
        inFlight: false,
        canExecute: false,
        canReset: Boolean(notice),
        nextStep: null,
        blockReason: "",
        blockData: null,
        notice
      };
    }
    const targetPlans = plans.filter((plan) => plan.currentLevel < plan.targetLevel);
    if (!targetPlans.length) {
      return {
        visible: true,
        phase: "complete",
        inFlight: false,
        canExecute: false,
        canReset: Boolean(notice),
        nextStep: null,
        blockReason: "",
        blockData: null,
        notice
      };
    }
    if (
      targetPlans.every((plan) => plan.cap !== null && plan.currentLevel >= plan.cap && plan.targetLevel > plan.cap)
    ) {
      return {
        visible: true,
        phase: "above_cap",
        inFlight: false,
        canExecute: false,
        canReset: Boolean(notice),
        nextStep: null,
        blockReason: "above_cap",
        blockData: null,
        notice
      };
    }
    if (!data.estimate || !Array.isArray(data.estimate.rows) || !Array.isArray(data.characterItems)) {
      return {
        visible: true,
        phase: "loading",
        inFlight: false,
        canExecute: false,
        canReset: Boolean(notice),
        nextStep: null,
        blockReason: "loading",
        blockData: null,
        notice
      };
    }

    const creditOrder = Array.isArray(data.creditOrder) ? data.creditOrder : [];
    const creditIndex = new Map(creditOrder.map((hrid, index) => [hrid, index]));
    const creditSet = new Set(creditOrder);
    const materialPlans =
      data.creditMaterialPlans && typeof data.creditMaterialPlans === "object" ? data.creditMaterialPlans : {};
    const missingCredits = data.estimate.rows
      .filter((row) => creditSet.has(row && row.itemHrid))
      .map((row) => normalizeCreditStep(row, materialPlans[row.itemHrid]))
      .filter(Boolean)
      .sort(
        (left, right) =>
          (creditIndex.get(left.creditItemHrid) ?? Number.MAX_SAFE_INTEGER) -
          (creditIndex.get(right.creditItemHrid) ?? Number.MAX_SAFE_INTEGER)
      );
    const guildTokenRow = data.estimate.rows.find((row) => row && row.itemHrid === GUILD_TOKEN_HRID);
    const shrineRequiredTokens = Math.max(0, Math.floor(Number(guildTokenRow && guildTokenRow.shrineRequired) || 0));
    const marks = data.characterItemMarks || null;

    const upgradablePlans = targetPlans.filter(
      (plan) => plan.cap !== null && plan.currentLevel < plan.cap && plan.currentLevel < plan.targetLevel
    );
    const remainingUpgradeSteps = upgradablePlans.reduce(
      (sum, plan) => sum + Math.max(0, Math.min(plan.targetLevel, plan.cap) - plan.currentLevel),
      0
    );
    const remainingCreditSteps = missingCredits.reduce(
      (sum, step) => sum + Math.max(1, Math.ceil((step.batches || 1) / MAX_EXCHANGE_BATCH_COUNT)),
      0
    );

    // Phase A: Exchange missing guild credits one color at a time in CREDIT_TYPES order.
    if (missingCredits.length > 0) {
      const creditStep = missingCredits[0];
      const evaluateMaterialStep = (step) => {
        if (!step || !step.recommendedItemHrid || !step.itemCount || !step.creditCount) {
          return {
            visible: true,
            phase: "blocked",
            inFlight: false,
            canExecute: false,
            canReset: Boolean(notice),
            nextStep: null,
            blockReason: "no_material_plan",
            blockData: { creditItemHrid: creditStep.creditItemHrid },
            notice
          };
        }
        const itemHrid = step.recommendedItemHrid;
        if (isItemLockedAtZero(marks, itemHrid)) {
          return {
            visible: true,
            phase: "blocked",
            inFlight: false,
            canExecute: false,
            canReset: Boolean(notice),
            nextStep: null,
            blockReason: "item_locked",
            blockData: { itemHrid, creditItemHrid: step.creditItemHrid },
            notice
          };
        }
        const owned = unlockedUnenhancedCount(data.characterItems, itemHrid, marks) || 0;
        const convertibleBatches = Math.floor(owned / step.itemCount);
        const batchCount = Math.min(step.batches, convertibleBatches, MAX_EXCHANGE_BATCH_COUNT);
        if (batchCount >= 1) {
          if (caps.canExchangeGuildCredits === false) {
            return {
              visible: true,
              phase: "blocked",
              inFlight: false,
              canExecute: false,
              canReset: Boolean(notice),
              nextStep: null,
              blockReason: "capability_unavailable",
              blockData: null,
              notice
            };
          }
          return {
            visible: true,
            phase: "exchange_credit",
            inFlight: false,
            canExecute: true,
            canReset: Boolean(notice),
            nextStep: {
              kind: "exchange_credit",
              method: "market_item",
              itemHrid,
              creditItemHrid: step.creditItemHrid,
              batchCount,
              spendItems: batchCount * step.itemCount,
              gainCredits: batchCount * step.creditCount,
              totalBatches: step.batches,
              isPartial: batchCount < step.batches,
              remainingSteps: remainingCreditSteps + remainingUpgradeSteps
            },
            blockReason: "",
            blockData: null,
            notice
          };
        }
        // Insufficient unlocked +0 material in inventory: degrade to marketplace navigation + prefill.
        const buyQuantity = Math.max(1, step.requiredItems - owned);
        return {
          visible: true,
          phase: "open_market",
          inFlight: false,
          canExecute: caps.canGoToMarketplace !== false,
          canReset: Boolean(notice),
          nextStep: {
            kind: "open_market",
            itemHrid,
            creditItemHrid: step.creditItemHrid,
            buyQuantity,
            missingCredits: step.remainingMissing,
            hasEnhancedOnly: hasEnhancedOnlyInInventory(data.characterItems, itemHrid)
          },
          blockReason: "",
          blockData: null,
          notice
        };
      };

      if (creditStep.method === "guild_token") {
        const tokenLocked = isItemLockedAtZero(marks, GUILD_TOKEN_HRID);
        if (tokenLocked) {
          if (!creditStep.manualTokenMode && creditStep.fallbackMaterialStep) {
            return evaluateMaterialStep(creditStep.fallbackMaterialStep);
          }
          return {
            visible: true,
            phase: "blocked",
            inFlight: false,
            canExecute: false,
            canReset: Boolean(notice),
            nextStep: null,
            blockReason: "item_locked",
            blockData: { itemHrid: GUILD_TOKEN_HRID, creditItemHrid: creditStep.creditItemHrid },
            notice
          };
        }
        const unlockedTokens = unlockedUnenhancedCount(data.characterItems, GUILD_TOKEN_HRID, marks) || 0;
        const spendableTokens = Math.max(0, unlockedTokens - shrineRequiredTokens);
        const convertibleBatches = creditStep.itemCount > 0 ? Math.floor(spendableTokens / creditStep.itemCount) : 0;
        const batchCount = Math.min(creditStep.batches, convertibleBatches, MAX_EXCHANGE_BATCH_COUNT);
        if (batchCount >= 1) {
          if (caps.canExchangeGuildCredits === false) {
            return {
              visible: true,
              phase: "blocked",
              inFlight: false,
              canExecute: false,
              canReset: Boolean(notice),
              nextStep: null,
              blockReason: "capability_unavailable",
              blockData: null,
              notice
            };
          }
          return {
            visible: true,
            phase: "exchange_credit",
            inFlight: false,
            canExecute: true,
            canReset: Boolean(notice),
            nextStep: {
              kind: "exchange_credit",
              method: "guild_token",
              itemHrid: GUILD_TOKEN_HRID,
              creditItemHrid: creditStep.creditItemHrid,
              batchCount,
              spendItems: batchCount * creditStep.itemCount,
              gainCredits: batchCount * creditStep.creditCount,
              totalBatches: creditStep.batches,
              isPartial: batchCount < creditStep.batches,
              remainingSteps: remainingCreditSteps + remainingUpgradeSteps
            },
            blockReason: "",
            blockData: null,
            notice
          };
        }
        if (!creditStep.manualTokenMode && creditStep.fallbackMaterialStep) {
          return evaluateMaterialStep(creditStep.fallbackMaterialStep);
        }
        return {
          visible: true,
          phase: "blocked",
          inFlight: false,
          canExecute: false,
          canReset: Boolean(notice),
          nextStep: null,
          blockReason: shrineRequiredTokens > 0 ? "token_reserve" : "token_shortfall",
          blockData: {
            reserve: shrineRequiredTokens,
            owned: unlockedTokens,
            needed: creditStep.itemCount
          },
          notice
        };
      }

      if (creditStep.method === "market_item") return evaluateMaterialStep(creditStep);
      return {
        visible: true,
        phase: "blocked",
        inFlight: false,
        canExecute: false,
        canReset: Boolean(notice),
        nextStep: null,
        blockReason: "no_material_plan",
        blockData: { creditItemHrid: creditStep.creditItemHrid },
        notice
      };
    }

    // Check non-credit blockers (e.g. missing guild tokens for shrine upgrades).
    const blockers = data.estimate.rows
      .filter(
        (row) => row && !creditSet.has(row.itemHrid) && nonNegativeNumber(row.remainingMissing ?? row.missing) > 0
      )
      .map((row) => ({
        itemHrid: row.itemHrid,
        missing: Math.ceil(nonNegativeNumber(row.remainingMissing ?? row.missing))
      }));
    if (blockers.length > 0) {
      return {
        visible: true,
        phase: "blocked",
        inFlight: false,
        canExecute: false,
        canReset: Boolean(notice),
        nextStep: null,
        blockReason: "missing_blocker",
        blockData: { blockers },
        notice
      };
    }
    if (shrineRequiredTokens > 0) {
      if (isItemLockedAtZero(marks, GUILD_TOKEN_HRID)) {
        return {
          visible: true,
          phase: "blocked",
          inFlight: false,
          canExecute: false,
          canReset: Boolean(notice),
          nextStep: null,
          blockReason: "item_locked",
          blockData: { itemHrid: GUILD_TOKEN_HRID },
          notice
        };
      }
      const unlockedTokens = unlockedUnenhancedCount(data.characterItems, GUILD_TOKEN_HRID, marks) || 0;
      if (unlockedTokens < shrineRequiredTokens) {
        return {
          visible: true,
          phase: "blocked",
          inFlight: false,
          canExecute: false,
          canReset: Boolean(notice),
          nextStep: null,
          blockReason: "missing_blocker",
          blockData: { blockers: [{ itemHrid: GUILD_TOKEN_HRID, missing: shrineRequiredTokens - unlockedTokens }] },
          notice
        };
      }
    }

    // Phase B: Upgrade shrines one level per click in targetPlans order.
    if (data.guildBuffLevelsKnown === false) {
      return {
        visible: true,
        phase: "blocked",
        inFlight: false,
        canExecute: false,
        canReset: Boolean(notice),
        nextStep: null,
        blockReason: "buff_levels_unknown",
        blockData: null,
        notice
      };
    }
    if (!upgradablePlans.length) {
      const unknownCap = targetPlans.some((plan) => plan.cap === null);
      return {
        visible: true,
        phase: unknownCap ? "blocked" : "above_cap",
        inFlight: false,
        canExecute: false,
        canReset: Boolean(notice),
        nextStep: null,
        blockReason: unknownCap ? "cap_unknown" : "above_cap",
        blockData: null,
        notice
      };
    }
    if (caps.canBuyGuildBuff === false) {
      return {
        visible: true,
        phase: "blocked",
        inFlight: false,
        canExecute: false,
        canReset: Boolean(notice),
        nextStep: null,
        blockReason: "capability_unavailable",
        blockData: null,
        notice
      };
    }
    const nextPlan = upgradablePlans[0];
    return {
      visible: true,
      phase: "buy_buff",
      inFlight: false,
      canExecute: true,
      canReset: Boolean(notice),
      nextStep: {
        kind: "buy_buff",
        guildBuffHrid: nextPlan.guildBuffHrid,
        label: nextPlan.label,
        currentLevel: nextPlan.currentLevel,
        nextLevel: nextPlan.currentLevel + 1,
        targetLevel: nextPlan.targetLevel,
        cap: nextPlan.cap,
        remainingSteps: remainingUpgradeSteps
      },
      blockReason: "",
      blockData: null,
      notice
    };
  }

  function createShrineStepperController(deps = {}) {
    const getSnapshot = deps.getSnapshot;
    const exchangeGuildCredits = deps.exchangeGuildCredits;
    const buyGuildBuff = deps.buyGuildBuff;
    const openMarketplace = deps.openMarketplace;
    const subscribePacket = typeof deps.subscribePacket === "function" ? deps.subscribePacket : () => () => {};
    const onChange = typeof deps.onChange === "function" ? deps.onChange : () => {};
    const onConfirmed = typeof deps.onConfirmed === "function" ? deps.onConfirmed : () => {};
    const setTimer = deps.setTimeout || ((fn, ms) => setTimeout(fn, ms));
    const clearTimer = deps.clearTimeout || ((id) => clearTimeout(id));
    const setPoll = deps.setInterval || ((fn, ms) => setInterval(fn, ms));
    const clearPoll = deps.clearInterval || ((id) => clearInterval(id));
    const nowFn = deps.now || (() => Date.now());
    const timeoutMs = positiveInteger(deps.timeoutMs) || ACTION_TIMEOUT_MS;
    const pollMs = positiveInteger(deps.pollMs) || POLL_INTERVAL_MS;

    let destroyed = false;
    let pending = null;
    let notice = null;
    let timeoutId = 0;
    let pollId = 0;

    function clearPending() {
      pending = null;
      if (timeoutId) {
        clearTimer(timeoutId);
        timeoutId = 0;
      }
      if (pollId) {
        clearPoll(pollId);
        pollId = 0;
      }
    }

    function getView(snapshotOverride = null) {
      const snap = snapshotOverride || (typeof getSnapshot === "function" ? getSnapshot() : null);
      return planShrineStep(snap, { pending, notice });
    }

    function checkConfirmation(snap) {
      if (!pending || !snap) return false;
      if (pending.kind === "exchange_credit") {
        const afterCredit = unlockedUnenhancedCount(snap.characterItems, pending.step.creditItemHrid, null);
        const afterItem = unlockedUnenhancedCount(snap.characterItems, pending.step.itemHrid, snap.characterItemMarks);
        const creditIncreased =
          afterCredit !== null && pending.beforeCreditCount !== null && afterCredit > pending.beforeCreditCount;
        const itemDecreased =
          afterItem !== null && pending.beforeItemCount !== null && afterItem < pending.beforeItemCount;
        if (!creditIncreased && !itemDecreased) return false;
        clearPending();
        notice = null;
        return true;
      }
      if (pending.kind === "buy_buff") {
        const plan = Array.isArray(snap.plans)
          ? snap.plans.find((entry) => entry && entry.guildBuffHrid === pending.step.guildBuffHrid)
          : null;
        const liveLevel =
          snap.guildBuffLevels != null
            ? readBuffLevel(snap.guildBuffLevels, pending.step.guildBuffHrid)
            : plan
              ? nonNegativeInteger(plan.currentLevel)
              : null;
        if (liveLevel === null || liveLevel < pending.beforeLevel + 1) return false;
        clearPending();
        notice = null;
        return true;
      }
      return false;
    }

    function sync(snapshotOverride = null) {
      if (destroyed) return false;
      const snap = snapshotOverride || (typeof getSnapshot === "function" ? getSnapshot() : null);
      const changed = checkConfirmation(snap);
      if (changed) {
        onConfirmed(snap);
        onChange(getView(snap));
      }
      return changed;
    }

    const unsubscribe = subscribePacket((type, message) => {
      if (destroyed) return;
      if (type === "error" && pending) {
        clearPending();
        const rawMessage = String((message && (message.message || message.error || message.errorMessage)) || "").trim();
        notice = {
          key: rawMessage ? "shrineStepServerError" : "shrineStepServerErrorGeneric",
          values: rawMessage ? { message: rawMessage } : {},
          isWarn: true,
          rawMessage
        };
        onChange(getView());
        return;
      }
      if (pending) sync();
    });

    function startWaitTimers() {
      timeoutId = setTimer(() => {
        timeoutId = 0;
        if (destroyed || !pending) return;
        clearPending();
        notice = { key: "shrineStepTimeout", values: {}, isWarn: true };
        onChange(getView());
      }, timeoutMs);
      pollId = setPoll(() => {
        if (destroyed || !pending) {
          if (pollId) {
            clearPoll(pollId);
            pollId = 0;
          }
          return;
        }
        sync();
      }, pollMs);
    }

    function trigger() {
      if (destroyed || pending) return false;
      const snap = typeof getSnapshot === "function" ? getSnapshot() : null;
      const view = planShrineStep(snap, { pending: null, notice: null });
      if (!view.canExecute || !view.nextStep) {
        onChange(getView(snap));
        return false;
      }
      const step = view.nextStep;
      notice = null;
      if (step.kind === "open_market") {
        const ok = typeof openMarketplace === "function" && openMarketplace(step.itemHrid, step.buyQuantity) !== false;
        notice = ok
          ? {
              key: "shrineStepMarketOpened",
              values: { items: step.buyQuantity, itemHrid: step.itemHrid },
              isWarn: false
            }
          : { key: "shrineStepDispatchFailed", values: {}, isWarn: true };
        onChange(getView(snap));
        return ok;
      }
      if (step.kind === "exchange_credit") {
        pending = {
          kind: "exchange_credit",
          step,
          beforeCreditCount: unlockedUnenhancedCount(snap.characterItems, step.creditItemHrid, null),
          beforeItemCount: unlockedUnenhancedCount(snap.characterItems, step.itemHrid, snap.characterItemMarks),
          sentAt: nowFn()
        };
        onChange(getView(snap));
        let sent = false;
        try {
          sent =
            typeof exchangeGuildCredits === "function" &&
            exchangeGuildCredits(step.itemHrid, step.creditItemHrid, step.batchCount) === true;
        } catch (_) {
          sent = false;
        }
        if (!sent) {
          clearPending();
          notice = { key: "shrineStepDispatchFailed", values: {}, isWarn: true };
          onChange(getView(snap));
          return false;
        }
        startWaitTimers();
        return true;
      }
      if (step.kind === "buy_buff") {
        pending = {
          kind: "buy_buff",
          step,
          beforeLevel: step.currentLevel,
          sentAt: nowFn()
        };
        onChange(getView(snap));
        let sent = false;
        try {
          sent = typeof buyGuildBuff === "function" && buyGuildBuff(step.guildBuffHrid, step.currentLevel) === true;
        } catch (_) {
          sent = false;
        }
        if (!sent) {
          clearPending();
          notice = { key: "shrineStepDispatchFailed", values: {}, isWarn: true };
          onChange(getView(snap));
          return false;
        }
        startWaitTimers();
        return true;
      }
      return false;
    }

    function reset() {
      const had = Boolean(pending || notice);
      clearPending();
      notice = null;
      if (had && !destroyed) onChange(getView());
      return had;
    }

    function dispose() {
      destroyed = true;
      clearPending();
      unsubscribe();
    }

    return {
      getView,
      sync,
      trigger,
      reset,
      dispose,
      isInFlight: () => Boolean(pending)
    };
  }

  return {
    MAX_EXCHANGE_BATCH_COUNT,
    ACTION_TIMEOUT_MS,
    POLL_INTERVAL_MS,
    isItemLockedAtZero,
    unlockedUnenhancedCount,
    hasEnhancedOnlyInInventory,
    readBuffLevel,
    reconcileShrineEstimateWithLiveInventory,
    planShrineStep,
    createShrineStepperController
  };
});
