(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function positiveInteger(value) {
    const number = Number(value);
    return Number.isSafeInteger(number) && number > 0 ? number : null;
  }

  const DEFAULT_GUILD_TOKEN_BUDGET_SNAP_PERCENTAGES = [20, 40, 50, 60, 80, 100];
  const zhCollator = new Intl.Collator("zh-CN");
  const conversionsCache = new WeakMap();

  function guildTokenBudgetPercentage(value, maximum) {
    const max = Math.max(0, Math.floor(Number(maximum) || 0));
    if (!max) return 0;
    const clamped = Math.min(max, Math.max(0, Math.floor(Number(value) || 0)));
    return Math.round((clamped / max) * 100);
  }

  function snapGuildTokenBudget(rawValue, maximum, options = {}) {
    const max = Math.max(0, Math.floor(Number(maximum) || 0));
    const value = Math.min(max, Math.max(0, Math.floor(Number(rawValue) || 0)));
    if (!max) return { value: 0, percentage: 0, snappedTo: null };
    const snapPercentages = (
      Array.isArray(options.snapPercentages) ? options.snapPercentages : DEFAULT_GUILD_TOKEN_BUDGET_SNAP_PERCENTAGES
    )
      .map(Number)
      .filter((percentage) => Number.isFinite(percentage) && percentage > 0 && percentage <= 100);
    const threshold = Math.max(0, Number(options.thresholdPercentage ?? 2.5) || 0);
    const rawPercentage = (value / max) * 100;
    const snappedTo = snapPercentages.reduce((nearest, percentage) => {
      if (nearest === null) return percentage;
      return Math.abs(percentage - rawPercentage) < Math.abs(nearest - rawPercentage) ? percentage : nearest;
    }, null);
    if (snappedTo === null || Math.abs(snappedTo - rawPercentage) > threshold) {
      return { value, percentage: guildTokenBudgetPercentage(value, max), snappedTo: null };
    }
    const snappedValue = Math.min(max, Math.max(0, Math.round((max * snappedTo) / 100)));
    return { value: snappedValue, percentage: guildTokenBudgetPercentage(snappedValue, max), snappedTo };
  }

  function normalizeAsks(orderBook) {
    if (!orderBook || !Array.isArray(orderBook.asks)) return [];
    return orderBook.asks
      .map((ask) => ({ price: Number(ask.price), quantity: Number(ask.quantity) }))
      .filter(
        (ask) => Number.isFinite(ask.price) && ask.price >= 0 && Number.isSafeInteger(ask.quantity) && ask.quantity > 0
      )
      .sort((left, right) => left.price - right.price);
  }

  function quoteAsks(orderBook, requestedQuantity) {
    const quantity = positiveInteger(requestedQuantity);
    if (!quantity)
      return { status: "invalid_quantity", requestedQuantity, availableQuantity: 0, cost: null, fills: [] };

    let remaining = quantity;
    let cost = 0;
    let availableQuantity = 0;
    const fills = [];

    for (const ask of normalizeAsks(orderBook)) {
      availableQuantity += ask.quantity;
      if (remaining === 0) continue;
      const take = Math.min(remaining, ask.quantity);
      cost += take * ask.price;
      fills.push({ price: ask.price, quantity: take });
      remaining -= take;
    }

    if (remaining > 0) {
      return { status: "insufficient_depth", requestedQuantity: quantity, availableQuantity, cost: null, fills };
    }
    return { status: "ok", requestedQuantity: quantity, availableQuantity, cost, fills };
  }

  function evaluateConversion(conversion, orderBook, targetCredits) {
    const target = positiveInteger(targetCredits);
    const itemCount = positiveInteger(conversion && conversion.itemCount);
    const creditCount = positiveInteger(conversion && conversion.creditCount);
    if (!target || !itemCount || !creditCount) {
      return { status: "invalid_conversion", conversion, targetCredits };
    }

    const batches = Math.ceil(target / creditCount);
    const requiredItems = batches * itemCount;
    const actualCredits = batches * creditCount;
    const quote = quoteAsks(orderBook, requiredItems);
    const base = {
      status: quote.status,
      itemHrid: conversion.itemHrid,
      itemName: conversion.itemName || conversion.itemHrid,
      creditItemHrid: conversion.creditItemHrid,
      itemCount,
      creditCount,
      targetCredits: target,
      batches,
      requiredItems,
      actualCredits,
      availableQuantity: quote.availableQuantity,
      fills: quote.fills,
      buyerFee: 0
    };
    if (quote.status !== "ok") return { ...base, cost: null, costPerCredit: null };
    return { ...base, cost: quote.cost, costPerCredit: quote.cost / actualCredits };
  }

  function rankConversions(conversions, orderBooks, targetCredits) {
    return conversions
      .map((conversion) => evaluateConversion(conversion, orderBooks[conversion.itemHrid], targetCredits))
      .sort((left, right) => {
        if (left.status === "ok" && right.status !== "ok") return -1;
        if (right.status === "ok" && left.status !== "ok") return 1;
        if (left.status !== "ok" || right.status !== "ok") return zhCollator.compare(left.itemName, right.itemName);
        return (
          left.costPerCredit - right.costPerCredit ||
          left.cost - right.cost ||
          zhCollator.compare(left.itemName, right.itemName)
        );
      });
  }

  function rankGuildTokenCreditValues(exchangeRules, rankedCredits) {
    const rankings = rankedCredits && typeof rankedCredits === "object" ? rankedCredits : {};
    return (Array.isArray(exchangeRules) ? exchangeRules : []).map((rule) => {
      const guildTokenCount = positiveInteger(rule && rule.guildTokenCount);
      const creditCount = positiveInteger(rule && rule.creditCount);
      const creditItemHrid = rule && rule.creditItemHrid;
      if (!guildTokenCount || !creditCount || !creditItemHrid) {
        return { status: "invalid_rule", rule };
      }
      const best = (Array.isArray(rankings[creditItemHrid]) ? rankings[creditItemHrid] : []).find(
        (result) => result && result.status === "ok" && Number.isFinite(result.costPerCredit)
      );
      if (!best) {
        return { status: "unpriced", guildTokenCount, creditCount, creditItemHrid };
      }
      return {
        status: "ok",
        guildTokenCount,
        creditCount,
        creditItemHrid,
        // A token's value is based on the exchange rule's credit quantity, not
        // the minimum purchasable batch. This avoids overstating sparse credits.
        goldValue: best.costPerCredit * creditCount,
        goldValuePerToken: (best.costPerCredit * creditCount) / guildTokenCount,
        bestItemHrid: best.itemHrid,
        bestItemName: best.itemName
      };
    });
  }

  function evaluateBudgetConversion(conversion, buyPrice, budget) {
    const itemCount = positiveInteger(conversion && conversion.itemCount);
    const creditCount = positiveInteger(conversion && conversion.creditCount);
    const price = Number(buyPrice);
    const availableBudget = Number(budget);
    if (
      !itemCount ||
      !creditCount ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(availableBudget) ||
      availableBudget < 0
    ) {
      return { status: "invalid_conversion", conversion, buyPrice, budget };
    }

    const batchCost = itemCount * price;
    const batches = Math.floor(availableBudget / batchCost);
    const requiredItems = batches * itemCount;
    const actualCredits = batches * creditCount;
    const cost = requiredItems * price;
    return {
      status: actualCredits > 0 ? "ok" : "unaffordable",
      itemHrid: conversion.itemHrid,
      itemName: conversion.itemName || conversion.itemHrid,
      creditItemHrid: conversion.creditItemHrid,
      itemCount,
      creditCount,
      buyPrice: price,
      budget: availableBudget,
      batches,
      requiredItems,
      actualCredits,
      cost,
      remainingBudget: availableBudget - cost,
      costPerCredit: batchCost / creditCount,
      buyerFee: 0
    };
  }

  function bestConversionForBudget(conversions, buyPrices, budget) {
    let best = null;
    for (const conversion of Array.isArray(conversions) ? conversions : []) {
      const candidate = evaluateBudgetConversion(conversion, buyPrices && buyPrices[conversion.itemHrid], budget);
      if (candidate.status !== "ok") continue;
      if (
        !best ||
        candidate.actualCredits > best.actualCredits ||
        (candidate.actualCredits === best.actualCredits &&
          (candidate.costPerCredit < best.costPerCredit ||
            (candidate.costPerCredit === best.costPerCredit &&
              (candidate.cost < best.cost ||
                (candidate.cost === best.cost && zhCollator.compare(candidate.itemName, best.itemName) < 0)))))
      ) {
        best = candidate;
      }
    }
    return best;
  }

  function estimateSaleReplacement(options) {
    const selectedConversion = options && options.selectedConversion;
    const batches = positiveInteger(options && options.batches);
    const selectedItemCount = positiveInteger(selectedConversion && selectedConversion.itemCount);
    const selectedCreditCount = positiveInteger(selectedConversion && selectedConversion.creditCount);
    if (!batches || !selectedItemCount || !selectedCreditCount) {
      return { status: "invalid_selection", options };
    }

    const directCredits = batches * selectedCreditCount;
    const sale = calculateSaleProceeds(
      batches * selectedItemCount,
      options && options.sellPrice,
      options && options.sellerTaxRate
    );
    if (sale.status !== "ok") return { status: sale.status, directCredits, sale };

    const best = bestConversionForBudget(options && options.conversions, options && options.buyPrices, sale.net);
    if (!best) return { status: "no_affordable_conversion", directCredits, sale, best: null };
    if (best.itemHrid === selectedConversion.itemHrid) {
      return { status: "already_optimal", directCredits, sale, best, creditDifference: 0 };
    }

    return {
      status: "ok",
      directCredits,
      sale,
      best,
      creditDifference: best.actualCredits - directCredits
    };
  }

  function calculateSaleProceeds(quantity, sellPrice, sellerTaxRate) {
    const itemQuantity = positiveInteger(quantity);
    const price = Number(sellPrice);
    const taxRate = Number(sellerTaxRate);
    if (
      !itemQuantity ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(taxRate) ||
      taxRate < 0 ||
      taxRate >= 1
    ) {
      return { status: "invalid_sale", quantity, sellPrice, sellerTaxRate, gross: null, tax: null, net: null };
    }
    const gross = itemQuantity * price;
    const tax = Math.floor(gross * taxRate);
    return {
      status: "ok",
      quantity: itemQuantity,
      sellPrice: price,
      sellerTaxRate: taxRate,
      gross,
      tax,
      net: gross - tax
    };
  }

  function snapshotMarketPrice(snapshot, itemHrid, enhancementLevel, field) {
    const level = Number(enhancementLevel);
    if (!itemHrid || !Number.isSafeInteger(level) || level < 0 || (field !== "a" && field !== "b")) return null;
    const entry =
      snapshot && snapshot.marketData && snapshot.marketData[itemHrid] && snapshot.marketData[itemHrid][String(level)];
    const price = Number(entry && entry[field]);
    return Number.isFinite(price) && price > 0 ? price : null;
  }

  function formatCompactCost(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "-";
    const rounded = Math.round(number);
    if (rounded < 10000) return String(rounded);
    const thousands = Math.round(rounded / 1000);
    if (thousands < 10000) return `${thousands}k`;
    return `${Math.round(rounded / 1000000)}m`;
  }

  function compareVersions(currentVersion, latestVersion) {
    const parse = (value) => (String(value || "").match(/\d+/g) || []).map(Number);
    const current = parse(currentVersion);
    const latest = parse(latestVersion);
    const length = Math.max(current.length, latest.length);
    for (let index = 0; index < length; index += 1) {
      const difference = (current[index] || 0) - (latest[index] || 0);
      if (difference !== 0) return difference;
    }
    return 0;
  }

  function selectGuildShrineAutofillScope(options = {}) {
    const entries = Array.isArray(options.entries) ? options.entries : [];
    const plans = Array.isArray(options.plans) ? options.plans : [];
    const domain = options.domain === "combat" ? "combat" : options.domain === "life" ? "life" : null;
    if (!domain) return { eligibleEntries: [], preservedPlans: plans.slice() };

    const excludedSource = options.excludedGuildBuffHrids;
    const excludedGuildBuffHrids = new Set(
      excludedSource && typeof excludedSource !== "string" && typeof excludedSource[Symbol.iterator] === "function"
        ? excludedSource
        : []
    );
    const entriesByHrid = new Map(
      entries.filter((entry) => entry && typeof entry.hrid === "string").map((entry) => [entry.hrid, entry])
    );
    const entryDomain = (entry) => (entry && entry.detail && entry.detail.isCombat === true ? "combat" : "life");
    const eligibleEntries = entries.filter(
      (entry) =>
        entry &&
        typeof entry.hrid === "string" &&
        entryDomain(entry) === domain &&
        !excludedGuildBuffHrids.has(entry.hrid)
    );
    const preservedPlans = plans.filter((plan) => {
      const guildBuffHrid = plan && plan.guildBuffHrid;
      const entry = entriesByHrid.get(guildBuffHrid);
      return !entry || entryDomain(entry) !== domain || excludedGuildBuffHrids.has(guildBuffHrid);
    });
    return { eligibleEntries, preservedPlans };
  }

  function aggregateGuildBuffLevelCosts(levelCosts, startLevel, targetLevel) {
    const start = Number(startLevel);
    const target = Number(targetLevel);
    const costs = Array.isArray(levelCosts)
      ? levelCosts
      : levelCosts && typeof levelCosts === "object"
        ? levelCosts
        : null;
    if (!costs || !Number.isSafeInteger(start) || !Number.isSafeInteger(target) || start < 0 || target <= start) {
      return { status: "invalid_range", startLevel, targetLevel, totals: [] };
    }

    const maxLevel = Array.isArray(costs)
      ? costs.length - 1
      : Math.max(...Object.keys(costs).map(Number).filter(Number.isSafeInteger));
    if (!Number.isSafeInteger(maxLevel) || target > maxLevel) {
      return { status: "invalid_range", startLevel: start, targetLevel: target, maxLevel, totals: [] };
    }

    const totals = new Map();
    const add = (itemHrid, count) => {
      const quantity = Number(count);
      if (!itemHrid || !Number.isFinite(quantity) || quantity <= 0) return;
      totals.set(itemHrid, (totals.get(itemHrid) || 0) + quantity);
    };

    for (let level = start + 1; level <= target; level += 1) {
      const cost = costs[level];
      if (!cost || typeof cost !== "object") {
        return {
          status: "missing_cost",
          startLevel: start,
          targetLevel: target,
          maxLevel,
          missingLevel: level,
          totals: []
        };
      }
      add("/items/guild_token", cost.guildTokenCost);
      for (const creditCost of cost.creditCosts || []) add(creditCost.itemHrid, creditCost.count);
    }

    return {
      status: "ok",
      startLevel: start,
      targetLevel: target,
      maxLevel,
      totals: [...totals.entries()]
        .map(([itemHrid, count]) => ({ itemHrid, count }))
        .sort((left, right) => left.itemHrid.localeCompare(right.itemHrid))
    };
  }

  function aggregateGuildBuffPlans(plans) {
    if (!Array.isArray(plans) || plans.length === 0) return { status: "invalid_plans", plans: [], totals: [] };

    const totals = new Map();
    const results = [];
    for (let index = 0; index < plans.length; index += 1) {
      const plan = plans[index];
      const result = aggregateGuildBuffLevelCosts(
        plan && plan.levelCosts,
        plan && plan.startLevel,
        plan && plan.targetLevel
      );
      if (result.status !== "ok")
        return { status: "invalid_plan", planIndex: index, result, plans: results, totals: [] };
      results.push({ ...result, id: plan && plan.id, guildBuffHrid: plan && plan.guildBuffHrid });
      for (const item of result.totals) totals.set(item.itemHrid, (totals.get(item.itemHrid) || 0) + item.count);
    }

    return {
      status: "ok",
      plans: results,
      totals: [...totals.entries()]
        .map(([itemHrid, count]) => ({ itemHrid, count }))
        .sort((left, right) => left.itemHrid.localeCompare(right.itemHrid))
    };
  }

  function aggregateGuildBuildingLevelCosts(levelCosts, startLevel, targetLevel) {
    const start = Number(startLevel);
    const target = Number(targetLevel);
    const costs = Array.isArray(levelCosts)
      ? levelCosts
      : levelCosts && typeof levelCosts === "object"
        ? levelCosts
        : null;
    if (!costs || !Number.isSafeInteger(start) || !Number.isSafeInteger(target) || start < 0 || target <= start) {
      return { status: "invalid_range", startLevel, targetLevel, totalCost: 0, steps: [] };
    }
    const maxLevel = Array.isArray(costs)
      ? costs.length - 1
      : Math.max(...Object.keys(costs).map(Number).filter(Number.isSafeInteger));
    if (!Number.isSafeInteger(maxLevel) || target > maxLevel) {
      return { status: "invalid_range", startLevel: start, targetLevel: target, maxLevel, totalCost: 0, steps: [] };
    }
    const steps = [];
    let totalCost = 0;
    for (let level = start + 1; level <= target; level += 1) {
      const record = costs[level];
      const rawCost = record && (record.guildPointCost ?? record.guildPoints ?? record.cost);
      const cost = Number(rawCost);
      if (rawCost === null || rawCost === undefined || !Number.isFinite(cost) || cost < 0) {
        return {
          status: "missing_cost",
          startLevel: start,
          targetLevel: target,
          maxLevel,
          missingLevel: level,
          totalCost: 0,
          steps: []
        };
      }
      totalCost += cost;
      steps.push({ fromLevel: level - 1, toLevel: level, cost });
    }
    return { status: "ok", startLevel: start, targetLevel: target, maxLevel, totalCost, steps };
  }

  function buildGuildConstructionPlan(plans, availableGuildPoints) {
    const inputPlans = Array.isArray(plans) ? plans : [];
    const hasBudget =
      availableGuildPoints !== null && availableGuildPoints !== undefined && availableGuildPoints !== "";
    const budgetNumber = Number(availableGuildPoints);
    if (hasBudget && (!Number.isFinite(budgetNumber) || budgetNumber < 0)) {
      return { status: "invalid_budget", plans: [], steps: [], totalCost: 0, availableGuildPoints };
    }
    const budget = hasBudget ? Math.floor(budgetNumber) : null;
    const results = [];
    const steps = [];
    let cumulativeCost = 0;
    for (let planIndex = 0; planIndex < inputPlans.length; planIndex += 1) {
      const plan = inputPlans[planIndex] || {};
      const result = aggregateGuildBuildingLevelCosts(plan.levelCosts, plan.startLevel, plan.targetLevel);
      if (result.status !== "ok") {
        return {
          status: "invalid_plan",
          planIndex,
          result,
          plans: results,
          steps: [],
          totalCost: 0,
          availableGuildPoints: budget
        };
      }
      const annotatedSteps = [];
      let affordableStepCount = 0;
      let nextStepShortfall = null;
      for (const step of result.steps) {
        cumulativeCost += step.cost;
        const fitsBudget = budget === null ? null : cumulativeCost <= budget;
        const annotatedStep = {
          ...step,
          id: plan.id,
          buildingHrid: plan.buildingHrid,
          globalIndex: steps.length,
          cumulativeCost,
          fitsBudget,
          remainingGuildPoints: budget === null ? null : budget - cumulativeCost
        };
        steps.push(annotatedStep);
        annotatedSteps.push(annotatedStep);
        if (fitsBudget !== false) affordableStepCount += 1;
        else if (nextStepShortfall === null) nextStepShortfall = cumulativeCost - budget;
      }
      const budgetState =
        budget === null
          ? "unbudgeted"
          : affordableStepCount === annotatedSteps.length
            ? "within"
            : affordableStepCount > 0
              ? "partial"
              : "outside";
      results.push({
        ...result,
        id: plan.id,
        buildingHrid: plan.buildingHrid,
        steps: annotatedSteps,
        budgetState,
        affordableStepCount,
        affordableTargetLevel: result.startLevel + affordableStepCount,
        nextStepShortfall
      });
    }
    const firstOverBudgetIndex = budget === null ? -1 : steps.findIndex((step) => !step.fitsBudget);
    return {
      status: "ok",
      plans: results,
      steps,
      totalCost: cumulativeCost,
      availableGuildPoints: budget,
      remainingGuildPoints: budget === null ? null : budget - cumulativeCost,
      overBudget: budget === null ? false : cumulativeCost > budget,
      affordableStepCount:
        budget === null ? steps.length : firstOverBudgetIndex < 0 ? steps.length : firstOverBudgetIndex,
      firstOverBudgetIndex
    };
  }

  const GUILD_POINT_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const DEFAULT_GUILD_POINT_FORECAST_WEEKS = 6;
  const MIN_GUILD_POINT_FORECAST_WEEKS = 2;
  const MAX_GUILD_POINT_FORECAST_WEEKS = 12;

  function normalizeGuildPointForecastWeeks(value) {
    const weeks = Number(value);
    return Number.isSafeInteger(weeks) &&
      weeks >= MIN_GUILD_POINT_FORECAST_WEEKS &&
      weeks <= MAX_GUILD_POINT_FORECAST_WEEKS
      ? weeks
      : DEFAULT_GUILD_POINT_FORECAST_WEEKS;
  }

  function guildPointObservation(value) {
    const lifetimePoints = Number(value && value.lifetimePoints);
    const availablePoints = Number(value && value.availablePoints);
    const observedAt = Number(value && value.observedAt);
    const parsedWeekStart = Date.parse(value && value.weekStartAt);
    const numericWeekStart = Number(value && value.weekStartAt);
    const weekStartAt =
      Number.isSafeInteger(numericWeekStart) && numericWeekStart > 0 ? numericWeekStart : parsedWeekStart;
    if (
      !Number.isSafeInteger(lifetimePoints) ||
      lifetimePoints < 0 ||
      !Number.isSafeInteger(availablePoints) ||
      availablePoints < 0 ||
      !Number.isSafeInteger(observedAt) ||
      observedAt <= 0
    )
      return null;
    return {
      guildId: String((value && value.guildId) || ""),
      lifetimePoints,
      availablePoints,
      weekStartAt: Number.isSafeInteger(weekStartAt) && weekStartAt > 0 ? weekStartAt : null,
      observedAt
    };
  }

  function normalizeGuildPointWeeks(value) {
    const byWeek = new Map();
    for (const record of Array.isArray(value) ? value : []) {
      const weekStartAt = Number(record && record.weekStartAt);
      const earnedPoints = Number(record && record.earnedPoints);
      const observedAt = Number(record && record.observedAt);
      if (
        !Number.isSafeInteger(weekStartAt) ||
        weekStartAt <= 0 ||
        !Number.isSafeInteger(earnedPoints) ||
        earnedPoints < 0
      )
        continue;
      const previous = byWeek.get(weekStartAt);
      byWeek.set(weekStartAt, {
        weekStartAt,
        earnedPoints: previous ? previous.earnedPoints + earnedPoints : earnedPoints,
        complete: Boolean((previous && previous.complete) || (record && record.complete)),
        coverage:
          record?.coverage === "verified" && (!previous || previous.coverage === "verified") ? "verified" : "partial",
        ...(record && ["tracked", "manual", "estimated"].includes(record.source)
          ? { source: record.source }
          : previous && previous.source
            ? { source: previous.source }
            : {}),
        observedAt:
          Number.isSafeInteger(observedAt) && observedAt > 0
            ? Math.max(previous ? previous.observedAt : 0, observedAt)
            : previous
              ? previous.observedAt
              : weekStartAt
      });
    }
    return Array.from(byWeek.values()).sort((left, right) => left.weekStartAt - right.weekStartAt);
  }

  function normalizeManualGuildPointWeeks(value) {
    const byWeek = new Map();
    for (const record of Array.isArray(value) ? value : []) {
      const weekStartAt = Number(record && record.weekStartAt);
      const earnedPoints = Number(record && record.earnedPoints);
      const observedAt = Number(record && record.observedAt);
      if (
        !Number.isSafeInteger(weekStartAt) ||
        weekStartAt <= 0 ||
        !Number.isSafeInteger(earnedPoints) ||
        earnedPoints < 0
      )
        continue;
      byWeek.set(weekStartAt, {
        weekStartAt,
        earnedPoints,
        observedAt: Number.isSafeInteger(observedAt) && observedAt > 0 ? observedAt : weekStartAt
      });
    }
    return Array.from(byWeek.values()).sort((left, right) => left.weekStartAt - right.weekStartAt);
  }

  function normalizedGuildPointHistory(history) {
    const source = history && typeof history === "object" ? history : {};
    return {
      guildId: String(source.guildId || ""),
      lastObservation: guildPointObservation(source.lastObservation),
      weeks: normalizeGuildPointWeeks(source.weeks),
      manualWeeks: normalizeManualGuildPointWeeks(source.manualWeeks)
    };
  }

  function recordGuildPointObservation(history, rawObservation) {
    const observation = guildPointObservation(rawObservation);
    const previousHistory = normalizedGuildPointHistory(history);
    const { weeks, manualWeeks, lastObservation } = previousHistory;
    const guildId = String(previousHistory.guildId || (lastObservation && lastObservation.guildId) || "");
    if (!observation) return { changed: false, history: { guildId, lastObservation, weeks, manualWeeks } };

    const previousGuildId = String((lastObservation && lastObservation.guildId) || previousHistory.guildId || "");
    const guildChanged = Boolean(previousGuildId && observation.guildId && previousGuildId !== observation.guildId);
    if (!lastObservation || guildChanged || observation.lifetimePoints < lastObservation.lifetimePoints) {
      return {
        changed: true,
        history: {
          guildId: observation.guildId,
          lastObservation: observation,
          weeks: guildChanged || observation.lifetimePoints < (lastObservation?.lifetimePoints ?? 0) ? [] : weeks,
          manualWeeks: guildChanged ? [] : manualWeeks
        }
      };
    }

    const weekChanged = observation.weekStartAt !== lastObservation.weekStartAt;
    if (
      observation.weekStartAt &&
      lastObservation.weekStartAt &&
      observation.weekStartAt < lastObservation.weekStartAt
    ) {
      return {
        changed: false,
        history: { guildId: observation.guildId || guildId, lastObservation, weeks, manualWeeks }
      };
    }

    const earnedPoints = observation.lifetimePoints - lastObservation.lifetimePoints;
    if (!observation.weekStartAt && !lastObservation.weekStartAt) {
      return {
        changed: false,
        history: { guildId: observation.guildId || guildId, lastObservation, weeks, manualWeeks }
      };
    }

    const officialWeekGap =
      observation.weekStartAt && lastObservation.weekStartAt
        ? observation.weekStartAt - lastObservation.weekStartAt
        : null;
    const completedWeek = officialWeekGap !== null && officialWeekGap >= GUILD_POINT_WEEK_MS * 0.5;
    const ambiguousGap = officialWeekGap !== null && officialWeekGap > GUILD_POINT_WEEK_MS * 1.5;
    if (ambiguousGap) {
      return {
        changed: true,
        skippedAmbiguousIncrease: observation.lifetimePoints - lastObservation.lifetimePoints,
        history: {
          guildId: observation.guildId || guildId,
          lastObservation: observation,
          weeks: weeks.map((record) =>
            record.weekStartAt === lastObservation.weekStartAt
              ? { ...record, complete: true, coverage: "partial" }
              : record
          ),
          manualWeeks
        }
      };
    }

    if (!weekChanged && earnedPoints === 0) {
      return {
        changed: false,
        history: { guildId: observation.guildId || guildId, lastObservation, weeks, manualWeeks }
      };
    }
    if (!completedWeek && earnedPoints === 0) {
      return {
        changed: true,
        history: { guildId: observation.guildId || guildId, lastObservation: observation, weeks, manualWeeks }
      };
    }
    const targetWeekStart =
      observation.weekStartAt && lastObservation.weekStartAt && observation.weekStartAt > lastObservation.weekStartAt
        ? lastObservation.weekStartAt
        : observation.weekStartAt || lastObservation.weekStartAt || observation.observedAt;
    const attributedPoints = weekChanged ? 0 : earnedPoints;
    const nextWeeks = normalizeGuildPointWeeks([
      ...weeks,
      {
        weekStartAt: targetWeekStart,
        earnedPoints: attributedPoints,
        complete: completedWeek,
        coverage: "partial",
        observedAt: observation.observedAt
      }
    ]);
    return {
      changed: true,
      recordedPoints: attributedPoints,
      skippedAmbiguousIncrease: weekChanged ? earnedPoints : 0,
      history: {
        guildId: observation.guildId || guildId,
        lastObservation: observation,
        weeks: nextWeeks,
        manualWeeks
      }
    };
  }

  function setManualGuildPointWeek(
    history,
    rawWeekStartAt,
    rawEarnedPoints,
    observedAt,
    firstTrialStartAt,
    options = {}
  ) {
    const normalized = normalizedGuildPointHistory(history);
    const weekStartAt = Number(rawWeekStartAt);
    const earnedPoints = Number(rawEarnedPoints);
    const observed = Number(observedAt);
    const firstTrial = Number(firstTrialStartAt);
    const pastWeekCount = Math.floor((observed - firstTrial) / GUILD_POINT_WEEK_MS);
    const ordinal = (weekStartAt - firstTrial) / GUILD_POINT_WEEK_MS;
    if (
      !Number.isSafeInteger(weekStartAt) ||
      !Number.isSafeInteger(earnedPoints) ||
      earnedPoints < 0 ||
      !Number.isSafeInteger(observed) ||
      !Number.isSafeInteger(firstTrial) ||
      !Number.isInteger(ordinal) ||
      ordinal < 0 ||
      ordinal >= pastWeekCount
    )
      return { status: "invalid", history: normalized };
    if (
      options.allowTrackedOverride !== true &&
      normalized.weeks.some((record) => record.complete && record.weekStartAt === weekStartAt)
    )
      return { status: "tracked", history: normalized };
    return {
      status: "saved",
      history: {
        ...normalized,
        manualWeeks: normalizeManualGuildPointWeeks([
          ...normalized.manualWeeks.filter((record) => record.weekStartAt !== weekStartAt),
          { weekStartAt, earnedPoints, observedAt: observed }
        ])
      }
    };
  }

  function removeManualGuildPointWeek(history, rawWeekStartAt, options = {}) {
    const normalized = normalizedGuildPointHistory(history);
    const weekStartAt = Number(rawWeekStartAt);
    const manualWeeks = normalized.manualWeeks.filter((record) => record.weekStartAt !== weekStartAt);
    // A zero remains a valid observation unless the user explicitly clears it.
    const weeks =
      options.discardZeroTracked === true
        ? normalized.weeks.filter(
            (record) => !(record.weekStartAt === weekStartAt && record.complete && record.earnedPoints === 0)
          )
        : normalized.weeks;
    return {
      changed: manualWeeks.length !== normalized.manualWeeks.length || weeks.length !== normalized.weeks.length,
      history: { ...normalized, weeks, manualWeeks }
    };
  }

  function supplementGuildPointHistory(
    history,
    lifetimePoints,
    currentWeekPoints,
    observedAt,
    firstTrialStartAt,
    options = {}
  ) {
    const normalized = normalizedGuildPointHistory(history);
    // Old generated estimates are disposable; they must never train the model.
    normalized.weeks = normalized.weeks.filter((record) => record.source !== "estimated");
    const firstTrial = Number(firstTrialStartAt);
    const observed = Number(observedAt);
    if (!Number.isSafeInteger(firstTrial) || firstTrial <= 0 || !Number.isSafeInteger(observed) || observed <= 0)
      return { status: "unavailable", history: normalized, estimatedCount: 0 };
    if (observed < firstTrial) return { status: "before_first_trial", history: normalized, estimatedCount: 0 };
    const pastWeekCount = Math.floor((observed - firstTrial) / GUILD_POINT_WEEK_MS);
    const currentWeekStartAt = firstTrial + pastWeekCount * GUILD_POINT_WEEK_MS;
    const forecast = summarizeGuildPointHistory(normalized, {
      forecastWeekCount: options.forecastWeekCount,
      forecastStartAt: options.forecastStartAt,
      currentWeekStartAt,
      currentWeekPoints
    });
    const historicalRecords = forecast.trackedWeeks.filter(
      (record) => record.weekStartAt >= firstTrial && record.weekStartAt < currentWeekStartAt
    );
    const knownPoints = historicalRecords
      .filter(isReliableGuildPointWeek)
      .reduce((total, record) => total + record.earnedPoints, 0);
    const canCheckTotal =
      Number.isSafeInteger(lifetimePoints) &&
      lifetimePoints >= 0 &&
      Number.isSafeInteger(currentWeekPoints) &&
      currentWeekPoints >= 0;
    if (canCheckTotal && knownPoints > lifetimePoints - currentWeekPoints) {
      return {
        status: "known_points_exceed_total",
        history: normalized,
        estimatedCount: 0,
        forecastPoints: null,
        forecastSampleCount: 0
      };
    }
    // Historical reconstruction uses all observed weeks, independently of the
    // recent-window forecast. Missing dates keep their actual time spacing.
    const samples = historicalRecords.filter(isGuildPointForecastSample);
    const currentSample = forecast.forecastSamples.find((record) => record.weekStartAt === currentWeekStartAt);
    if (currentSample) samples.push(currentSample);
    const recordsByWeek = new Map(forecast.trackedWeeks.map((record) => [record.weekStartAt, record]));
    const linearModel = fitLinearModel(samples);
    let estimatedCount = 0;
    if (linearModel && linearModel.variance) {
      for (let index = 0; index < pastWeekCount; index += 1) {
        const weekStartAt = firstTrial + index * GUILD_POINT_WEEK_MS;
        if (recordsByWeek.has(weekStartAt)) continue;
        const earnedPoints = evaluateLinearModel(linearModel, weekStartAt);
        if (earnedPoints === null) continue;
        recordsByWeek.set(weekStartAt, {
          weekStartAt,
          earnedPoints,
          complete: true,
          coverage: "partial",
          observedAt: observed,
          source: "estimated"
        });
        estimatedCount += 1;
      }
    }
    return {
      status: "ok",
      history: {
        ...normalized,
        weeks: [...recordsByWeek.values()].sort((left, right) => left.weekStartAt - right.weekStartAt)
      },
      estimatedCount,
      estimationSampleCount: samples.length,
      manualCount: historicalRecords.filter((record) => record.source === "manual").length,
      trackedCount: historicalRecords.filter((record) => record.source !== "manual").length,
      averageWeeklyChange: forecast.averageWeeklyChange,
      forecastPoints: forecast.forecastPoints,
      growthRate: forecast.growthRate,
      forecastSampleCount: forecast.forecastSampleCount,
      forecast,
      currentWeekStartAt
    };
  }

  function isReliableGuildPointWeek(record) {
    return (
      record.complete && record.source !== "estimated" && (record.source === "manual" || record.coverage === "verified")
    );
  }

  function isGuildPointForecastSample(record) {
    return (
      record.complete && record.source !== "estimated" && (isReliableGuildPointWeek(record) || record.earnedPoints > 0)
    );
  }

  function roundGuildPointPrediction(prediction) {
    const rounded = Math.max(0, Math.round(prediction));
    return Number.isSafeInteger(rounded) ? rounded : null;
  }

  function fitLinearModel(samples) {
    if (samples.length < 2) return null;
    const origin = samples[0].weekStartAt;
    const count = samples.length;
    const xs = new Array(count);
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < count; i += 1) {
      const x = (samples[i].weekStartAt - origin) / GUILD_POINT_WEEK_MS;
      xs[i] = x;
      sumX += x;
      sumY += samples[i].earnedPoints;
    }
    const meanX = sumX / count;
    const meanY = sumY / count;
    let variance = 0;
    let covariance = 0;
    for (let i = 0; i < count; i += 1) {
      const dx = xs[i] - meanX;
      variance += dx * dx;
      covariance += dx * (samples[i].earnedPoints - meanY);
    }
    return {
      origin,
      meanX,
      meanY,
      variance,
      slope: variance ? covariance / variance : null
    };
  }

  function evaluateLinearModel(model, targetWeekStartAt) {
    if (!model || !model.variance) return null;
    return roundGuildPointPrediction(
      model.meanY + model.slope * ((targetWeekStartAt - model.origin) / GUILD_POINT_WEEK_MS - model.meanX)
    );
  }

  function guildPointModelPrediction(samples, targetWeekStartAt, method = "mean") {
    if (samples.length < 2) return null;
    if (method === "linear") return evaluateLinearModel(fitLinearModel(samples), targetWeekStartAt);
    if (method === "legacy") {
      const first = samples[0].earnedPoints;
      const last = samples[samples.length - 1].earnedPoints;
      return roundGuildPointPrediction(last + (last - first) / (samples.length - 1));
    }
    let sumY = 0;
    for (let i = 0; i < samples.length; i += 1) sumY += samples[i].earnedPoints;
    return roundGuildPointPrediction(sumY / samples.length);
  }

  // Rolling-origin evaluation: every training window ends before its target week.
  // Estimates and unverified zeros are excluded; positive tracked values retain their coverage.
  function backtestGuildPointForecast(history, options = {}) {
    const lookback = normalizeGuildPointForecastWeeks(options.forecastWeekCount);
    const forecastStartAt =
      Number.isSafeInteger(options.forecastStartAt) && options.forecastStartAt > 0 ? options.forecastStartAt : null;
    const records = normalizeGuildPointWeeks(history?.weeks).filter(isGuildPointForecastSample);
    const results = ["mean", "linear", "legacy"].map((method) => ({
      method,
      count: 0,
      absoluteError: 0,
      overestimate: 0,
      overestimateCount: 0
    }));
    const predictions = [];
    for (const target of records) {
      if (Number.isFinite(options.beforeWeekStartAt) && target.weekStartAt >= options.beforeWeekStartAt) continue;
      const minWeekStartAt = forecastStartAt ?? target.weekStartAt - lookback * GUILD_POINT_WEEK_MS;
      const samples = records.filter(
        (record) => record.weekStartAt < target.weekStartAt && record.weekStartAt >= minWeekStartAt
      );
      const model = fitLinearModel(samples);
      if (!model || !model.variance) continue;
      const meanPred = roundGuildPointPrediction(model.meanY);
      const linearPred = evaluateLinearModel(model, target.weekStartAt);
      const first = samples[0].earnedPoints;
      const last = samples[samples.length - 1].earnedPoints;
      const legacyPred = roundGuildPointPrediction(last + (last - first) / (samples.length - 1));
      if (meanPred === null || linearPred === null || legacyPred === null) continue;
      const row = { weekStartAt: target.weekStartAt, actual: target.earnedPoints };
      const candidates = [meanPred, linearPred, legacyPred];
      for (let i = 0; i < results.length; i += 1) {
        const result = results[i];
        const predicted = candidates[i];
        const error = predicted - target.earnedPoints;
        result.count += 1;
        result.absoluteError += Math.abs(error);
        result.overestimate += Math.max(0, error);
        result.overestimateCount += Number(error > 0);
        row[result.method] = predicted;
      }
      predictions.push(row);
    }
    const metrics = results.map((result) => ({
      ...result,
      meanAbsoluteError: result.count ? result.absoluteError / result.count : null,
      meanOverestimate: result.count ? result.overestimate / result.count : null
    }));
    return {
      lookback: forecastStartAt === null ? lookback : null,
      forecastStartAt,
      metrics,
      predictions,
      recommendedMethod: "linear"
    };
  }

  function summarizeGuildPointHistory(history, options = {}) {
    const manual = normalizeManualGuildPointWeeks(history?.manualWeeks);
    const manualStarts = new Set(manual.map((record) => record.weekStartAt));
    const trackedWeeks = normalizeGuildPointWeeks([
      ...(history?.weeks || []).filter((record) => !manualStarts.has(record.weekStartAt)),
      ...manual.map((record) => ({ ...record, complete: true, source: "manual", coverage: "verified" }))
    ]);
    const currentWeekStartAt = Number.isSafeInteger(options.currentWeekStartAt)
      ? options.currentWeekStartAt
      : (trackedWeeks.filter((record) => record.complete).at(-1)?.weekStartAt ?? 0) + GUILD_POINT_WEEK_MS;
    const weeks = trackedWeeks.filter((record) => record.complete && record.weekStartAt < currentWeekStartAt);
    const currentWeekComplete = Number.isSafeInteger(options.currentWeekPoints) && options.currentWeekPoints > 0;
    const forecastEndAt = currentWeekStartAt + (currentWeekComplete ? GUILD_POINT_WEEK_MS : 0);
    // This transient sample never enters trackedWeeks, saved history, or exports.
    const completedWeeks = currentWeekComplete
      ? [
          ...weeks,
          {
            weekStartAt: currentWeekStartAt,
            earnedPoints: options.currentWeekPoints,
            complete: true,
            source: "tracked",
            coverage: "partial"
          }
        ]
      : weeks;
    const latest = completedWeeks.at(-1) || null;
    const previous = completedWeeks.at(-2) || null;
    const growthRate =
      latest &&
      previous &&
      isGuildPointForecastSample(latest) &&
      isGuildPointForecastSample(previous) &&
      latest.weekStartAt - previous.weekStartAt === GUILD_POINT_WEEK_MS &&
      previous.earnedPoints > 0
        ? (latest.earnedPoints - previous.earnedPoints) / previous.earnedPoints
        : null;
    const forecastWeekCount = normalizeGuildPointForecastWeeks(options.forecastWeekCount);
    const forecastStartAt =
      Number.isSafeInteger(options.forecastStartAt) && options.forecastStartAt > 0
        ? options.forecastStartAt
        : forecastEndAt - forecastWeekCount * GUILD_POINT_WEEK_MS;
    const window = completedWeeks.filter((record) => record.weekStartAt >= forecastStartAt);
    const samples = window.filter(isGuildPointForecastSample);
    const forecastMethod = "linear";
    const linearModel = fitLinearModel(samples);
    const forecastPoints = evaluateLinearModel(linearModel, currentWeekStartAt);
    const nextWeekForecastPoints = evaluateLinearModel(linearModel, currentWeekStartAt + GUILD_POINT_WEEK_MS);
    const optionForecastStartAt = options.forecastStartAt;
    let backtestComputed = false;
    let cachedBacktest;
    return {
      trackedWeeks,
      weeks,
      latest,
      previous,
      growthRate,
      forecastPoints,
      nextWeekForecastPoints,
      averageWeeklyChange: null,
      forecastSampleCount: samples.length,
      verifiedSampleCount: samples.filter(isReliableGuildPointWeek).length,
      forecastSamples: samples,
      currentWeekComplete,
      forecastWeekCount: Math.max(0, Math.round((forecastEndAt - forecastStartAt) / GUILD_POINT_WEEK_MS)),
      estimatedSampleCount: window.filter((record) => record.source === "estimated").length,
      partialSampleCount: window.filter((record) => record.source !== "estimated" && !isReliableGuildPointWeek(record))
        .length,
      forecastMethod,
      get backtest() {
        if (!backtestComputed) {
          backtestComputed = true;
          cachedBacktest = backtestGuildPointForecast(
            { weeks: window },
            { forecastWeekCount, forecastStartAt: optionForecastStartAt, beforeWeekStartAt: forecastEndAt }
          );
        }
        return cachedBacktest;
      },
      currentWeekStartAt,
      forecastStartAt,
      forecastEndAt
    };
  }

  function estimateGuildPointColdStart(lifetimePoints, currentWeekPoints, observedAt, firstTrialStartAt) {
    if (currentWeekPoints === null || currentWeekPoints === undefined)
      return { status: "unavailable", pastWeekCount: 0, forecastPoints: null };
    const lifetime = Number(lifetimePoints);
    const currentWeek = Number(currentWeekPoints);
    const observed = Number(observedAt);
    const firstTrial = Number(firstTrialStartAt);
    if (
      !Number.isSafeInteger(lifetime) ||
      lifetime < 0 ||
      !Number.isSafeInteger(currentWeek) ||
      currentWeek < 0 ||
      currentWeek > lifetime ||
      !Number.isSafeInteger(observed) ||
      observed <= 0 ||
      !Number.isSafeInteger(firstTrial) ||
      firstTrial <= 0
    ) {
      return { status: "unavailable", pastWeekCount: 0, forecastPoints: null };
    }
    if (observed < firstTrial) {
      return { status: "before_first_trial", pastWeekCount: 0, forecastPoints: null };
    }
    const pastWeekCount = Math.floor((observed - firstTrial) / GUILD_POINT_WEEK_MS);
    if (pastWeekCount < 1) {
      return { status: "insufficient_history", pastWeekCount, forecastPoints: null };
    }
    const historicalAveragePoints = (lifetime - currentWeek) / pastWeekCount;
    const latestWeekOrdinal = pastWeekCount + 1;
    const historicalMidpoint = (pastWeekCount + 1) / 2;
    const weeklyGrowthPoints = null;
    const forecastPoints = Math.max(0, Math.round(historicalAveragePoints));
    return {
      status: "ok",
      pastWeekCount,
      historicalAveragePoints,
      currentWeekPoints: currentWeek,
      historicalMidpoint,
      latestWeekOrdinal,
      weeklyGrowthPoints,
      growthRate: null,
      forecastPoints
    };
  }

  function estimateGuildConstructionWeeks(totalCost, availablePoints, weeklyForecast, options = {}) {
    const cost = Number(totalCost);
    if (!Number.isSafeInteger(cost) || cost <= 0)
      return { status: "no_plan", shortfall: 0, weeks: null, weeklyForecast: null };
    const available = availablePoints === null || availablePoints === undefined ? NaN : Number(availablePoints);
    if (!Number.isSafeInteger(available) || available < 0)
      return { status: "missing_balance", shortfall: null, weeks: null, weeklyForecast: null };
    const shortfall = Math.max(0, cost - available);
    if (shortfall === 0) return { status: "covered", shortfall, weeks: 0, weeklyForecast: null };
    const forecast = weeklyForecast === null || weeklyForecast === undefined ? NaN : Number(weeklyForecast);
    if (!Number.isSafeInteger(forecast) || forecast < 0)
      return { status: "missing_forecast", shortfall, weeks: null, weeklyForecast: null };
    const remaining = options.currentWeekRemaining;
    if (Object.hasOwn(options, "currentWeekRemaining")) {
      if (!Number.isSafeInteger(remaining) || remaining < 0)
        return { status: "missing_forecast", shortfall, weeks: null, weeklyForecast: forecast };
      if (shortfall <= remaining) return { status: "ok", shortfall, weeks: 1, weeklyForecast: forecast };
      if (forecast === 0) return { status: "no_growth", shortfall, weeks: null, weeklyForecast: forecast };
      return {
        status: "ok",
        shortfall,
        weeks: 1 + Math.ceil((shortfall - remaining) / forecast),
        weeklyForecast: forecast
      };
    }
    if (forecast === 0) return { status: "no_growth", shortfall, weeks: null, weeklyForecast: forecast };
    return {
      status: "ok",
      shortfall,
      weeks: Math.ceil(shortfall / forecast),
      weeklyForecast: forecast
    };
  }

  function calculateGuildPointPlanningBudget(basePoints, weeklyForecast, planningWeeks, options = {}) {
    const base = basePoints === null || basePoints === undefined ? NaN : Number(basePoints);
    const weeks = Number(planningWeeks);
    if (!Number.isSafeInteger(base) || base < 0)
      return { status: "missing_balance", basePoints: null, weeks: 0, forecastPoints: null, budget: null };
    if (!Number.isSafeInteger(weeks) || weeks < 0 || weeks > 12)
      return { status: "invalid_weeks", basePoints: base, weeks: 0, forecastPoints: null, budget: base };
    if (weeks === 0) return { status: "ok", basePoints: base, weeks, forecastPoints: null, budget: base };
    const forecast = weeklyForecast === null || weeklyForecast === undefined ? NaN : Number(weeklyForecast);
    if (!Number.isSafeInteger(forecast) || forecast < 0)
      return { status: "missing_forecast", basePoints: base, weeks, forecastPoints: null, budget: base };
    const includesCurrentWeek = Object.hasOwn(options, "currentWeekRemaining");
    const remaining = options.currentWeekRemaining;
    if (includesCurrentWeek && (!Number.isSafeInteger(remaining) || remaining < 0))
      return { status: "missing_forecast", basePoints: base, weeks, forecastPoints: null, budget: base };
    const addedPoints = includesCurrentWeek ? remaining + (weeks - 1) * forecast : weeks * forecast;
    if (!Number.isSafeInteger(base + addedPoints))
      return { status: "missing_forecast", basePoints: base, weeks, forecastPoints: null, budget: base };
    return {
      status: "ok",
      basePoints: base,
      weeks,
      forecastPoints: forecast,
      budget: base + addedPoints,
      ...(includesCurrentWeek ? { currentWeekRemaining: remaining, futureWeeks: weeks - 1, addedPoints } : {})
    };
  }

  function allocateSurplusGuildTokens(creditRows, exchangeRules, availableGuildTokens) {
    const budget = Math.max(0, Math.floor(Number(availableGuildTokens) || 0));
    const rules = new Map();
    for (const rule of Array.isArray(exchangeRules) ? exchangeRules : []) {
      const creditItemHrid = rule && rule.creditItemHrid;
      const guildTokenCount = positiveInteger(rule && rule.guildTokenCount);
      const creditCount = positiveInteger(rule && rule.creditCount);
      if (!creditItemHrid || !guildTokenCount || !creditCount || rules.has(creditItemHrid)) continue;
      rules.set(creditItemHrid, { creditItemHrid, guildTokenCount, creditCount });
    }

    const candidates = (Array.isArray(creditRows) ? creditRows : [])
      .map((row) => {
        const rule = row && rules.get(row.itemHrid);
        const missing = Math.max(0, Number(row && row.missing) || 0);
        const unitCost = Number(row && row.unitCost);
        if (!rule || missing <= 0 || !Number.isFinite(unitCost) || unitCost <= 0) return null;
        return {
          ...rule,
          missing,
          goldValuePerToken: (unitCost * rule.creditCount) / rule.guildTokenCount
        };
      })
      .filter(Boolean)
      .sort(
        (left, right) =>
          right.goldValuePerToken - left.goldValuePerToken || left.creditItemHrid.localeCompare(right.creditItemHrid)
      );

    let remainingGuildTokens = budget;
    const allocations = [];
    for (const candidate of candidates) {
      const affordableBatches = Math.floor(remainingGuildTokens / candidate.guildTokenCount);
      const requiredBatches = Math.ceil(candidate.missing / candidate.creditCount);
      const batches = Math.min(affordableBatches, requiredBatches);
      if (batches <= 0) continue;
      const spentGuildTokens = batches * candidate.guildTokenCount;
      const actualCredits = batches * candidate.creditCount;
      allocations.push({
        ...candidate,
        batches,
        actualCredits,
        coveredCredits: Math.min(candidate.missing, actualCredits),
        spentGuildTokens
      });
      remainingGuildTokens -= spentGuildTokens;
    }

    return {
      availableGuildTokens: budget,
      spentGuildTokens: budget - remainingGuildTokens,
      remainingGuildTokens,
      allocations
    };
  }

  function estimateGuildUpgradeCosts(totals, creditUnitCosts, inventoryCounts, options) {
    const unitCosts = creditUnitCosts && typeof creditUnitCosts === "object" ? creditUnitCosts : {};
    const inventory = inventoryCounts && typeof inventoryCounts === "object" ? inventoryCounts : {};
    const settings = options && typeof options === "object" ? options : {};
    const autoAllocateSurplusGuildTokens = settings.autoAllocateSurplusGuildTokens === true;
    const useGuildTokensForAllMissingCredits = settings.useGuildTokensForMissingCredits === true;
    const guildTokenCreditHrids = new Set(
      Array.isArray(settings.guildTokenCreditHrids)
        ? settings.guildTokenCreditHrids.filter((itemHrid) => typeof itemHrid === "string" && itemHrid)
        : []
    );
    const useGuildTokensForMissingCredits = useGuildTokensForAllMissingCredits || guildTokenCreditHrids.size > 0;
    const guildTokenCreditRules = new Map();
    for (const rule of Array.isArray(settings.guildTokenCreditConversions)
      ? settings.guildTokenCreditConversions
      : []) {
      const creditItemHrid = rule && rule.creditItemHrid;
      const guildTokenCount = positiveInteger(rule && rule.guildTokenCount);
      const creditCount = positiveInteger(rule && rule.creditCount);
      if (!creditItemHrid || !guildTokenCount || !creditCount || guildTokenCreditRules.has(creditItemHrid)) continue;
      guildTokenCreditRules.set(creditItemHrid, { creditItemHrid, guildTokenCount, creditCount });
    }
    const rows = [];
    const unpricedItemHrids = [];
    let totalGold = 0;
    let missingGold = 0;
    let guildTokensRequired = 0;
    const guildTokensOwned = Math.max(0, Number(inventory["/items/guild_token"]) || 0);
    let guildTokenCreditExchangeRequired = 0;
    let guildTokenRow = null;

    for (const item of Array.isArray(totals) ? totals : []) {
      const itemHrid = item && item.itemHrid;
      const required = Number(item && item.count);
      if (!itemHrid || !Number.isFinite(required) || required <= 0) continue;
      const owned = Math.max(0, Number(inventory[itemHrid]) || 0);
      const missing = Math.max(0, required - owned);
      if (itemHrid === "/items/guild_token") {
        guildTokensRequired += required;
        guildTokenRow = { itemHrid, required, owned, missing, unitCost: null, totalCost: null, missingCost: null };
        rows.push(guildTokenRow);
        continue;
      }
      const guildTokenRule =
        (useGuildTokensForAllMissingCredits || guildTokenCreditHrids.has(itemHrid)) &&
        guildTokenCreditRules.get(itemHrid);
      if (guildTokenRule) {
        const batches = missing > 0 ? Math.ceil(missing / guildTokenRule.creditCount) : 0;
        const requiredGuildTokens = batches * guildTokenRule.guildTokenCount;
        guildTokenCreditExchangeRequired += requiredGuildTokens;
        rows.push({
          itemHrid,
          required,
          owned,
          missing,
          unitCost: null,
          totalCost: null,
          missingCost: null,
          guildTokenExchange: {
            ...guildTokenRule,
            batches,
            actualCredits: batches * guildTokenRule.creditCount,
            requiredGuildTokens
          }
        });
        continue;
      }
      const unitCost = Number(unitCosts[itemHrid]);
      const priced = Number.isFinite(unitCost) && unitCost > 0;
      if (priced) {
        totalGold += required * unitCost;
        missingGold += missing * unitCost;
      } else {
        unpricedItemHrids.push(itemHrid);
      }
      rows.push({
        itemHrid,
        required,
        owned,
        missing,
        unitCost: priced ? unitCost : null,
        totalCost: priced ? required * unitCost : null,
        missingCost: priced ? missing * unitCost : null
      });
    }

    const manualGuildTokenCreditExchangeRequired = guildTokenCreditExchangeRequired;
    const reservedGuildTokens = guildTokensRequired + manualGuildTokenCreditExchangeRequired;
    const availableSurplusGuildTokens = autoAllocateSurplusGuildTokens
      ? Math.max(0, Math.floor(guildTokensOwned - reservedGuildTokens))
      : 0;
    const requestedAutoGuildTokenBudget = Number(settings.autoGuildTokenBudget);
    const hasConfiguredAutoGuildTokenBudget =
      settings.autoGuildTokenBudget !== null &&
      settings.autoGuildTokenBudget !== undefined &&
      Number.isFinite(requestedAutoGuildTokenBudget) &&
      requestedAutoGuildTokenBudget >= 0;
    const autoGuildTokenBudget = hasConfiguredAutoGuildTokenBudget
      ? Math.min(availableSurplusGuildTokens, Math.floor(requestedAutoGuildTokenBudget))
      : availableSurplusGuildTokens;
    const autoGuildTokenPlan = allocateSurplusGuildTokens(
      rows,
      Array.from(guildTokenCreditRules.values()),
      autoGuildTokenBudget
    );
    const autoAllocationsByCredit = new Map(
      autoGuildTokenPlan.allocations.map((allocation) => [allocation.creditItemHrid, allocation])
    );
    if (autoAllocateSurplusGuildTokens) {
      for (const row of rows) {
        if (!guildTokenCreditRules.has(row.itemHrid) || row.guildTokenExchange) continue;
        const allocation = autoAllocationsByCredit.get(row.itemHrid);
        row.remainingMissing = row.missing;
        if (!allocation) continue;
        row.autoGuildTokenExchange = allocation;
        row.remainingMissing = Math.max(0, row.missing - allocation.coveredCredits);
        if (row.unitCost !== null) {
          const coveredGold = allocation.coveredCredits * row.unitCost;
          totalGold = Math.max(0, totalGold - coveredGold);
          missingGold = Math.max(0, missingGold - coveredGold);
          row.totalCost = Math.max(0, row.totalCost - coveredGold);
          row.missingCost = row.remainingMissing * row.unitCost;
        }
      }
    }
    const autoGuildTokenCreditExchangeUsed = autoGuildTokenPlan.spentGuildTokens;
    guildTokenCreditExchangeRequired += autoGuildTokenCreditExchangeUsed;
    guildTokensRequired += guildTokenCreditExchangeRequired;
    const guildTokensMissing = Math.max(0, guildTokensRequired - guildTokensOwned);
    if (guildTokensRequired > 0) {
      if (!guildTokenRow) {
        guildTokenRow = {
          itemHrid: "/items/guild_token",
          required: guildTokensRequired,
          owned: guildTokensOwned,
          missing: guildTokensMissing,
          unitCost: null,
          totalCost: null,
          missingCost: null
        };
        rows.push(guildTokenRow);
      } else {
        guildTokenRow.required = guildTokensRequired;
        guildTokenRow.missing = guildTokensMissing;
      }
      guildTokenRow.shrineRequired = guildTokensRequired - guildTokenCreditExchangeRequired;
      guildTokenRow.creditExchangeRequired = guildTokenCreditExchangeRequired;
      if (autoAllocateSurplusGuildTokens) {
        guildTokenRow.manualCreditExchangeRequired = manualGuildTokenCreditExchangeRequired;
        guildTokenRow.autoCreditExchangeUsed = autoGuildTokenCreditExchangeUsed;
      }
    }

    return {
      status: unpricedItemHrids.length ? "partial" : "ok",
      totalGold,
      missingGold,
      guildTokensRequired,
      guildTokensOwned,
      guildTokensMissing,
      guildTokenCreditExchangeRequired,
      manualGuildTokenCreditExchangeRequired,
      autoGuildTokenCreditExchangeUsed,
      autoGuildTokenBudgetAvailable: availableSurplusGuildTokens,
      autoGuildTokenBudget,
      autoGuildTokenAllocations: autoGuildTokenPlan.allocations,
      useGuildTokensForMissingCredits: useGuildTokensForMissingCredits || autoGuildTokenCreditExchangeUsed > 0,
      guildTokenCreditHrids: Array.from(guildTokenCreditHrids),
      unpricedItemHrids,
      rows
    };
  }

  function conversionsFromItemDetails(itemDetails, creditItemHrid) {
    if (!itemDetails || typeof itemDetails !== "object") return [];
    let byCredit = conversionsCache.get(itemDetails);
    if (!byCredit) {
      byCredit = new Map();
      const details = Array.isArray(itemDetails)
        ? itemDetails.map((detail) => [detail && (detail.itemHrid || detail.hrid), detail])
        : Object.entries(itemDetails);
      for (const [itemKey, detail] of details) {
        const list = detail && Array.isArray(detail.guildCreditConversions) ? detail.guildCreditConversions : null;
        if (!list || !list.length) continue;
        const itemHrid = detail.itemHrid || detail.hrid || itemKey;
        if (!itemHrid) continue;
        const itemName = detail.name || itemHrid;
        for (const conversion of list) {
          if (
            !conversion ||
            !conversion.creditItemHrid ||
            !positiveInteger(conversion.itemCount) ||
            !positiveInteger(conversion.creditCount)
          )
            continue;
          let bucket = byCredit.get(conversion.creditItemHrid);
          if (!bucket) {
            bucket = [];
            byCredit.set(conversion.creditItemHrid, bucket);
          }
          bucket.push({
            itemHrid,
            itemName,
            creditItemHrid: conversion.creditItemHrid,
            itemCount: conversion.itemCount,
            creditCount: conversion.creditCount
          });
        }
      }
      conversionsCache.set(itemDetails, byCredit);
    }
    const cached = byCredit.get(creditItemHrid);
    return cached ? cached.slice() : [];
  }

  // Official buffs use the base value at level 1, then a separate bonus per level.
  function guildBuffLevelEffects(detail) {
    if (!Array.isArray(detail?.buffs)) return [];
    const finite = (value) => typeof value === "number" && Number.isFinite(value);
    return detail.buffs.flatMap((buff) => {
      if (!buff || typeof buff.typeHrid !== "string") return [];
      return ["ratio", "flat"].flatMap((kind) => {
        const first = buff[`${kind}Boost`];
        const increment = buff[`${kind}BoostLevelBonus`] ?? 0;
        if (!finite(first) || !finite(increment) || (first === 0 && increment === 0)) return [];
        return [{ typeHrid: buff.typeHrid, kind, first, increment }];
      });
    });
  }

  function guildBuffEffectAtLevel(effect, level) {
    if (
      !Number.isSafeInteger(level) ||
      level < 0 ||
      !effect ||
      !Number.isFinite(effect.first) ||
      !Number.isFinite(effect.increment)
    )
      return null;
    const value = level === 0 ? 0 : effect.first + (level - 1) * effect.increment;
    return Number.isFinite(value) ? value : null;
  }

  function guildBuffUpgradePreview(detail, startLevel, targetLevel) {
    const cost = aggregateGuildBuffLevelCosts(detail?.levelCosts, startLevel, targetLevel);
    if (cost.status !== "ok") return { ...cost, effects: [], steps: [] };
    const effects = guildBuffLevelEffects(detail);
    const comparison = effects.map((effect) => {
      const start = guildBuffEffectAtLevel(effect, cost.startLevel);
      const target = guildBuffEffectAtLevel(effect, cost.targetLevel);
      const difference = start !== null && target !== null ? target - start : null;
      return { ...effect, start, target, gain: Number.isFinite(difference) ? difference : null };
    });
    const levelCosts = detail && detail.levelCosts;
    return {
      ...cost,
      effects: comparison,
      steps: Array.from({ length: cost.targetLevel - cost.startLevel }, (_, index) => {
        const level = cost.startLevel + index + 1;
        const rawStep = Array.isArray(levelCosts) ? levelCosts[level] : levelCosts && levelCosts[level];
        let stepTotals;
        if (Array.isArray(rawStep)) {
          const merged = new Map();
          for (const item of rawStep) {
            const itemHrid = String((item && item.itemHrid) || "");
            const count = Number(item && item.count);
            if (!itemHrid || !Number.isFinite(count) || count <= 0) continue;
            merged.set(itemHrid, (merged.get(itemHrid) || 0) + count);
          }
          stepTotals = Array.from(merged.entries()).map(([itemHrid, count]) => ({ itemHrid, count }));
        } else if (rawStep && typeof rawStep === "object") {
          const merged = new Map();
          const add = (itemHrid, count) => {
            const quantity = Number(count);
            if (!itemHrid || !Number.isFinite(quantity) || quantity <= 0) return;
            merged.set(itemHrid, (merged.get(itemHrid) || 0) + quantity);
          };
          add("/items/guild_token", rawStep.guildTokenCost);
          for (const creditCost of rawStep.creditCosts || []) add(creditCost.itemHrid, creditCost.count);
          stepTotals = [...merged.entries()]
            .map(([itemHrid, count]) => ({ itemHrid, count }))
            .sort((left, right) => left.itemHrid.localeCompare(right.itemHrid));
        } else {
          stepTotals = [];
        }
        return {
          level,
          effects: effects.map((effect) => ({ ...effect, value: guildBuffEffectAtLevel(effect, level) })),
          totals: stepTotals
        };
      })
    };
  }

  function isUnitPriceWithinLimit(unitPrice, maxUnitPrice) {
    const limit = Number(maxUnitPrice);
    if (!Number.isSafeInteger(limit) || limit <= 0) return true;
    const price = Number(unitPrice);
    return !Number.isFinite(price) || price <= 0 || price <= limit;
  }

  return {
    guildBuffLevelEffects,
    guildBuffEffectAtLevel,
    guildBuffUpgradePreview,
    normalizeAsks,
    quoteAsks,
    evaluateConversion,
    rankConversions,
    rankGuildTokenCreditValues,
    evaluateBudgetConversion,
    bestConversionForBudget,
    calculateSaleProceeds,
    estimateSaleReplacement,
    snapshotMarketPrice,
    formatCompactCost,
    compareVersions,
    selectGuildShrineAutofillScope,
    aggregateGuildBuffLevelCosts,
    aggregateGuildBuffPlans,
    aggregateGuildBuildingLevelCosts,
    buildGuildConstructionPlan,
    normalizeGuildPointForecastWeeks,
    recordGuildPointObservation,
    setManualGuildPointWeek,
    removeManualGuildPointWeek,
    supplementGuildPointHistory,
    summarizeGuildPointHistory,
    backtestGuildPointForecast,
    guildPointModelPrediction,
    estimateGuildPointColdStart,
    estimateGuildConstructionWeeks,
    calculateGuildPointPlanningBudget,
    allocateSurplusGuildTokens,
    estimateGuildUpgradeCosts,
    conversionsFromItemDetails,
    isUnitPriceWithinLimit,
    guildTokenBudgetPercentage,
    snapGuildTokenBudget
  };
});
