(function (root, factory) {
  const api = factory(
    typeof module !== "undefined" && module.exports ? require("./shrine-effects.js") : root.MwiGuildShrineEffects,
    typeof module !== "undefined" && module.exports ? require("./shrine-picker.js") : root.MwiGuildShrinePicker
  );
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditUpgradeView = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (effectApi, pickerApi) {
  "use strict";

  const shrineKeyRegexCache = new Map();

  function getShrineKeyRegex(shrineKey) {
    let regex = shrineKeyRegexCache.get(shrineKey);
    if (!regex) {
      regex = new RegExp(`(^|[/_-])${shrineKey}([/_-]|$)`);
      shrineKeyRegexCache.set(shrineKey, regex);
    }
    return regex;
  }

  function createUpgradeView(dependencies) {
    const {
      core,
      state,
      t,
      ui,
      escapeHtml,
      resolveItemName,
      simpleItemName,
      titleCase,
      formatNumber,
      iconMarkup,
      marketItemIconMarkup,
      guildBuildingSpriteBaseHref,
      guildBuildingIconMarkup,
      itemQuantity,
      creditQuantity,
      snapshotOrderBook,
      allConversions,
      CREDIT_TYPES,
      GUILD_TOKEN_CREDIT_CONVERSIONS,
      GUILD_TOKEN_BUDGET_SNAP_PERCENTAGES,
      GUILD_TOKEN_BUDGET_SNAP_THRESHOLD_PERCENTAGE,
      GUILD_SHRINE_NAME_KEYS,
      SHOW_ALL_CREDIT_TOKEN_TOGGLE,
      guildShrineLevelRecordKey,
      persistPluginUiState,
      updateRenderedMarkup,
      hydrateBridgeData,
      extractItemDetailsFromReact,
      hydrateLocalInitData,
      loadSnapshot,
      refreshOfficialItemNameCatalog,
      scheduleShrineGuide,
      scheduleGuildExchangeAdvisor,
      guildTokenBudgetRefreshTask,
      refreshGuildTokenValuesCopy = () => {}
    } = dependencies;

    const effects = effectApi.createFormatter({ core, t, ui });
    const pickers = new WeakMap();
    const creditColorByHrid = new Map(CREDIT_TYPES);
    const creditOrderByHrid = new Map(CREDIT_TYPES.map(([hrid], index) => [hrid, index]));
    const tokenCreditTargets = Object.fromEntries(
      GUILD_TOKEN_CREDIT_CONVERSIONS.map((rule) => [rule.creditItemHrid, rule.creditCount])
    );

    function guildBuffEntries() {
      hydrateBridgeData();
      extractItemDetailsFromReact();
      hydrateLocalInitData();
      const details = Array.isArray(state.guildBuffDetails)
        ? state.guildBuffDetails.map((detail) => [detail && (detail.hrid || detail.guildBuffHrid), detail])
        : Object.entries(state.guildBuffDetails || {});
      return details
        .map(([hrid, detail]) => ({ hrid: (detail && (detail.hrid || detail.guildBuffHrid)) || hrid, detail }))
        .filter(({ hrid, detail }) => hrid && detail && detail.levelCosts)
        .map(({ hrid, detail }) => ({
          hrid,
          detail,
          maxLevel: Array.isArray(detail.levelCosts)
            ? detail.levelCosts.length - 1
            : Math.max(...Object.keys(detail.levelCosts).map(Number).filter(Number.isSafeInteger))
        }))
        .filter(({ maxLevel }) => Number.isSafeInteger(maxLevel) && maxLevel > 0)
        .sort((left, right) =>
          guildBuffLabel(left.detail, left.hrid).localeCompare(guildBuffLabel(right.detail, right.hrid), ui().locale)
        );
    }

    function guildBuffLabel(detail, fallbackHrid) {
      const shrineKey = GUILD_SHRINE_NAME_KEYS[detail && detail.shrineHrid];
      const shrineName = shrineKey
        ? t(shrineKey)
        : titleCase(simpleItemName((detail && detail.shrineHrid) || fallbackHrid));
      const domain =
        detail && detail.isCombat === true
          ? t("domainCombat")
          : detail && detail.isCombat === false
            ? t("domainLife")
            : "";
      return domain ? t("shrineWithDomain", { shrine: shrineName, domain }) : shrineName;
    }

    function itemNameForMaterial(itemHrid) {
      const details = state.itemDetails;
      const detail = Array.isArray(details)
        ? details.find((item) => item && (item.itemHrid || item.hrid) === itemHrid)
        : details && Object.hasOwn(details, itemHrid)
          ? details[itemHrid]
          : null;
      return resolveItemName(itemHrid, detail && detail.name);
    }

    function materialOrder(left, right) {
      if (left.itemHrid === "/items/guild_token") return -1;
      if (right.itemHrid === "/items/guild_token") return 1;
      const leftCredit = creditOrderByHrid.has(left.itemHrid) ? creditOrderByHrid.get(left.itemHrid) : -1;
      const rightCredit = creditOrderByHrid.has(right.itemHrid) ? creditOrderByHrid.get(right.itemHrid) : -1;
      if (leftCredit >= 0 && rightCredit >= 0) return leftCredit - rightCredit;
      if (leftCredit >= 0) return -1;
      if (rightCredit >= 0) return 1;
      return itemNameForMaterial(left.itemHrid).localeCompare(itemNameForMaterial(right.itemHrid), ui().locale);
    }

    function isItemLockedAtZero(itemHrid) {
      const lockRanges = state.characterItemMarks?.[itemHrid]?.lock;
      if (!Array.isArray(lockRanges)) return false;
      return lockRanges.some((range) => {
        if (!range || typeof range !== "object") return false;
        const min = Number(range.min);
        const max = Number(range.max);
        return Number.isFinite(min) && Number.isFinite(max) && min <= 0 && max >= 0;
      });
    }

    function inventoryItemCounts() {
      hydrateBridgeData();
      extractItemDetailsFromReact();
      hydrateLocalInitData();
      const counts = Object.create(null);
      for (const item of state.characterItems || []) {
        if (!item || item.itemLocationHrid !== "/item_locations/inventory") continue;
        if ((Number(item.enhancementLevel) || 0) !== 0) continue;
        if (!item.itemHrid || isItemLockedAtZero(item.itemHrid)) continue;
        const count = Number(item.count);
        if (!Number.isFinite(count) || count <= 0) continue;
        counts[item.itemHrid] = (counts[item.itemHrid] || 0) + count;
      }
      return counts;
    }

    function bestCreditConversions(targetCreditsByHrid, booksByCredit = null) {
      return Object.fromEntries(
        CREDIT_TYPES.map(([creditItemHrid]) => {
          const targetCredits = targetCreditsByHrid ? Number(targetCreditsByHrid[creditItemHrid]) : 1;
          if (!Number.isSafeInteger(targetCredits) || targetCredits <= 0) return [creditItemHrid, null];
          const conversions = allConversions(creditItemHrid);
          let books = booksByCredit && booksByCredit.get(creditItemHrid);
          if (!books) {
            books = Object.create(null);
            for (const conversion of conversions) {
              if (!(conversion.itemHrid in books)) books[conversion.itemHrid] = snapshotOrderBook(conversion.itemHrid);
            }
            if (booksByCredit) booksByCredit.set(creditItemHrid, books);
          }
          return [
            creditItemHrid,
            core.rankConversions(conversions, books, targetCredits).find((row) => row.status === "ok") || null
          ];
        })
      );
    }

    function bestCreditUnitCosts(booksByCredit = null) {
      return Object.fromEntries(
        Object.entries(bestCreditConversions(tokenCreditTargets, booksByCredit)).map(([creditItemHrid, best]) => [
          creditItemHrid,
          best ? best.costPerCredit : null
        ])
      );
    }

    function bestCreditMaterialPlans(estimate, booksByCredit = null) {
      const missingCredits = Object.fromEntries(
        ((estimate && estimate.rows) || []).map((row) => [row.itemHrid, row.remainingMissing ?? row.missing])
      );
      return bestCreditConversions(missingCredits, booksByCredit);
    }

    function currentGuildBuffLevel(entry) {
      const stored = Array.isArray(state.guildBuffLevels)
        ? state.guildBuffLevels.find((value) => value && (value.guildBuffHrid || value.hrid) === entry.hrid)
        : state.guildBuffLevels && state.guildBuffLevels[entry.hrid];
      const value = stored && typeof stored === "object" ? (stored.level ?? stored.currentLevel) : stored;
      const level = Number(value);
      return Number.isSafeInteger(level) && level >= 0 ? Math.min(level, entry.maxLevel) : 0;
    }

    function shrineLevelValue(value) {
      const raw =
        value && typeof value === "object"
          ? (value.level ?? value.currentLevel ?? value.guildBuildingLevel ?? value.buildingLevel)
          : value;
      const level = Number(raw);
      return Number.isSafeInteger(level) && level >= 0 ? level : null;
    }

    function shrineIdentityValues(record, fallbackHrid) {
      const values = [fallbackHrid];
      if (!record || typeof record !== "object") return values;
      for (const key of [
        "guildShrineHrid",
        "shrineHrid",
        "guildBuildingHrid",
        "hrid",
        "id",
        "guildBuffHrid",
        "name",
        "displayName",
        "label"
      ]) {
        if (typeof record[key] === "string") values.push(record[key]);
      }
      return values;
    }

    function guildShrineDetailFor(record, fallbackHrid) {
      const source = state.guildShrineDetails;
      const entries = Array.isArray(source)
        ? source.map((detail, index) => [guildShrineLevelRecordKey(detail, index), detail])
        : Object.entries(source || {});
      const identityValues = new Set(shrineIdentityValues(record, fallbackHrid));
      for (const [detailKey, detail] of entries) {
        const detailValues = shrineIdentityValues(detail, detailKey);
        if (detailValues.some((value) => identityValues.has(value))) return detail;
      }
      return null;
    }

    function shrineLevelRecordMatches(record, fallbackHrid, shrineHrid) {
      const shrineKey = String(shrineHrid || "")
        .split("/")
        .pop()
        .toLowerCase();
      if (!shrineKey) return false;
      const detail = guildShrineDetailFor(record, fallbackHrid);
      const candidates = [...shrineIdentityValues(record, fallbackHrid), ...shrineIdentityValues(detail, "")].filter(
        (value) => typeof value === "string"
      );
      const pattern = getShrineKeyRegex(shrineKey);
      return candidates.some((value) => {
        const normalized = value.toLowerCase();
        // Older and newer game payloads use both `tempo_shrine` and simply
        // `tempo` as guild-building IDs. This value is only inspected inside
        // the captured guild-shrine/building maps, so an exact HRID segment is
        // sufficient and avoids silently omitting valid shrine levels.
        return normalized === shrineHrid || pattern.test(normalized);
      });
    }

    function guildShrineLevelByHrid(shrineHrid) {
      const source = state.guildShrineLevels;
      const entries = Array.isArray(source)
        ? source.map((record) => [
            record && (record.guildShrineHrid || record.shrineHrid || record.guildBuildingHrid || record.hrid),
            record
          ])
        : Object.entries(source || {});
      for (const [fallbackHrid, record] of entries) {
        if (!shrineLevelRecordMatches(record, fallbackHrid, shrineHrid)) continue;
        const level = shrineLevelValue(record);
        if (level !== null) return level;
      }
      // The game only includes built (non-zero) guild shrine buildings in this
      // map. Once a guild-building snapshot exists, a missing shrine is the
      // game's representation of level 0, not an unreadable level.
      return source ? 0 : null;
    }

    function buildShrineLevelsMap(entries) {
      const byShrine = new Map();
      for (const entry of entries) {
        const shrineHrid = entry && entry.detail && entry.detail.shrineHrid;
        if (!shrineHrid || byShrine.has(shrineHrid)) continue;
        byShrine.set(shrineHrid, guildShrineLevelByHrid(shrineHrid));
      }
      return byShrine;
    }

    function guildShrineTargetLevels(entries, shrineLevelsByHrid = null) {
      const targets = Object.create(null);
      for (const entry of entries) {
        const shrineHrid = entry && entry.detail && entry.detail.shrineHrid;
        if (!shrineHrid || Object.hasOwn(targets, shrineHrid)) continue;
        const level =
          shrineLevelsByHrid && shrineLevelsByHrid.has(shrineHrid)
            ? shrineLevelsByHrid.get(shrineHrid)
            : guildShrineLevelByHrid(shrineHrid);
        if (level !== null) targets[shrineHrid] = Math.min(level, entry.maxLevel);
      }
      return targets;
    }

    function isCombatGuildBuff(entry) {
      return entry && entry.detail && entry.detail.isCombat === true;
    }

    function applyGuildShrineTargets(entries, domain) {
      const combat = domain === "combat";
      const requestedDomainEntries = entries.filter((entry) => isCombatGuildBuff(entry) === combat);
      const { eligibleEntries: domainEntries, preservedPlans } = core.selectGuildShrineAutofillScope({
        entries,
        plans: state.upgradePlans,
        domain,
        excludedGuildBuffHrids: state.guildShrineAutofillExcludedBuffHrids
      });
      if (!requestedDomainEntries.length) return false;
      if (!domainEntries.length) {
        state.upgradePresetNotice = t("guildAutofillAllExcluded", {
          domain: combat ? t("domainCombat") : t("domainLife")
        });
        return false;
      }
      const targets = guildShrineTargetLevels(domainEntries);
      if (!domainEntries.length || domainEntries.some((entry) => !Object.hasOwn(targets, entry.detail.shrineHrid)))
        return false;
      const planned = domainEntries
        .map((entry) => {
          const startLevel = currentGuildBuffLevel(entry);
          const targetLevel = targets[entry.detail.shrineHrid];
          return targetLevel > startLevel
            ? { id: `plan-${state.nextUpgradePlanId++}`, guildBuffHrid: entry.hrid, startLevel, targetLevel }
            : null;
        })
        .filter(Boolean);
      state.upgradePlans = [...preservedPlans, ...planned];
      const targetDomain = combat ? t("domainCombat") : t("domainLife");
      state.upgradePresetNotice = planned.length
        ? t("guildTargetApplied", { domain: targetDomain, count: formatNumber(planned.length) })
        : t("guildTargetComplete", { domain: targetDomain });
      return true;
    }

    function normalizeUpgradePlan(plan, entries) {
      const entry = entries.find((candidate) => candidate.hrid === plan.guildBuffHrid);
      if (!entry) return null;
      const currentLevel = currentGuildBuffLevel(entry);
      const rawStart = Number(plan.startLevel);
      const startLevel =
        Number.isSafeInteger(rawStart) && rawStart >= 0 && rawStart < entry.maxLevel ? rawStart : currentLevel;
      const rawTarget = Number(plan.targetLevel);
      const targetLevel =
        Number.isSafeInteger(rawTarget) && rawTarget > startLevel && rawTarget <= entry.maxLevel
          ? rawTarget
          : Math.min(startLevel + 1, entry.maxLevel);
      return { ...plan, guildBuffHrid: entry.hrid, startLevel, targetLevel };
    }

    function addGuildUpgradePlan(entries) {
      const plannedHrids = new Set(state.upgradePlans.map((plan) => plan.guildBuffHrid));
      const entry = entries.find(
        (candidate) => !plannedHrids.has(candidate.hrid) && currentGuildBuffLevel(candidate) < candidate.maxLevel
      );
      if (!entry) return false;
      const startLevel = currentGuildBuffLevel(entry);
      state.upgradePlans.push({
        id: `plan-${state.nextUpgradePlanId++}`,
        guildBuffHrid: entry.hrid,
        startLevel,
        targetLevel: startLevel + 1,
        collapsed: true
      });
      state.upgradePresetNotice = "";
      return true;
    }

    function clearGuildUpgradePlans() {
      state.upgradePlans = [];
      state.upgradePresetNotice = t("plansCleared");
    }

    function removeGuildUpgradePlan(planId) {
      const previousLength = state.upgradePlans.length;
      state.upgradePlans = state.upgradePlans.filter((plan) => plan.id !== planId);
      if (state.upgradePlans.length === previousLength) return false;
      const removedLastPlan = state.upgradePlans.length === 0;
      state.upgradePresetNotice = removedLastPlan ? t("plansCleared") : "";
      return true;
    }

    function ensureGuildUpgradePlans(entries) {
      state.upgradePlans = state.upgradePlans.map((plan) => normalizeUpgradePlan(plan, entries)).filter(Boolean);
      persistPluginUiState();
    }

    function levelOptionMarkup(start, end, selected) {
      return Array.from({ length: Math.max(end - start + 1, 0) }, (_, index) => start + index)
        .map(
          (level) =>
            `<option value="${level}" ${level === selected ? "selected" : ""}>${escapeHtml(t("level", { level: formatNumber(level) }))}</option>`
        )
        .join("");
    }

    function updateGuildShrineTargetActions(panel, entries, shrineLevelsByHrid = null) {
      const levelsMap = shrineLevelsByHrid || buildShrineLevelsMap(entries);
      const targets = guildShrineTargetLevels(entries, levelsMap);
      const summaries = [];
      const excludedDomainNotices = [];
      for (const domain of ["life", "combat"]) {
        const combat = domain === "combat";
        const domainLabel = combat ? t("domainCombat") : t("domainLife");
        const domainEntries = entries.filter((entry) => isCombatGuildBuff(entry) === combat);
        const { eligibleEntries } = core.selectGuildShrineAutofillScope({
          entries,
          plans: [],
          domain,
          excludedGuildBuffHrids: state.guildShrineAutofillExcludedBuffHrids
        });
        const eligibleTargets = guildShrineTargetLevels(eligibleEntries, levelsMap);
        const ready =
          eligibleEntries.length > 0 &&
          eligibleEntries.every((entry) => Object.hasOwn(eligibleTargets, entry.detail.shrineHrid));
        const missing = Array.from(
          new Set(
            eligibleEntries
              .filter((entry) => !Object.hasOwn(eligibleTargets, entry.detail.shrineHrid))
              .map((entry) => {
                const nameKey = GUILD_SHRINE_NAME_KEYS[entry.detail.shrineHrid];
                return nameKey ? t(nameKey) : entry.detail.shrineHrid;
              })
          )
        );
        const button = panel.querySelector(`[data-role="set-guild-shrine-target"][data-domain="${domain}"]`);
        const excludedDomainNotice =
          !eligibleEntries.length && domainEntries.length
            ? t("guildAutofillDomainExcluded", { domain: domainLabel })
            : "";
        if (excludedDomainNotice) excludedDomainNotices.push(excludedDomainNotice);
        if (button) {
          button.disabled = !ready;
          button.title =
            excludedDomainNotice ||
            (ready ? "" : t("targetButtonMissing", { missing: missing.join(ui().locale === "zh-CN" ? "、" : ", ") }));
        }
        const count = Object.keys(targets).filter((shrineHrid) =>
          domainEntries.some((entry) => entry.detail.shrineHrid === shrineHrid)
        ).length;
        const missingText = missing.length
          ? t("targetSummaryMissing", { missing: missing.join(ui().locale === "zh-CN" ? "、" : ", ") })
          : "";
        summaries.push(
          t("targetSummary", {
            domain: domainLabel,
            count: formatNumber(count),
            total: formatNumber(domainEntries.length),
            missing: missingText
          })
        );
      }
      const status = panel.querySelector('[data-role="guild-shrine-target-status"]');
      if (status) {
        const levelStatus =
          state.guildStatus === "none"
            ? t("shrineLevelsNoGuild")
            : state.guildShrineLevels
              ? t("shrineLevelsRead", { summaries: summaries.join(" · ") })
              : t("shrineLevelsReading");
        status.textContent = [levelStatus, ...excludedDomainNotices].join(" ");
      }
    }

    function renderPlanMaterials(result) {
      if (result.status !== "ok")
        return `<span class="mwi-shrine-warning">${escapeHtml(t(result.status === "missing_cost" ? "missingLevelCost" : "invalidLevels", { level: result.missingLevel }))}</span>`;
      if (!result.totals.length) return escapeHtml(t("shrineNoMaterials"));
      return `<ul class="mwi-shrine-materials">${result.totals
        .slice()
        .sort(materialOrder)
        .map(
          (item) =>
            `<li>${iconMarkup(item.itemHrid, itemNameForMaterial(item.itemHrid))}<span>${escapeHtml(itemNameForMaterial(item.itemHrid))}</span><strong>${escapeHtml(formatNumber(item.count))}</strong></li>`
        )
        .join("")}</ul>`;
    }

    function renderPlanEffects(preview) {
      if (!preview.effects.length)
        return `<p class="mwi-shrine-muted">${escapeHtml(t("shrineEffectsUnavailable"))}</p>`;
      return `<dl class="mwi-shrine-effect-comparison">${preview.effects.map((effect) => `<div><dt>${escapeHtml(effects.name(effect))}</dt><dd><span>${escapeHtml(effects.value(effect, effect.start))}</span><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4"/></svg><strong>${escapeHtml(effects.value(effect, effect.target))}</strong><small>${escapeHtml(t("shrineGain", { value: effects.value(effect, effect.gain) }))}</small></dd></div>`).join("")}</dl>`;
    }

    function renderGuildUpgradePlans(panel, entries, shrineLevelsByHrid = null) {
      const list = panel.querySelector('[data-role="upgrade-plan-list"]');
      let picker = pickers.get(list);
      if (!picker) {
        picker = pickerApi.createManager(list, escapeHtml);
        pickers.set(list, picker);
      }
      const pickerSnapshot = picker.capture();
      const plannedHrids = new Set(state.upgradePlans.map((plan) => plan.guildBuffHrid));
      const entriesByHrid = new Map(entries.map((entry) => [entry.hrid, entry]));
      const levelsMap = shrineLevelsByHrid || buildShrineLevelsMap(entries);
      const openPlans = new Set(state.upgradePlans.filter((plan) => plan.stepsExpanded).map((plan) => plan.id));
      for (const node of list.querySelectorAll("details[data-shrine-steps]")) {
        const id = node.closest("[data-plan-id]").dataset.planId;
        if (node.open) openPlans.add(id);
        else openPlans.delete(id);
      }
      const active = list.ownerDocument.activeElement;
      const focusedPlan = list.contains(active) ? active.closest("[data-plan-id]")?.dataset.planId : null;
      const focusedRole = active?.dataset?.role;
      const focusedSteps = active?.matches("summary[data-shrine-steps-summary]");
      const sprite = guildBuildingSpriteBaseHref?.() || "";
      const plansMarkup = state.upgradePlans
        .map((plan) => {
          const entry = entriesByHrid.get(plan.guildBuffHrid);
          if (!entry) return "";
          const buffOptions = [false, true]
            .map(
              (combat) =>
                `<optgroup label="${escapeHtml(t(combat ? "domainCombat" : "domainLife"))}">${entries
                  .filter((candidate) => isCombatGuildBuff(candidate) === combat)
                  .map(
                    (candidate) =>
                      `<option value="${escapeHtml(candidate.hrid)}" ${candidate.hrid === plan.guildBuffHrid ? "selected" : ""} ${candidate.hrid !== plan.guildBuffHrid && (plannedHrids.has(candidate.hrid) || currentGuildBuffLevel(candidate) >= candidate.maxLevel) ? "disabled" : ""}>${escapeHtml(GUILD_SHRINE_NAME_KEYS[candidate.detail.shrineHrid] ? t(GUILD_SHRINE_NAME_KEYS[candidate.detail.shrineHrid]) : guildBuffLabel(candidate.detail, candidate.hrid))}</option>`
                  )
                  .join("")}</optgroup>`
            )
            .join("");
          const shrineHrid = entry.detail.shrineHrid || "";
          const cap = levelsMap.has(shrineHrid) ? levelsMap.get(shrineHrid) : guildShrineLevelByHrid(shrineHrid);
          const preview = core.guildBuffUpgradePreview(entry.detail, plan.startLevel, plan.targetLevel);
          const knownLevel = state.guildBuffLevels != null;
          const current = knownLevel ? formatNumber(currentGuildBuffLevel(entry)) : t("notRead");
          const aboveCap = cap !== null && plan.targetLevel > cap;
          const icon = guildBuildingIconMarkup?.({ hrid: shrineHrid }, sprite) || "";
          const title = guildBuffLabel(entry.detail, entry.hrid);
          const collapsed = plan.collapsed === true;
          const bodyId = `mwi-shrine-plan-body-${plan.id}`;
          return `<article class="mwi-upgrade-plan" data-plan-id="${escapeHtml(plan.id)}" data-guild-buff-hrid="${escapeHtml(entry.hrid)}" data-shrine-hrid="${escapeHtml(shrineHrid)}" data-domain="${isCombatGuildBuff(entry) ? "combat" : "life"}" aria-label="${escapeHtml(title)}">
          <div class="mwi-shrine-plan-header">
          <span class="mwi-shrine-plan-icon" aria-hidden="true">${icon}</span>
          <div class="mwi-upgrade-plan-shrine"><span class="mwi-upgrade-field-label">${escapeHtml(t("shrine"))} · ${escapeHtml(t(isCombatGuildBuff(entry) ? "domainCombat" : "domainLife"))}</span><select data-role="plan-buff" aria-label="${escapeHtml(t("shrine"))}">${buffOptions}</select></div>
          <div class="mwi-shrine-level-controls"><div class="mwi-upgrade-plan-start"><span class="mwi-upgrade-field-label">${escapeHtml(t("startLevel"))}</span><select data-role="plan-start" aria-label="${escapeHtml(t("startLevel"))}">${levelOptionMarkup(0, entry.maxLevel - 1, plan.startLevel)}</select></div><span class="mwi-upgrade-level-arrow" aria-hidden="true">→</span><div class="mwi-upgrade-plan-target"><span class="mwi-upgrade-field-label">${escapeHtml(t("targetLevel"))}</span><select data-role="plan-target" aria-label="${escapeHtml(t("targetLevel"))}">${levelOptionMarkup(plan.startLevel + 1, entry.maxLevel, plan.targetLevel)}</select></div></div>
          <div class="mwi-shrine-collapse-bar"><button type="button" data-role="toggle-plan" aria-expanded="${!collapsed}" aria-controls="${escapeHtml(bodyId)}" aria-label="${escapeHtml(t(collapsed ? "shrineExpandNamed" : "shrineCollapseNamed", { shrine: title }))}"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>${escapeHtml(t(collapsed ? "shrineExpand" : "shrineCollapse"))}</button></div>
          <button class="mwi-remove-plan" data-role="remove-plan" type="button" title="${escapeHtml(t("removePlan"))}" aria-label="${escapeHtml(t("shrineRemoveNamed", { shrine: title }))}"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg></button>
          </div>
          <div class="mwi-shrine-plan-overview"><p class="mwi-shrine-level-status">${escapeHtml(t("shrineLevelStatus", { current, cap: cap === null ? t("notRead") : formatNumber(cap) }))}</p>
          ${!knownLevel ? `<p class="mwi-shrine-warning">${escapeHtml(t("shrineStartAssumed"))}</p>` : ""}
          ${cap === null ? `<p class="mwi-shrine-warning">${escapeHtml(t("shrineCapUnknown"))}</p>` : aboveCap ? `<p class="mwi-shrine-warning" data-shrine-cap-warning>${escapeHtml(t("shrineAboveCap", { level: formatNumber(cap) }))}</p>` : ""}</div>
          <div class="mwi-shrine-plan-body" id="${escapeHtml(bodyId)}"${collapsed ? " hidden" : ""}>
          <div class="mwi-shrine-target-actions"><button type="button" data-role="shrine-target-next">${escapeHtml(t("shrineNextLevel"))}</button><button type="button" data-role="shrine-target-cap" data-target-level="${cap === null ? "" : Math.min(cap, entry.maxLevel)}"${cap === null || cap <= plan.startLevel ? " disabled" : ""}>${escapeHtml(t("shrineToGuildCap"))}</button></div>
          <section class="mwi-shrine-plan-effects" aria-label="${escapeHtml(t("shrineEffectComparison"))}"><h4>${escapeHtml(t("shrineEffectComparison"))}<small>${escapeHtml(t("shrineLevelRange", { start: plan.startLevel, target: plan.targetLevel }))}</small></h4>${renderPlanEffects(preview)}</section>
          <section class="mwi-shrine-plan-cost" aria-label="${escapeHtml(t("shrineRangeCost"))}"><h4>${escapeHtml(t("shrineRangeCost"))}</h4>${renderPlanMaterials(preview)}</section>
          <details class="mwi-shrine-steps" data-shrine-steps${openPlans.has(plan.id) ? " open" : ""}><summary data-shrine-steps-summary>${escapeHtml(t("shrineSteps", { count: preview.steps.length }))}</summary><ol>${preview.steps.map((step) => `<li data-shrine-step="${step.level}"><div class="mwi-shrine-step-heading"><strong>${escapeHtml(t("shrineStepLevel", { start: step.level - 1, target: step.level }))}</strong><span>${step.effects.length ? step.effects.map((effect) => escapeHtml(`${effects.name(effect)} ${effects.value(effect, effect.value)}`)).join(" · ") : escapeHtml(t("shrineEffectsUnavailable"))}</span></div>${renderPlanMaterials({ status: "ok", totals: step.totals })}</li>`).join("")}</ol>${preview.status !== "ok" ? renderPlanMaterials(preview) : ""}</details>
          </div>
        </article>`;
        })
        .join("");
      const replaced = updateRenderedMarkup(list, plansMarkup);
      picker.sync(
        (select, option) => {
          if (select.dataset.role !== "plan-buff") return {};
          const candidate = entriesByHrid.get(option.value);
          if (!candidate) return {};
          const start = option.selected
            ? Number(select.closest("[data-plan-id]").querySelector('[data-role="plan-start"]').value)
            : state.guildBuffLevels == null
              ? null
              : currentGuildBuffLevel(candidate);
          let tokenCost;
          if (start === null || start < candidate.maxLevel) {
            const materials =
              start === null ? null : core.aggregateGuildBuffLevelCosts(candidate.detail.levelCosts, start, start + 1);
            const estimate =
              materials?.status === "ok"
                ? core.estimateGuildUpgradeCosts(
                    materials.totals,
                    {},
                    {},
                    {
                      useGuildTokensForMissingCredits: true,
                      guildTokenCreditConversions: GUILD_TOKEN_CREDIT_CONVERSIONS
                    }
                  )
                : null;
            tokenCost = estimate?.status === "ok" ? formatNumber(estimate.guildTokensRequired) : "—";
          }
          return {
            icon: guildBuildingIconMarkup?.({ hrid: candidate.detail.shrineHrid }, sprite) || "",
            description: effects.summary(candidate.detail),
            reason: option.disabled ? t(plannedHrids.has(candidate.hrid) ? "shrineAlreadyPlanned" : "shrineMaxed") : "",
            tokenCost,
            tokenCostLabel: t("shrineNextLevelTokenCost")
          };
        },
        pickerSnapshot,
        replaced
      );
      if (focusedPlan && (focusedRole || focusedSteps)) {
        const row = [...list.querySelectorAll("[data-plan-id]")].find((node) => node.dataset.planId === focusedPlan);
        const control = focusedSteps
          ? row?.querySelector("summary[data-shrine-steps-summary]")
          : [...(row?.querySelectorAll("[data-role]") || [])].find((node) => node.dataset.role === focusedRole);
        control?.focus({ preventScroll: true });
      }
      const count = panel.querySelector('[data-role="upgrade-plan-count"]');
      if (count) count.textContent = t("selectedUpgradePlanCount", { count: formatNumber(state.upgradePlans.length) });
      updateGuildShrineTargetActions(panel, entries, levelsMap);
    }

    function guildTokenCreditSelectionState() {
      const selectedCount = CREDIT_TYPES.reduce(
        (count, [hrid]) => count + (state.guildTokenCreditHrids.has(hrid) ? 1 : 0),
        0
      );
      return {
        selectedCount,
        allSelected: selectedCount === CREDIT_TYPES.length,
        partiallySelected: selectedCount > 0 && selectedCount < CREDIT_TYPES.length
      };
    }

    function updateGuildTokenCreditPlanButton(panel) {
      const button = panel.querySelector('[data-role="toggle-guild-token-credit-plan"]');
      if (!button) return;
      const selection = guildTokenCreditSelectionState();
      const activeState = selection.allSelected ? "true" : selection.partiallySelected ? "mixed" : "false";
      button.dataset.active = activeState;
      button.setAttribute("aria-pressed", activeState);
      const indicator = button.querySelector(".mwi-token-credit-plan-indicator");
      if (indicator) indicator.textContent = selection.allSelected ? "✓" : selection.partiallySelected ? "−" : "";
    }

    function renderGuildTokenCreditPlanToggle() {
      if (!SHOW_ALL_CREDIT_TOKEN_TOGGLE) return "";
      const selection = guildTokenCreditSelectionState();
      const activeState = selection.allSelected ? "true" : selection.partiallySelected ? "mixed" : "false";
      const indicator = selection.allSelected ? "✓" : selection.partiallySelected ? "−" : "";
      return `<button class="mwi-token-credit-plan-toggle" data-role="toggle-guild-token-credit-plan" data-active="${activeState}" type="button" aria-pressed="${activeState}"><span class="mwi-token-credit-plan-indicator" aria-hidden="true">${indicator}</span><span class="mwi-token-credit-plan-copy"><strong>${escapeHtml(t("useGuildTokensForMissingCredits"))}</strong></span></button>`;
    }

    function renderGuildTokenBudgetControl() {
      const snapMarks = GUILD_TOKEN_BUDGET_SNAP_PERCENTAGES.map(
        (percentage) => `<i data-percentage="${percentage}" style="--mwi-snap-position:${percentage}%"></i>`
      ).join("");
      return `<section class="mwi-token-budget" data-role="guild-token-budget-control"><div class="mwi-token-budget-heading"><strong>${escapeHtml(t("autoGuildTokenBudget"))}</strong></div><div class="mwi-token-budget-inputs"><span class="mwi-token-budget-range-wrap"><input data-role="guild-token-budget-range" type="range" min="0" max="0" step="1" value="0" disabled aria-label="${escapeHtml(t("autoGuildTokenBudget"))}"><span class="mwi-token-budget-snap-points" aria-hidden="true">${snapMarks}</span></span><output class="mwi-token-budget-percent" data-role="guild-token-budget-percent" aria-live="polite">0%</output><label><input data-role="guild-token-budget-number" type="number" min="0" max="0" step="1" value="0" disabled><span>${escapeHtml(t("guildTokens"))}</span></label></div><span class="mwi-token-budget-available" data-role="guild-token-budget-available">${escapeHtml(t("autoGuildTokenBudgetAvailable", { count: "0" }))}</span></section>`;
    }

    function updateGuildTokenBudgetPercentage(panel, value, max, snappedTo = null) {
      const range = panel.querySelector('[data-role="guild-token-budget-range"]');
      const output = panel.querySelector('[data-role="guild-token-budget-percent"]');
      if (!range || !output) return;
      const percentage = core.guildTokenBudgetPercentage(value, max);
      output.value = `${percentage}%`;
      output.textContent = `${percentage}%`;
      output.dataset.snapped = String(snappedTo !== null);
      range.setAttribute("aria-valuetext", `${percentage}% · ${formatNumber(value)} ${t("guildTokens")}`);
    }

    function updateGuildTokenBudgetControl(panel, estimate, hasInventory) {
      const range = panel.querySelector('[data-role="guild-token-budget-range"]');
      const number = panel.querySelector('[data-role="guild-token-budget-number"]');
      const available = panel.querySelector('[data-role="guild-token-budget-available"]');
      if (!range || !number || !available) return;
      const max =
        hasInventory && estimate ? Math.max(0, Math.floor(Number(estimate.autoGuildTokenBudgetAvailable) || 0)) : 0;
      const effective = state.autoGuildTokenBudget === null ? max : Math.min(max, state.autoGuildTokenBudget);
      for (const input of [range, number]) {
        input.max = String(max);
        input.value = String(effective);
        input.disabled = !hasInventory;
      }
      const effectivePercentage = core.guildTokenBudgetPercentage(effective, max);
      const snappedTo =
        range.dataset.dragging === "true" && GUILD_TOKEN_BUDGET_SNAP_PERCENTAGES.includes(effectivePercentage)
          ? effectivePercentage
          : null;
      updateGuildTokenBudgetPercentage(panel, effective, max, snappedTo);
      available.textContent = t("autoGuildTokenBudgetAvailable", { count: formatNumber(max) });
    }

    function setGuildTokenBudget(panel, rawValue, options = {}) {
      const range = panel.querySelector('[data-role="guild-token-budget-range"]');
      const number = panel.querySelector('[data-role="guild-token-budget-number"]');
      if (!range || !number || rawValue === "") return;
      const max = Math.max(0, Number(range.max) || 0);
      const resolved = options.snap
        ? core.snapGuildTokenBudget(rawValue, max, {
            snapPercentages: GUILD_TOKEN_BUDGET_SNAP_PERCENTAGES,
            thresholdPercentage: GUILD_TOKEN_BUDGET_SNAP_THRESHOLD_PERCENTAGE
          })
        : { value: Math.min(max, Math.max(0, Math.floor(Number(rawValue) || 0))), snappedTo: null };
      const value = resolved.value;
      state.autoGuildTokenBudget = value;
      range.value = String(value);
      number.value = String(value);
      updateGuildTokenBudgetPercentage(panel, value, max, resolved.snappedTo);
      persistPluginUiState();
      guildTokenBudgetRefreshTask.schedule(panel);
    }

    function renderUpgradeCostText(gold, guildTokens, showZeroGuildTokens) {
      const parts = [`${core.formatCompactCost(gold)} ${t("gold")}`];
      if (guildTokens > 0 || showZeroGuildTokens) parts.push(`${formatNumber(guildTokens)} ${t("guildTokens")}`);
      return parts.join(" + ");
    }

    function renderUpgradeCostSummary(estimate, hasInventory) {
      if (!estimate)
        return `<div class="mwi-upgrade-cost-summary mwi-upgrade-cost-unavailable">${escapeHtml(t("noSnapshotEstimate"))}</div>`;
      const partial = estimate.status !== "ok";
      const missingNames = estimate.unpricedItemHrids
        .map(itemNameForMaterial)
        .join(ui().locale === "zh-CN" ? "、" : ", ");
      const totalLabel = partial ? t("partialEstimatedCost") : t("estimatedTotalCost");
      const missingLabel = partial ? t("partialAfterInventory") : t("afterInventory");
      const inventoryNote = hasInventory
        ? ""
        : `<div class="mwi-upgrade-cost-note">${escapeHtml(t("inventoryUnavailable"))}</div>`;
      const priceNote = partial
        ? `<div class="mwi-upgrade-cost-note">${escapeHtml(t("noCreditPrice", { items: missingNames }))}</div>`
        : "";
      const tokenExchangeNote =
        estimate.guildTokenCreditExchangeRequired > 0
          ? `<div class="mwi-upgrade-cost-note mwi-upgrade-token-note">${escapeHtml(t("guildTokenCreditPlanSummary", { count: formatNumber(estimate.guildTokenCreditExchangeRequired) }))}</div>`
          : "";
      const autoTokenNote =
        estimate.autoGuildTokenCreditExchangeUsed > 0
          ? `<div class="mwi-upgrade-cost-note mwi-upgrade-auto-token-note">${escapeHtml(t("autoGuildTokenPlanSummary", { count: formatNumber(estimate.autoGuildTokenCreditExchangeUsed) }))}</div>`
          : "";
      return `<section class="mwi-upgrade-cost-summary"><div class="mwi-upgrade-cost-title">${escapeHtml(t("costSummary"))}</div><div><span>${escapeHtml(totalLabel)}</span><strong>${renderUpgradeCostText(estimate.totalGold, estimate.guildTokensRequired)}</strong></div><div><span>${escapeHtml(missingLabel)}</span><strong>${renderUpgradeCostText(estimate.missingGold, estimate.guildTokensMissing, estimate.guildTokenCreditExchangeRequired > 0)}</strong></div>${tokenExchangeNote}${autoTokenNote}${inventoryNote}${priceNote}</section>`;
    }

    function renderGuildTokenMaterialPlan(exchange, hasInventory, materialInventory, automatic) {
      const requiredGuildTokens = automatic ? exchange.spentGuildTokens : exchange.requiredGuildTokens;
      const detail = automatic
        ? t("autoGuildTokenCoverage", { count: formatNumber(exchange.coveredCredits) })
        : t("backpackInventory", {
            count: hasInventory
              ? formatNumber(Number(materialInventory && materialInventory["/items/guild_token"]) || 0)
              : t("notRead")
          });
      const needLabel = automatic ? t("autoGuildTokenExchangeNeeds") : t("guildTokenExchangeNeeds");
      return `<div class="mwi-material-plan-item" data-guide-item-hrid="/items/guild_token"><span class="mwi-material-plan-icon">${iconMarkup("/items/guild_token", itemNameForMaterial("/items/guild_token"))}</span><span><b>${escapeHtml(itemNameForMaterial("/items/guild_token"))}</b><small>${escapeHtml(detail)}</small></span></div><div class="mwi-material-plan-need"><small>${escapeHtml(needLabel)}</small><strong>${formatNumber(requiredGuildTokens)}</strong></div><span class="mwi-material-plan-rate">${escapeHtml(t("exchangeRate", { items: `${formatNumber(exchange.guildTokenCount)} ${t("guildTokens")}`, credits: creditQuantity(exchange.creditCount) }))}</span>`;
    }

    function renderOptimalMaterialPlan(plan, hasInventory, materialInventory) {
      if (!plan)
        return `<div class="mwi-material-plan-unavailable">${escapeHtml(t("optimalExchangeUnavailable"))}</div>`;
      return `<div class="mwi-material-plan-item" data-guide-item-hrid="${escapeHtml(plan.itemHrid)}"><span class="mwi-material-plan-icon">${marketItemIconMarkup(plan.itemHrid, itemNameForMaterial(plan.itemHrid), "", hasInventory ? Math.max(0, plan.requiredItems - (Number(materialInventory?.[plan.itemHrid]) || 0)) : null)}</span><span><b>${escapeHtml(itemNameForMaterial(plan.itemHrid))}</b><small>${escapeHtml(t("backpackInventory", { count: hasInventory ? formatNumber(Number(materialInventory && materialInventory[plan.itemHrid]) || 0) : t("notRead") }))}</small></span></div><div class="mwi-material-plan-need"><small>${escapeHtml(t("optimalExchangeNeeds"))}</small><strong>${formatNumber(plan.requiredItems)}</strong></div><span class="mwi-material-plan-rate">${escapeHtml(t("exchangeRate", { items: itemQuantity(plan.itemCount), credits: creditQuantity(plan.creditCount) }))}</span>`;
    }

    function renderMaterialTotals(
      results,
      totals,
      estimate,
      hasInventory,
      creditMaterialPlans,
      materialInventory,
      entries
    ) {
      const entryByHrid = new Map((entries || guildBuffEntries()).map((candidate) => [candidate.hrid, candidate]));
      const planSummary = results
        .map((plan) => {
          const entry = entryByHrid.get(plan.guildBuffHrid);
          const label = entry ? guildBuffLabel(entry.detail, entry.hrid) : plan.guildBuffHrid;
          return `<span>${escapeHtml(label)} ${plan.startLevel} -> ${plan.targetLevel}</span>`;
        })
        .join(`<span class="mwi-plan-separator">${ui().locale === "zh-CN" ? "，" : ", "}</span>`);
      const estimateRows = Object.fromEntries(((estimate && estimate.rows) || []).map((row) => [row.itemHrid, row]));
      const displayTotals =
        estimate && estimate.rows.length
          ? estimate.rows.map((row) => ({ itemHrid: row.itemHrid, count: row.required }))
          : totals;
      const materials = [...displayTotals]
        .sort(materialOrder)
        .map((item) => {
          const row = estimateRows[item.itemHrid];
          const inventoryText = row
            ? `${escapeHtml(t("inventory", { count: formatNumber(row.owned) }))} · ${item.itemHrid === "/items/guild_token" && row.missing > 0 ? `<span class="mwi-material-shortfall">${escapeHtml(t("missingCount", { count: formatNumber(row.missing) }))}</span>` : escapeHtml(t("missingCount", { count: formatNumber(row.missing) }))}`
            : escapeHtml(t("inventoryNotRead"));
          const creditColor = creditColorByHrid.get(item.itemHrid);
          const isGuildCredit = creditColor !== undefined;
          const useGuildTokens = isGuildCredit && state.guildTokenCreditHrids.has(item.itemHrid);
          const plan = creditMaterialPlans && creditMaterialPlans[item.itemHrid];
          const tokenExchange = row && row.guildTokenExchange;
          const autoTokenExchange = row && row.autoGuildTokenExchange;
          const accent = creditColor || (item.itemHrid === "/items/guild_token" ? "#e65d68" : "#7778b4");
          const exchangeMode = useGuildTokens ? t("guildTokenCreditMode") : t("optimalItemCreditMode");
          const exchangeModeMarkup = isGuildCredit
            ? `<button class="mwi-material-exchange-mode" data-role="toggle-credit-token-mode" data-credit-hrid="${escapeHtml(item.itemHrid)}" data-active="${String(useGuildTokens)}" type="button" aria-pressed="${String(useGuildTokens)}">${escapeHtml(exchangeMode)}</button>`
            : "";
          const conversionPlans = [];
          if (row && row.missing > 0 && isGuildCredit) {
            if (tokenExchange) {
              conversionPlans.push(
                `<div class="mwi-material-plan">${renderGuildTokenMaterialPlan(tokenExchange, hasInventory, materialInventory, false)}</div>`
              );
            } else {
              if (autoTokenExchange)
                conversionPlans.push(
                  `<div class="mwi-material-plan mwi-material-plan-auto">${renderGuildTokenMaterialPlan(autoTokenExchange, hasInventory, materialInventory, true)}</div>`
                );
              if ((row.remainingMissing ?? row.missing) > 0)
                conversionPlans.push(
                  `<div class="mwi-material-plan">${renderOptimalMaterialPlan(plan, hasInventory, materialInventory)}</div>`
                );
            }
          }
          if (row && row.missing <= 0 && isGuildCredit)
            conversionPlans.push(
              `<div class="mwi-material-plan-covered">✓ ${escapeHtml(t("inventoryCoveredNoExchange"))}</div>`
            );
          const rowClass = item.itemHrid === "/items/guild_token" ? " mwi-material-row-token" : "";
          const materialIcon =
            isGuildCredit || item.itemHrid === "/items/guild_token" || item.itemHrid === "/items/coin"
              ? iconMarkup(item.itemHrid, itemNameForMaterial(item.itemHrid))
              : marketItemIconMarkup(
                  item.itemHrid,
                  itemNameForMaterial(item.itemHrid),
                  "",
                  hasInventory ? row?.missing : null
                );
          const guideMissing = row ? Math.max(0, Number(row.remainingMissing ?? row.missing) || 0) : 0;
          return `<article class="mwi-material-row${rowClass}" data-item-hrid="${escapeHtml(item.itemHrid)}" data-guide-missing="${escapeHtml(guideMissing)}" style="--mwi-material-accent:${accent}"><div class="mwi-material-credit">${materialIcon}<span class="mwi-material-copy"><span class="mwi-material-name">${escapeHtml(itemNameForMaterial(item.itemHrid))}</span><small>${hasInventory ? inventoryText : escapeHtml(t("inventoryNotRead"))}</small></span></div><div class="mwi-material-required"><small>${escapeHtml(t("requiredThisTime"))}</small><strong>${formatNumber(item.count)}</strong></div>${exchangeModeMarkup || '<span class="mwi-material-exchange-mode-spacer" aria-hidden="true"></span>'}<div class="mwi-material-plans">${conversionPlans.join("")}</div></article>`;
        })
        .join("");
      return `<div class="mwi-plan-summary">${planSummary}</div>${renderUpgradeCostSummary(estimate, hasInventory)}<div class="mwi-material-list">${materials}</div>`;
    }

    function shrineGuidePlans(entries, shrineLevelsByHrid = null) {
      const byHrid = new Map(entries.map((entry) => [entry.hrid, entry]));
      const levelsMap = shrineLevelsByHrid || buildShrineLevelsMap(entries);
      return state.upgradePlans.flatMap((plan) => {
        const entry = byHrid.get(plan.guildBuffHrid);
        if (!entry || !entry.detail || !entry.detail.shrineHrid) return [];
        const shrineHrid = entry.detail.shrineHrid;
        return [
          {
            guildBuffHrid: entry.hrid,
            shrineHrid,
            domain: isCombatGuildBuff(entry) ? "combat" : "life",
            label: guildBuffLabel(entry.detail, entry.hrid),
            currentLevel: currentGuildBuffLevel(entry),
            targetLevel: plan.targetLevel,
            cap: levelsMap.has(shrineHrid) ? levelsMap.get(shrineHrid) : guildShrineLevelByHrid(shrineHrid)
          }
        ];
      });
    }

    function setShrineGuideContext(context) {
      state.shrineGuideContext = context;
      scheduleShrineGuide();
      scheduleGuildExchangeAdvisor(true);
    }

    async function refreshGuildUpgrade(panel) {
      const refreshId = ++state.upgradeRefreshId;
      updateGuildTokenCreditPlanButton(panel);
      refreshOfficialItemNameCatalog();
      const status = panel.querySelector('[data-role="upgrade-status"]');
      const results = panel.querySelector('[data-role="upgrade-results"]');
      const entries = guildBuffEntries();
      refreshGuildTokenValuesCopy(panel);
      if (!entries.length) {
        setShrineGuideContext(null);
        updateGuildTokenBudgetControl(panel, null, false);
        status.textContent = t("noGuildRules");
        updateRenderedMarkup(results, "");
        return;
      }
      const shrineLevelsByHrid = buildShrineLevelsMap(entries);
      ensureGuildUpgradePlans(entries);
      renderGuildUpgradePlans(panel, entries, shrineLevelsByHrid);
      if (!state.upgradePlans.length) {
        const hasAvailableUpgrade = entries.some((entry) => currentGuildBuffLevel(entry) < entry.maxLevel);
        const emptyStatus =
          state.upgradePresetNotice || (hasAvailableUpgrade ? t("noUpgradePlans") : t("allBuffsMaxed"));
        const emptyMessage = state.upgradePresetNotice || (hasAvailableUpgrade ? "" : t("noUpgradeMaterials"));
        setShrineGuideContext({ plans: [], estimate: { rows: [] }, creditMaterialPlans: {} });
        updateGuildTokenBudgetControl(panel, null, Array.isArray(state.characterItems));
        status.textContent = emptyStatus;
        updateRenderedMarkup(results, emptyMessage ? `<div class="mwi-empty">${escapeHtml(emptyMessage)}</div>` : "");
        return;
      }

      const entriesByHrid = new Map(entries.map((entry) => [entry.hrid, entry]));
      const result = core.aggregateGuildBuffPlans(
        state.upgradePlans.map((plan) => {
          const entry = entriesByHrid.get(plan.guildBuffHrid);
          return { ...plan, levelCosts: entry && entry.detail.levelCosts };
        })
      );
      if (result.status !== "ok") {
        setShrineGuideContext({
          plans: shrineGuidePlans(entries, shrineLevelsByHrid),
          estimate: null,
          creditMaterialPlans: {}
        });
        const failed = result.result || {};
        status.textContent =
          failed.status === "missing_cost"
            ? t("missingLevelCost", { level: formatNumber(failed.missingLevel) })
            : t("invalidLevels");
        updateRenderedMarkup(results, "");
        return;
      }
      let estimate = null;
      let creditMaterialPlans = null;
      let materialInventory = inventoryItemCounts();
      const hasInventory = Array.isArray(state.characterItems);
      let snapshotFailed = false;
      const requiredCreditHrids = result.totals
        .map((item) => item.itemHrid)
        .filter((itemHrid) => creditColorByHrid.has(itemHrid));
      const needsMarketSnapshot = requiredCreditHrids.some((itemHrid) => !state.guildTokenCreditHrids.has(itemHrid));
      let creditUnitCosts = {};
      const booksByCredit = new Map();
      try {
        if (needsMarketSnapshot) {
          await loadSnapshot(false);
          if (refreshId !== state.upgradeRefreshId) return;
          creditUnitCosts = bestCreditUnitCosts(booksByCredit);
        }
      } catch (_) {
        snapshotFailed = true;
      }
      if (refreshId !== state.upgradeRefreshId) return;
      estimate = core.estimateGuildUpgradeCosts(result.totals, creditUnitCosts, materialInventory, {
        guildTokenCreditHrids: Array.from(state.guildTokenCreditHrids),
        guildTokenCreditConversions: GUILD_TOKEN_CREDIT_CONVERSIONS,
        autoAllocateSurplusGuildTokens: hasInventory,
        autoGuildTokenBudget: state.autoGuildTokenBudget
      });
      updateGuildTokenBudgetControl(panel, estimate, hasInventory);
      if (!snapshotFailed && needsMarketSnapshot)
        creditMaterialPlans = bestCreditMaterialPlans(estimate, booksByCredit);
      let guideEstimate = estimate;
      let guideCreditMaterialPlans = creditMaterialPlans;
      const activeGuidePlanInputs = state.upgradePlans.flatMap((plan) => {
        const entry = entriesByHrid.get(plan.guildBuffHrid);
        if (!entry) return [];
        const currentLevel = currentGuildBuffLevel(entry);
        if (currentLevel >= plan.targetLevel) return [];
        return [{ ...plan, startLevel: Math.max(currentLevel, plan.startLevel), levelCosts: entry.detail.levelCosts }];
      });
      if (
        activeGuidePlanInputs.length !== state.upgradePlans.length ||
        activeGuidePlanInputs.some((plan) => {
          const original = state.upgradePlans.find((candidate) => candidate.id === plan.id);
          return original && original.startLevel !== plan.startLevel;
        })
      ) {
        const guideResult = core.aggregateGuildBuffPlans(activeGuidePlanInputs);
        if (guideResult.status === "ok") {
          guideEstimate = core.estimateGuildUpgradeCosts(guideResult.totals, creditUnitCosts, materialInventory, {
            guildTokenCreditHrids: Array.from(state.guildTokenCreditHrids),
            guildTokenCreditConversions: GUILD_TOKEN_CREDIT_CONVERSIONS,
            autoAllocateSurplusGuildTokens: hasInventory,
            autoGuildTokenBudget: state.autoGuildTokenBudget
          });
          guideCreditMaterialPlans =
            !snapshotFailed && needsMarketSnapshot ? bestCreditMaterialPlans(guideEstimate, booksByCredit) : null;
        } else {
          guideEstimate = null;
          guideCreditMaterialPlans = null;
        }
      }
      setShrineGuideContext({
        guildStatus: state.guildStatus,
        plans: shrineGuidePlans(entries, shrineLevelsByHrid),
        estimate: guideEstimate,
        creditMaterialPlans: guideCreditMaterialPlans || {},
        guildBuffLevelsKnown: state.guildBuffLevels != null,
        characterItemMarks: state.characterItemMarks || null
      });
      const notices = [
        state.upgradePresetNotice ||
          (state.guildBuffLevels
            ? t("mergedUpgradePlans", { count: formatNumber(result.plans.length) })
            : t("unknownCurrentLevels"))
      ];
      const tokenSelection = guildTokenCreditSelectionState();
      if (tokenSelection.allSelected) notices.push(t("guildTokenCreditPlanActive"));
      else if (tokenSelection.partiallySelected)
        notices.push(t("guildTokenCreditPlanPartialActive", { count: formatNumber(tokenSelection.selectedCount) }));
      if (snapshotFailed) notices.push(t("snapshotFailed"));
      else if (needsMarketSnapshot && state.marketSnapshotFallbackActive) notices.push(t("snapshotFallbackNotice"));
      if (!hasInventory) notices.push(t("inventoryUnavailable"));
      status.textContent = notices.join(" ");
      updateRenderedMarkup(
        results,
        renderMaterialTotals(
          result.plans,
          result.totals,
          estimate,
          hasInventory,
          creditMaterialPlans,
          materialInventory,
          entries
        )
      );
    }

    async function captureUpgradePlanning() {
      extractItemDetailsFromReact(true);
      const entries = guildBuffEntries();
      await loadSnapshot(false);
      const ranked = bestCreditConversions(
        Object.fromEntries(GUILD_TOKEN_CREDIT_CONVERSIONS.map((r) => [r.creditItemHrid, r.creditCount]))
      );
      const unitCosts = Object.fromEntries(
        Object.entries(ranked).map(([hrid, row]) => [hrid, row?.costPerCredit ?? null])
      );
      const tokenValues = core.rankGuildTokenCreditValues(
        GUILD_TOKEN_CREDIT_CONVERSIONS,
        Object.fromEntries(Object.entries(ranked).map(([hrid, row]) => [hrid, row ? [row] : []]))
      );
      const valid = tokenValues.filter((v) => v.status === "ok" && Number.isFinite(v.goldValuePerToken));
      return {
        shrines: entries
          .filter((e) => /^\/guild_buffs\/(tempo|scholar)_(skilling|life)$/.test(e.hrid))
          .map((e) => {
            const cap = guildShrineLevelByHrid(e.detail.shrineHrid);
            const currentLevel = currentGuildBuffLevel(e);
            return {
              hrid: e.hrid,
              level: state.guildBuffLevels == null ? null : currentLevel,
              maxLevel: cap === null ? currentLevel : Math.min(e.maxLevel, cap),
              capacityKnown: cap !== null,
              detail: JSON.parse(JSON.stringify(e.detail)),
              effects: core.guildBuffLevelEffects(e.detail)
            };
          }),
        inventoryKnown: Array.isArray(state.characterItems),
        inventory: inventoryItemCounts(),
        unitCosts,
        exchangeRules: GUILD_TOKEN_CREDIT_CONVERSIONS,
        tokenValues,
        tokenValue: valid.length ? Math.max(...valid.map((v) => v.goldValuePerToken)) : null,
        tokenValueComplete: valid.length === GUILD_TOKEN_CREDIT_CONVERSIONS.length,
        marketAt: state.snapshotTimestamp || state.snapshotFetchedAt || null,
        policy: { tokenCreditHrids: Array.from(state.guildTokenCreditHrids), autoTokenBudget: 0 }
      };
    }

    return {
      captureUpgradePlanning,
      guildBuffEntries,
      guildBuffLabel,
      itemNameForMaterial,
      currentGuildBuffLevel,
      shrineLevelValue,
      shrineIdentityValues,
      applyGuildShrineTargets,
      updateGuildShrineTargetActions,
      addGuildUpgradePlan,
      ensureGuildUpgradePlans,
      clearGuildUpgradePlans,
      removeGuildUpgradePlan,
      guildTokenCreditSelectionState,
      updateGuildTokenCreditPlanButton,
      renderGuildTokenCreditPlanToggle,
      renderGuildTokenBudgetControl,
      setGuildTokenBudget,
      refreshGuildUpgrade
    };
  }

  return { createUpgradeView };
});
