(function (root, factory) {
  const api = factory(
    typeof module !== "undefined" && module.exports ? require("../trial-display.js") : root.MwiGuildTrialDisplay,
    typeof module !== "undefined" && module.exports ? require("./storage-codec.js") : root.MwiGuildStorageCodec
  );
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditStorage = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (displayApi, storageCodec) {
  "use strict";

  const GUILD_BUFF_HRID_PATTERN = /^\/guild_buffs\/[A-Za-z0-9_./-]+$/;
  const GUILD_POINT_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const LEGACY_GUILD_TRIAL_FIRST_START_AT = Date.parse("2026-07-13T00:00:00Z");
  const GUILD_BUILDING_PLANNER_SCHEMA_VERSION = 9;

  function normalizeGuildShrineAutofillExcludedBuffHrids(value) {
    const values =
      Array.isArray(value) || (value && typeof value !== "string" && typeof value[Symbol.iterator] === "function")
        ? Array.from(value)
        : [];
    return Array.from(
      new Set(
        values.filter(
          (guildBuffHrid) => typeof guildBuffHrid === "string" && GUILD_BUFF_HRID_PATTERN.test(guildBuffHrid)
        )
      )
    );
  }

  function normalizePanelView(view, panelViews) {
    return panelViews.includes(view) ? view : "credit";
  }

  function normalizeSidebarDisplayName(value) {
    return typeof value === "string" ? Array.from(value.trim().replace(/\s+/g, " ")).slice(0, 24).join("") : "";
  }

  function normalizePanelOrder(order, panelViews, defaultOrder = panelViews) {
    const allowed = new Set(panelViews);
    const normalized = [];
    for (const view of Array.isArray(order) ? order : []) {
      if (allowed.has(view) && !normalized.includes(view)) normalized.push(view);
    }
    for (const view of defaultOrder) {
      if (allowed.has(view) && !normalized.includes(view)) normalized.push(view);
    }
    for (const view of panelViews) {
      if (!normalized.includes(view)) normalized.push(view);
    }
    return normalized;
  }

  function normalizeGuildPointHistory(value) {
    const source = value && typeof value === "object" ? value : {};
    const parseTimestamp = (raw) => {
      const numeric = Number(raw);
      if (Number.isSafeInteger(numeric) && numeric > 0) return numeric;
      if (typeof raw === "string" && raw.trim()) {
        const parsed = Date.parse(raw);
        if (Number.isSafeInteger(parsed) && parsed > 0) return parsed;
      }
      return null;
    };
    const normalizeObservation = (observation) => {
      const lifetimePoints = Number(observation && observation.lifetimePoints);
      const availablePoints = Number(observation && observation.availablePoints);
      const weekStartAt = parseTimestamp(observation && observation.weekStartAt);
      const observedAt = Number(observation && observation.observedAt);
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
        guildId: String((observation && observation.guildId) || "").slice(0, 160),
        lifetimePoints,
        availablePoints,
        weekStartAt,
        observedAt
      };
    };
    const byWeek = new Map();
    for (const record of Array.isArray(source.weeks) ? source.weeks : []) {
      const weekStartAt = parseTimestamp(record && record.weekStartAt);
      const earnedPoints = Number(record && record.earnedPoints);
      const observedAt = Number(record && record.observedAt);
      if (!weekStartAt || !Number.isSafeInteger(earnedPoints) || earnedPoints < 0) continue;
      const previous = byWeek.get(weekStartAt);
      const nextSource =
        record && ["tracked", "manual", "estimated"].includes(record.source)
          ? record.source
          : previous && ["tracked", "manual", "estimated"].includes(previous.source)
            ? previous.source
            : null;
      byWeek.set(weekStartAt, {
        weekStartAt,
        earnedPoints: previous ? previous.earnedPoints + earnedPoints : earnedPoints,
        complete: Boolean((previous && previous.complete) || (record && record.complete)),
        coverage:
          record?.coverage === "verified" && (!previous || previous.coverage === "verified") ? "verified" : "partial",
        ...(nextSource ? { source: nextSource } : {}),
        observedAt:
          Number.isSafeInteger(observedAt) && observedAt > 0
            ? Math.max(previous ? previous.observedAt : 0, observedAt)
            : previous
              ? previous.observedAt
              : weekStartAt
      });
    }
    const manualByWeek = new Map();
    for (const record of Array.isArray(source.manualWeeks) ? source.manualWeeks : []) {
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
      manualByWeek.set(weekStartAt, {
        weekStartAt,
        earnedPoints,
        observedAt: Number.isSafeInteger(observedAt) && observedAt > 0 ? observedAt : weekStartAt
      });
    }
    return {
      guildId: String(source.guildId || "").slice(0, 160),
      lastObservation: normalizeObservation(source.lastObservation),
      weeks: Array.from(byWeek.values()).sort((left, right) => left.weekStartAt - right.weekStartAt),
      manualWeeks: Array.from(manualByWeek.values()).sort((left, right) => left.weekStartAt - right.weekStartAt)
    };
  }

  function migrateLegacyGuildPointManualWeeks(value, schemaVersion, firstTrialStartAt) {
    const normalized = normalizeGuildPointHistory(value);
    if (Number(schemaVersion) >= 7) return normalized;
    const firstTrial = Number(firstTrialStartAt);
    if (!Number.isSafeInteger(firstTrial) || firstTrial <= 0) return normalized;
    const currentWeekStarts = new Set(
      normalized.manualWeeks
        .filter((record) => (record.weekStartAt - firstTrial) % GUILD_POINT_WEEK_MS === 0)
        .map((record) => record.weekStartAt)
    );
    const manualWeeks = normalized.manualWeeks.flatMap((record) => {
      const ordinal = (record.weekStartAt - LEGACY_GUILD_TRIAL_FIRST_START_AT) / GUILD_POINT_WEEK_MS;
      if (!Number.isInteger(ordinal) || ordinal < 0) return [record];
      const weekStartAt = firstTrial + ordinal * GUILD_POINT_WEEK_MS;
      return currentWeekStarts.has(weekStartAt) ? [] : [{ ...record, weekStartAt }];
    });
    return normalizeGuildPointHistory({ ...normalized, manualWeeks });
  }

  function normalizeGuildPointSnapshot(value) {
    if (!value || typeof value !== "object") return null;
    const lifetimePoints = Number(value.lifetimePoints);
    const availablePoints = Number(value.availablePoints);
    const currentWeekPoints =
      value.currentWeekPoints === null || value.currentWeekPoints === undefined ? NaN : Number(value.currentWeekPoints);
    const weekStartAt = Number(value.weekStartAt);
    const observedAt = Number(value.observedAt);
    if (
      !Number.isSafeInteger(lifetimePoints) ||
      lifetimePoints < 0 ||
      !Number.isSafeInteger(availablePoints) ||
      availablePoints < 0 ||
      !Number.isSafeInteger(weekStartAt) ||
      weekStartAt <= 0 ||
      !Number.isSafeInteger(observedAt) ||
      observedAt <= 0
    )
      return null;
    return {
      guildId: String(value.guildId || "").slice(0, 160),
      lifetimePoints,
      availablePoints,
      currentWeekPoints: Number.isSafeInteger(currentWeekPoints) && currentWeekPoints >= 0 ? currentWeekPoints : null,
      weekStartAt,
      observedAt
    };
  }

  function guildPointStateFromSnapshot(value, now = Date.now()) {
    const snapshot = normalizeGuildPointSnapshot(value);
    if (!snapshot)
      return {
        guildPointSummary: null,
        guildWeekStartAt: null,
        guildPointSummaryObservedAt: null,
        guildPointSummaryCached: false
      };
    const { weekStartAt, observedAt, currentWeekPoints, ...summary } = snapshot;
    return {
      guildPointSummary: {
        ...summary,
        ...(Number.isSafeInteger(currentWeekPoints) && now >= weekStartAt && now < weekStartAt + GUILD_POINT_WEEK_MS
          ? { currentWeekPoints }
          : {})
      },
      guildWeekStartAt: weekStartAt,
      guildPointSummaryObservedAt: observedAt,
      guildPointSummaryCached: true
    };
  }

  function normalizeTrialDisplay(value) {
    return displayApi.normalize(value);
  }

  function shortText(value, limit = 200) {
    return typeof value === "string" ? value.slice(0, limit) : "";
  }

  function normalizeTrialViewState(value) {
    const source = value && typeof value === "object" ? value : {};
    const member = source.selectedMember;
    const tableSorts = (Array.isArray(source.tableSorts) ? source.tableSorts : [])
      .filter(
        (entry) =>
          Array.isArray(entry) &&
          typeof entry[0] === "string" &&
          entry[0].length <= 500 &&
          entry[1] &&
          Object.hasOwn(displayApi.defaults, entry[1].field) &&
          ["asc", "desc"].includes(entry[1].direction)
      )
      .slice(-500)
      .map(([key, sort]) => [key, { field: sort.field, direction: sort.direction }]);
    return {
      mode: ["week", "project", "player"].includes(source.mode) ? source.mode : "week",
      selectedGuildScope: shortText(source.selectedGuildScope, 500),
      selectedWeek: shortText(source.selectedWeek, 500),
      selectedProject: shortText(source.selectedProject, 500),
      selectedMember:
        member &&
        typeof member.name === "string" &&
        member.name.trim() &&
        (member.id == null || typeof member.id === "string" || Number.isSafeInteger(member.id))
          ? { id: member.id == null ? null : String(member.id).slice(0, 160), name: shortText(member.name) }
          : null,
      returnMode: ["week", "project", "player"].includes(source.returnMode) ? source.returnMode : "week",
      playerSearch: shortText(source.playerSearch),
      playerPickerOpen: source.playerPickerOpen !== false,
      simpleNames: source.simpleNames === true,
      screenshotMode: source.screenshotMode === true,
      displaySettingsOpen: source.displaySettingsOpen === true,
      profileSectionsOpen: Object.fromEntries(
        ["overview", "skills", "equipment", "shrines"].map((key) => [key, source.profileSectionsOpen?.[key] !== false])
      ),
      tableSorts
    };
  }

  function normalizeConstructionUi(value, plans = []) {
    const source = value && typeof value === "object" ? value : {};
    const planned = new Set(plans.map((plan) => plan.buildingHrid));
    return {
      pickerOpen: typeof source.pickerOpen === "boolean" ? source.pickerOpen : plans.length === 0,
      guildPointHistoryOpen: source.guildPointHistoryOpen === true,
      expandedBuildingHrids: [
        ...new Set(
          (Array.isArray(source.expandedBuildingHrids) || source.expandedBuildingHrids instanceof Set
            ? Array.from(source.expandedBuildingHrids)
            : []
          ).filter((hrid) => planned.has(hrid))
        )
      ]
    };
  }

  function createPluginStorage(options) {
    const { location, config, buildingDataApi, marketDataApi, trialHistoryApi } = options;
    const rawStorage = storageCodec.guardStorage(options.storage);
    const storage = storageCodec.createStorage(rawStorage);
    const creditHrids = new Set(config.CREDIT_TYPES.map(([hrid]) => hrid));
    let cachedPlannerKeyHref;
    let cachedPlannerKeyHostname;
    let cachedPlannerKey = "";
    let cachedBuildingDefinitions = null;

    function buildingDefinitionsByHrid() {
      if (!cachedBuildingDefinitions) {
        cachedBuildingDefinitions = new Map(buildingDataApi.definitions().map((entry) => [entry.hrid, entry]));
      }
      return cachedBuildingDefinitions;
    }

    function guildBuildingPlannerStorageKey() {
      const href = location && location.href;
      const hostname = (location && location.hostname) || "game";
      if (cachedPlannerKey && href === cachedPlannerKeyHref && hostname === cachedPlannerKeyHostname) {
        return cachedPlannerKey;
      }
      let characterId = "default";
      try {
        characterId = new URL(href).searchParams.get("characterId") || characterId;
      } catch (_) {
        // A per-host fallback still prevents plans from crossing game regions.
      }
      cachedPlannerKeyHref = href;
      cachedPlannerKeyHostname = hostname;
      cachedPlannerKey = `${config.GUILD_BUILDING_PLAN_STORAGE_PREFIX}:${hostname}:${characterId}`;
      return cachedPlannerKey;
    }

    function guildBuildingPlannerGuildKey(guildId) {
      const normalized = String(guildId || "").trim();
      return normalized
        ? `${guildBuildingPlannerStorageKey()}:guild:${encodeURIComponent(normalized)}`
        : guildBuildingPlannerStorageKey();
    }

    function plannerRecordGuildId(stored) {
      if (!stored || typeof stored !== "object") return "";
      return String(
        stored.guildId || stored.guildPointHistory?.guildId || stored.guildPointSnapshot?.guildId || ""
      ).trim();
    }

    function savedGuildBuildingPlannerGuildId() {
      try {
        const raw = storage && storage.getItem(guildBuildingPlannerStorageKey());
        return raw ? plannerRecordGuildId(JSON.parse(raw)) : "";
      } catch (_) {
        return "";
      }
    }

    function archivePrimaryGuildBuildingPlanner(expectedGuildId = "") {
      try {
        if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") return false;
        const primaryRaw = storage.getItem(guildBuildingPlannerStorageKey());
        if (!primaryRaw) return false;
        const stored = JSON.parse(primaryRaw);
        const storedGuildId = plannerRecordGuildId(stored) || String(expectedGuildId || "").trim();
        if (!storedGuildId) return false;
        const bucketKey = guildBuildingPlannerGuildKey(storedGuildId);
        if (storage.getItem(bucketKey) === null) {
          setItemWithQuotaFallback(bucketKey, primaryRaw);
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    function trialHistoryPrefix() {
      return `${config.TRIAL_HISTORY_STORAGE_PREFIX}:${guildBuildingPlannerStorageKey()}:`;
    }

    function trialDisplayKey() {
      return `${config.TRIAL_DISPLAY_STORAGE_PREFIX}:${guildBuildingPlannerStorageKey()}`;
    }

    function loadTrialDisplay() {
      try {
        return normalizeTrialDisplay(JSON.parse(storage.getItem(trialDisplayKey())));
      } catch (_) {
        return normalizeTrialDisplay(null);
      }
    }

    function saveTrialDisplay(value) {
      try {
        storage.setItem(trialDisplayKey(), JSON.stringify(normalizeTrialDisplay(value)));
        return true;
      } catch (_) {
        return false;
      }
    }

    function loadTrialRankingOrder() {
      try {
        return displayApi.normalizeRankingOrder(JSON.parse(storage.getItem(`${trialDisplayKey()}:ranking-order`)));
      } catch (_) {
        return displayApi.normalizeRankingOrder(null);
      }
    }

    function saveTrialRankingOrder(value) {
      try {
        storage.setItem(`${trialDisplayKey()}:ranking-order`, JSON.stringify(displayApi.normalizeRankingOrder(value)));
        return true;
      } catch (_) {
        return false;
      }
    }

    function loadTrialViewState() {
      try {
        return normalizeTrialViewState(JSON.parse(storage.getItem(`${trialDisplayKey()}:view`)));
      } catch (_) {
        return normalizeTrialViewState(null);
      }
    }

    function saveTrialViewState(value) {
      try {
        const key = `${trialDisplayKey()}:view`;
        const text = JSON.stringify(normalizeTrialViewState(value));
        if (storage.getItem(key) !== text) storage.setItem(key, text);
        return true;
      } catch (_) {
        return false;
      }
    }

    function loadTrialHistory() {
      const records = [];
      let failed = false;
      const prefix = trialHistoryPrefix();
      try {
        for (let index = 0; index < storage.length; index += 1) {
          const key = storage.key(index);
          if (!key || !key.startsWith(prefix)) continue;
          try {
            let record;
            const text = storage.getItem(key, (value) => {
              record = trialHistoryApi.normalizeSnapshot(JSON.parse(value));
              return trialHistoryApi.validSnapshot(record);
            });
            record ??= trialHistoryApi.normalizeSnapshot(JSON.parse(text));
            if (trialHistoryApi.validSnapshot(record)) records.push(record);
            else failed = true;
          } catch (_) {
            failed = true;
          }
        }
      } catch (_) {
        failed = true;
      }
      return {
        records: records.sort(trialHistoryApi.compareSnapshots),
        failed
      };
    }

    function trialRecoveryPrefix() {
      return `mwi-guild-trial-recovery-v1:${guildBuildingPlannerStorageKey()}:`;
    }

    function inspectTrialImport(record) {
      const key = trialHistoryPrefix() + encodeURIComponent(record.key);
      const previousRaw = rawStorage.getItem(key);
      if (previousRaw === null) return { record, status: "new", previousRaw };
      let previous;
      try {
        previous = trialHistoryApi.normalizeSnapshot(JSON.parse(storageCodec.decode(previousRaw)));
      } catch (_) {
        return { record, status: "recoverable", previousRaw };
      }
      if (!trialHistoryApi.validSnapshot(previous)) return { record, status: "recoverable", previousRaw };
      // A valid record under the wrong storage key is still user data, not damage
      // that an import may silently replace.
      if (previous.key !== record.key) return { record, status: "conflict", previousRaw };
      return { ...trialHistoryApi.previewImport([record], [previous])[0], previousRaw };
    }

    function previewTrialImport(incoming, existing = []) {
      const memory = new Map(existing.map((record) => [record.key, record]));
      return incoming.map((record) => {
        // Protect pending captures even when their storage write has failed.
        if (memory.has(record.key)) return trialHistoryApi.previewImport([record], [memory.get(record.key)])[0];
        try {
          return inspectTrialImport(record);
        } catch (_) {
          return { record, status: "unavailable" };
        }
      });
    }

    function trialRecoveryBackupCount() {
      let count = 0;
      const prefix = trialRecoveryPrefix();
      try {
        for (let index = 0; index < rawStorage.length; index += 1)
          if (rawStorage.key(index)?.startsWith(prefix)) count += 1;
      } catch (_) {
        // Counting is optional; failures must not interrupt history browsing.
      }
      return count;
    }

    function isQuotaError(error) {
      if (!error) return false;
      return (
        error.name === "QuotaExceededError" ||
        error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
        error.code === 22 ||
        error.code === 1014 ||
        /quota/i.test(String(error.message || ""))
      );
    }

    function setItemWithQuotaFallback(key, value, options) {
      try {
        storage.setItem(key, value, options);
      } catch (error) {
        if (!isQuotaError(error)) throw error;
        // Evict regenerable market caches before failing a core user save.
        for (const cacheKey of [config.MARKETPLACE_SNAPSHOT_STORAGE_KEY, config.MARKET_LIVE_STORAGE_KEY]) {
          if (cacheKey && cacheKey !== key) {
            try {
              storage.removeItem(cacheKey);
            } catch (_) {
              // Ignore eviction errors and allow retry to decide.
            }
          }
        }
        storage.setItem(key, value, options);
      }
    }

    function loadTrialRecoveryBackups() {
      const backups = [];
      const recoveryPrefix = trialRecoveryPrefix();
      const historyPrefix = trialHistoryPrefix();
      for (let index = 0; index < rawStorage.length; index += 1) {
        const key = rawStorage.key(index);
        if (!key?.startsWith(recoveryPrefix)) continue;
        try {
          const backup = JSON.parse(storageCodec.decode(rawStorage.getItem(key)));
          if (
            backup?.schemaVersion !== 1 ||
            typeof backup.recordKey !== "string" ||
            backup.storageKey !== historyPrefix + encodeURIComponent(backup.recordKey) ||
            typeof backup.rawValue !== "string"
          )
            continue;
          backups.push(backup);
        } catch (_) {
          // Skip an unreadable backup entry instead of blocking all valid recovery backups.
        }
      }
      return backups;
    }

    function backupTrialValue(record, previousRaw) {
      const encodedKey = encodeURIComponent(record.key);
      const prefix = trialRecoveryPrefix() + encodedKey + ":";
      const expectedStorageKey = trialHistoryPrefix() + encodedKey;
      // Retrying a failed recovery must not accumulate identical backup copies.
      for (let index = 0; index < rawStorage.length; index += 1) {
        const key = rawStorage.key(index);
        if (!key?.startsWith(prefix)) continue;
        try {
          const previous = JSON.parse(storageCodec.decode(rawStorage.getItem(key)));
          if (
            previous.schemaVersion === 1 &&
            previous.recordKey === record.key &&
            previous.storageKey === expectedStorageKey &&
            previous.rawValue === previousRaw
          )
            return;
        } catch (_) {
          // Preserve unreadable backups and create a separate verified copy.
        }
      }
      const backup = {
        schemaVersion: 1,
        recordKey: record.key,
        storageKey: expectedStorageKey,
        rawValue: previousRaw,
        savedAt: Date.now()
      };
      let key;
      do {
        key = prefix + (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`);
      } while (rawStorage.getItem(key) !== null);
      const text = storageCodec.encode(JSON.stringify(backup), { trustedJson: true });
      rawStorage.setItem(key, text);
      if (rawStorage.getItem(key) !== text) throw new Error("Trial recovery backup was not saved");
    }

    function importTrialHistory(incoming, { recoveries = [] } = {}) {
      const written = [];
      let duplicates = 0;
      let conflicts = 0;
      const approved = new Map(recoveries.map((entry) => [entry.key, entry.previousRaw]));
      const totals = (entries) => {
        const recovered = entries.filter((entry) => entry.mode === "recovered").length;
        return {
          added: entries.filter((entry) => entry.mode === "new").length,
          dated: entries.filter((entry) => entry.mode === "dated").length,
          ...(recovered ? { recovered } : {})
        };
      };
      const changed = () => {
        throw Object.assign(new Error("Local trial data changed"), { code: "trialImportChanged" });
      };
      const historyPrefix = trialHistoryPrefix();
      try {
        const validated = trialHistoryApi.parseImport(JSON.stringify({ schemaVersion: 2, records: incoming }));
        for (const record of validated) {
          const key = historyPrefix + encodeURIComponent(record.key);
          const { status, previousRaw } = inspectTrialImport(record);
          if (status === "duplicate") {
            duplicates += 1;
            continue;
          }
          if (status === "conflict" || (status === "recoverable" && !approved.has(record.key))) {
            conflicts += 1;
            continue;
          }
          const mode = status === "recoverable" ? "recovered" : status;
          if (mode === "recovered") {
            if (approved.get(record.key) !== previousRaw) changed();
            backupTrialValue(record, previousRaw);
          }
          const text = storageCodec.encode(JSON.stringify(record), { trustedJson: true });
          if (rawStorage.getItem(key) !== previousRaw) changed();
          rawStorage.setItem(key, text);
          written.push({ key, text, previousRaw, mode });
        }
        return {
          status: "imported",
          ...totals(written),
          duplicates,
          conflicts
        };
      } catch (error) {
        const remaining = [];
        // Restore only our own writes, including the exact pre-import value
        // and damaged compressed bytes. Do not overwrite another page's write.
        for (const entry of written) {
          const { key, text, previousRaw } = entry;
          let retained = false;
          try {
            if (rawStorage.getItem(key) === text) {
              if (previousRaw === null) rawStorage.removeItem(key);
              else rawStorage.setItem(key, previousRaw);
            }
            retained = rawStorage.getItem(key) !== previousRaw;
          } catch (_) {
            retained = true;
          }
          if (retained) remaining.push(entry);
        }
        return {
          status: remaining.length ? "partial" : error?.code === "trialImportChanged" ? "stale" : "failed",
          ...totals(remaining),
          duplicates,
          conflicts
        };
      }
    }

    function saveTrialSnapshot(record) {
      try {
        if (!trialHistoryApi.validSnapshot(record)) return false;
        const key = trialHistoryPrefix() + encodeURIComponent(record.key);
        const previous = JSON.parse(storage.getItem(key) || "null");
        const members = { ...(previous?.members || {}), ...record.members };
        // One key per trial: a quota error cannot destroy any older records.
        const levels =
          previous?.memberLevels || record.memberLevels
            ? {
                memberLevels: Object.fromEntries(
                  record.rows.flatMap((row) => {
                    const level =
                      trialHistoryApi.memberLevel(previous || {}, row) ?? trialHistoryApi.memberLevel(record, row);
                    return level === null ? [] : [[row.memberKey ?? row.characterId, level]];
                  })
                )
              }
            : {};
        setItemWithQuotaFallback(
          key,
          JSON.stringify({
            ...trialHistoryApi.withSavedProgress(record, previous),
            members,
            ...levels,
            ...(record.weekTrials || previous?.weekTrials
              ? { weekTrials: record.weekTrials || previous.weekTrials }
              : {}),
            ...(record.membershipEvidence || previous?.membershipEvidence
              ? {
                  membershipEvidence: trialHistoryApi.mergeMembershipEvidence(
                    previous?.membershipEvidence || [],
                    record.membershipEvidence || []
                  )
                }
              : {})
          }),
          { trustedJson: true }
        );
        return true;
      } catch (_) {
        return false;
      }
    }

    function loadSavedPluginUiState() {
      const fallback = {
        collapsedCreditSections: [],
        guildTokenValuesCollapsed: false,
        guildTokenValuesUpgradeCollapsed: false,
        guildTokenCreditHrids: [],
        autoGuildTokenBudget: null,
        shrineGuideEnabled: false,
        maxConversionItemUnitPrice: null,
        guildShrineAutofillExcludedBuffHrids: [],
        showConstructionView: true,
        showTrialHistoryView: true,
        sidebarDisplayName: "",
        settingsOpen: false,
        openHelpTopics: [],
        activeView: "credit",
        panelOrder: normalizePanelOrder([], config.PANEL_VIEWS, config.DEFAULT_PANEL_ORDER),
        targetCredit: config.DEFAULT_TARGET_CREDIT,
        upgradePlans: []
      };
      try {
        const raw = storage && storage.getItem(config.UI_STATE_STORAGE_KEY);
        if (!raw) return fallback;
        const stored = JSON.parse(raw);
        if (!stored || typeof stored !== "object") return fallback;
        const collapsedCreditSections = Array.isArray(stored.collapsedCreditSections)
          ? Array.from(new Set(stored.collapsedCreditSections.filter((hrid) => creditHrids.has(hrid))))
          : [];
        const upgradePlans = Array.isArray(stored.upgradePlans)
          ? stored.upgradePlans
              .filter(
                (plan) =>
                  plan &&
                  typeof plan.guildBuffHrid === "string" &&
                  Number.isSafeInteger(plan.startLevel) &&
                  Number.isSafeInteger(plan.targetLevel)
              )
              .map((plan) => ({
                guildBuffHrid: plan.guildBuffHrid,
                startLevel: plan.startLevel,
                targetLevel: plan.targetLevel,
                ...(plan.collapsed === true ? { collapsed: true } : {}),
                ...(plan.stepsExpanded === true ? { stepsExpanded: true } : {})
              }))
          : [];
        const targetCredit = Number(stored.targetCredit);
        const guildTokenCreditHrids = Array.isArray(stored.guildTokenCreditHrids)
          ? Array.from(new Set(stored.guildTokenCreditHrids.filter((hrid) => creditHrids.has(hrid))))
          : stored.useGuildTokensForMissingCredits === true
            ? Array.from(creditHrids)
            : [];
        const autoGuildTokenBudgetValue = Number(stored.autoGuildTokenBudget);
        const autoGuildTokenBudget =
          stored.autoGuildTokenBudget === null || stored.autoGuildTokenBudget === undefined
            ? null
            : Number.isSafeInteger(autoGuildTokenBudgetValue) && autoGuildTokenBudgetValue >= 0
              ? autoGuildTokenBudgetValue
              : null;
        const maxConversionItemUnitPriceValue = Number(stored.maxConversionItemUnitPrice);
        const maxConversionItemUnitPrice =
          stored.maxConversionItemUnitPrice !== null &&
          stored.maxConversionItemUnitPrice !== undefined &&
          Number.isSafeInteger(maxConversionItemUnitPriceValue) &&
          maxConversionItemUnitPriceValue > 0
            ? maxConversionItemUnitPriceValue
            : null;
        return {
          collapsedCreditSections,
          guildTokenValuesCollapsed: stored.guildTokenValuesCollapsed === true,
          guildTokenValuesUpgradeCollapsed: stored.guildTokenValuesUpgradeCollapsed === true,
          guildTokenCreditHrids,
          autoGuildTokenBudget,
          shrineGuideEnabled: stored.shrineGuideEnabled === true,
          maxConversionItemUnitPrice,
          guildShrineAutofillExcludedBuffHrids: normalizeGuildShrineAutofillExcludedBuffHrids(
            stored.guildShrineAutofillExcludedBuffHrids
          ),
          // This release opens both pages once for existing installations.
          // Every later save records the policy, preserving subsequent opt-outs.
          showConstructionView: !(Number(stored.defaultViewsVersion) >= 1) || stored.showConstructionView !== false,
          showTrialHistoryView: !(Number(stored.defaultViewsVersion) >= 1) || stored.showTrialHistoryView !== false,
          sidebarDisplayName: normalizeSidebarDisplayName(stored.sidebarDisplayName),
          settingsOpen: stored.settingsOpen === true,
          openHelpTopics: Array.isArray(stored.openHelpTopics)
            ? [
                ...new Set(
                  stored.openHelpTopics.filter(
                    (key) => typeof key === "string" && /^[A-Za-z][A-Za-z0-9]{0,99}$/.test(key)
                  )
                )
              ].slice(0, 50)
            : [],
          activeView: normalizePanelView(stored.activeView, config.PANEL_VIEWS),
          panelOrder: normalizePanelOrder(stored.panelOrder, config.PANEL_VIEWS, config.DEFAULT_PANEL_ORDER),
          targetCredit: Number.isSafeInteger(targetCredit) && targetCredit > 0 ? targetCredit : fallback.targetCredit,
          upgradePlans
        };
      } catch (_) {
        return fallback;
      }
    }

    function loadSavedGuildBuildingPlannerState(guildId = "") {
      const normalizedGuildId = String(guildId || "").trim();
      const fallback = {
        plans: [],
        manualGuildPoints: null,
        guildPointSettings: {
          guildPointForecastStartAt: config.GUILD_TRIAL_FIRST_START_AT,
          guildPointPlanningWeeks: 0
        },
        category: "all",
        search: "",
        constructionUi: normalizeConstructionUi(null),
        guildPointHistory: normalizeGuildPointHistory(normalizedGuildId ? { guildId: normalizedGuildId } : null),
        guildPointSnapshot: null
      };
      try {
        let targetKey = guildBuildingPlannerStorageKey();
        let raw = null;
        let stored = null;
        if (normalizedGuildId) {
          const bucketKey = guildBuildingPlannerGuildKey(normalizedGuildId);
          const bucketRaw = storage && storage.getItem(bucketKey);
          if (bucketRaw) {
            targetKey = bucketKey;
            raw = bucketRaw;
          } else {
            const primaryRaw = storage && storage.getItem(targetKey);
            if (!primaryRaw) return fallback;
            const primaryStored = JSON.parse(primaryRaw);
            const primaryGuildId = plannerRecordGuildId(primaryStored);
            if (primaryGuildId && primaryGuildId !== normalizedGuildId) {
              archivePrimaryGuildBuildingPlanner(primaryGuildId);
              return fallback;
            }
            targetKey = bucketKey;
            raw = primaryRaw;
            stored = primaryStored;
          }
        } else {
          raw = storage && storage.getItem(targetKey);
        }
        if (!raw) return fallback;
        if (stored === null) stored = JSON.parse(raw);
        if (!stored || typeof stored !== "object") return fallback;
        const definitions = buildingDefinitionsByHrid();
        const seenBuildingHrids = new Set();
        const plans = Array.isArray(stored.plans)
          ? stored.plans.flatMap((plan) => {
              const definition = plan && definitions.get(plan.buildingHrid);
              const startLevel = Number(plan && plan.startLevel);
              const targetLevel = Number(plan && plan.targetLevel);
              if (
                !definition ||
                !Number.isSafeInteger(startLevel) ||
                !Number.isSafeInteger(targetLevel) ||
                startLevel < 0 ||
                targetLevel <= startLevel ||
                targetLevel > definition.maxLevel
              )
                return [];
              if (seenBuildingHrids.has(definition.hrid)) return [];
              seenBuildingHrids.add(definition.hrid);
              return [{ buildingHrid: definition.hrid, startLevel, targetLevel }];
            })
          : [];
        const manualGuildPointsValue = Number(stored.manualGuildPoints);
        const manualGuildPoints =
          stored.manualGuildPoints === null || stored.manualGuildPoints === undefined || stored.manualGuildPoints === ""
            ? null
            : Number.isSafeInteger(manualGuildPointsValue) && manualGuildPointsValue >= 0
              ? manualGuildPointsValue
              : null;
        const category = ["all", "core", "life", "combat", "shrine"].includes(stored.category)
          ? stored.category
          : "all";
        const firstWeek = config.GUILD_TRIAL_FIRST_START_AT;
        const currentWeek =
          firstWeek + Math.max(0, Math.floor((Date.now() - firstWeek) / GUILD_POINT_WEEK_MS)) * GUILD_POINT_WEEK_MS;
        const storedStart = Number(stored.guildPointForecastStartAt);
        const validStart =
          Number.isSafeInteger(storedStart) &&
          storedStart >= firstWeek &&
          storedStart <= currentWeek &&
          (storedStart - firstWeek) % GUILD_POINT_WEEK_MS === 0;
        const legacyWeeks = Number(stored.guildPointForecastWeeks);
        const lookback = Number.isSafeInteger(legacyWeeks) && legacyWeeks >= 2 && legacyWeeks <= 12 ? legacyWeeks : 6;
        const snapshot = normalizeGuildPointSnapshot(stored.guildPointSnapshot);
        const includeCurrent =
          Number(stored.schemaVersion) >= 7 &&
          snapshot?.currentWeekPoints > 0 &&
          Number.isSafeInteger(snapshot.weekStartAt) &&
          Math.floor((snapshot.weekStartAt - firstWeek) / GUILD_POINT_WEEK_MS) ===
            Math.floor((currentWeek - firstWeek) / GUILD_POINT_WEEK_MS);
        const guildPointForecastStartAt = validStart
          ? storedStart
          : Math.max(
              firstWeek,
              currentWeek + (includeCurrent ? GUILD_POINT_WEEK_MS : 0) - lookback * GUILD_POINT_WEEK_MS
            );
        let forecastSaveFailed = false;
        if (!validStart) {
          // Freeze the migrated boundary once without rewriting unrelated planner data.
          try {
            storage.setItem(targetKey, JSON.stringify({ ...stored, guildPointForecastStartAt }));
          } catch (_) {
            forecastSaveFailed = true;
          }
        }
        const guildPointPlanningWeeksValue = Number(stored.guildPointPlanningWeeks);
        return {
          plans,
          manualGuildPoints,
          guildPointSettings: {
            guildPointForecastStartAt,
            ...(forecastSaveFailed ? { guildPointForecastSaveFailed: true } : {}),
            guildPointPlanningWeeks:
              Number.isSafeInteger(guildPointPlanningWeeksValue) &&
              guildPointPlanningWeeksValue >= 0 &&
              guildPointPlanningWeeksValue <= 12
                ? guildPointPlanningWeeksValue
                : 0
          },
          category,
          search: shortText(stored.search),
          constructionUi: normalizeConstructionUi(stored.constructionUi, plans),
          guildPointHistory: migrateLegacyGuildPointManualWeeks(
            stored.guildPointHistory,
            stored.schemaVersion,
            config.GUILD_TRIAL_FIRST_START_AT
          ),
          // Older snapshots may have copied the available balance into weekly
          // progress. Preserve all other data and wait for a fresh weekly read.
          guildPointSnapshot: normalizeGuildPointSnapshot(
            stored.guildPointSnapshot && !(Number(stored.schemaVersion) >= 7)
              ? { ...stored.guildPointSnapshot, currentWeekPoints: null }
              : stored.guildPointSnapshot
          )
        };
      } catch (_) {
        return fallback;
      }
    }

    function persistGuildBuildingPlannerState(state, explicitGuildId) {
      try {
        if (!storage || typeof storage.setItem !== "function") return false;
        if (state && state.guildStatus === "none") return true;
        const guildId = String(
          explicitGuildId ??
            state?.guildId ??
            state?.guildPointSummary?.guildId ??
            state?.guildPointHistory?.guildId ??
            ""
        ).trim();
        const serialized = JSON.stringify({
          schemaVersion: GUILD_BUILDING_PLANNER_SCHEMA_VERSION,
          rulesVersion: buildingDataApi.RULES_VERSION,
          ...(guildId ? { guildId } : {}),
          manualGuildPoints: state.manualGuildPoints,
          guildPointForecastStartAt: state.guildPointForecastStartAt,
          guildPointPlanningWeeks: state.guildPointPlanningWeeks,
          category: state.buildingCategory,
          search: shortText(state.buildingSearch),
          constructionUi: normalizeConstructionUi(state.constructionUi, state.buildingPlans),
          guildPointHistory: normalizeGuildPointHistory(state.guildPointHistory),
          guildPointSnapshot: normalizeGuildPointSnapshot({
            ...state.guildPointSummary,
            weekStartAt: state.guildWeekStartAt,
            observedAt: state.guildPointSummaryObservedAt
          }),
          plans: state.buildingPlans.map((plan) => ({
            buildingHrid: plan.buildingHrid,
            startLevel: plan.startLevel,
            targetLevel: plan.targetLevel
          }))
        });
        setItemWithQuotaFallback(guildBuildingPlannerStorageKey(), serialized);
        if (guildId) setItemWithQuotaFallback(guildBuildingPlannerGuildKey(guildId), serialized);
        return true;
      } catch (_) {
        // Keep the current page state when browser storage is unavailable.
        return false;
      }
    }

    function persistPluginUiState(state) {
      try {
        if (!storage || typeof storage.setItem !== "function") return false;
        const upgradePlans = state.upgradePlans.map((plan) => ({
          guildBuffHrid: plan.guildBuffHrid,
          startLevel: plan.startLevel,
          targetLevel: plan.targetLevel,
          ...(plan.collapsed === true ? { collapsed: true } : {}),
          ...(plan.stepsExpanded === true ? { stepsExpanded: true } : {})
        }));
        setItemWithQuotaFallback(
          config.UI_STATE_STORAGE_KEY,
          JSON.stringify({
            collapsedCreditSections: Array.from(state.collapsedCreditSections),
            guildTokenValuesCollapsed: state.guildTokenValuesCollapsed,
            guildTokenValuesUpgradeCollapsed: state.guildTokenValuesUpgradeCollapsed === true,
            guildTokenCreditHrids: Array.from(state.guildTokenCreditHrids),
            autoGuildTokenBudget: state.autoGuildTokenBudget,
            shrineGuideEnabled: state.shrineGuideEnabled,
            maxConversionItemUnitPrice:
              Number.isSafeInteger(state.maxConversionItemUnitPrice) && state.maxConversionItemUnitPrice > 0
                ? state.maxConversionItemUnitPrice
                : null,
            guildShrineAutofillExcludedBuffHrids: normalizeGuildShrineAutofillExcludedBuffHrids(
              state.guildShrineAutofillExcludedBuffHrids
            ),
            defaultViewsVersion: 1,
            showConstructionView: state.showConstructionView === true,
            showTrialHistoryView: state.showTrialHistoryView === true,
            sidebarDisplayName: normalizeSidebarDisplayName(state.sidebarDisplayName),
            settingsOpen: state.settingsOpen === true,
            openHelpTopics: Array.isArray(state.openHelpTopics) ? state.openHelpTopics.slice(0, 50) : [],
            activeView: state.activeView,
            panelOrder: normalizePanelOrder(state.panelOrder, config.PANEL_VIEWS, config.DEFAULT_PANEL_ORDER),
            useGuildTokensForMissingCredits: config.CREDIT_TYPES.every(([hrid]) =>
              state.guildTokenCreditHrids.has(hrid)
            ),
            targetCredit: state.targetCredit,
            upgradePlans
          })
        );
        return true;
      } catch (_) {
        // Keep the current page state when browser storage is unavailable.
        return false;
      }
    }

    function loadSavedLiveMarketData() {
      try {
        const raw = storage && storage.getItem(config.MARKET_LIVE_STORAGE_KEY);
        return marketDataApi.restoreLiveMarketData(raw);
      } catch (_) {
        return { liveData: Object.create(null), revision: 0, valid: false };
      }
    }

    function persistLiveMarketData(liveData, revision) {
      try {
        if (!storage) return;
        if (!Object.keys(liveData).length) {
          storage.removeItem(config.MARKET_LIVE_STORAGE_KEY);
          return;
        }
        const cache = marketDataApi.serializeLiveMarketData(liveData, { revision });
        storage.setItem(config.MARKET_LIVE_STORAGE_KEY, JSON.stringify(cache));
      } catch (_) {
        // A storage quota or privacy restriction must not interrupt the game.
      }
    }

    function loadSavedMarketSnapshot() {
      const fallback = { snapshot: null, fetchedAt: 0 };
      try {
        const raw = storage && storage.getItem(config.MARKETPLACE_SNAPSHOT_STORAGE_KEY);
        if (!raw) return fallback;
        const stored = JSON.parse(raw);
        const fetchedAt = Number(stored && stored.fetchedAt);
        const timestamp = marketDataApi.normalizeMarketTimestamp(stored && stored.timestamp);
        const marketData = marketDataApi.sanitizeMarketData(stored && stored.marketData);
        if (
          !stored ||
          stored.schemaVersion !== 1 ||
          !Number.isSafeInteger(fetchedAt) ||
          fetchedAt <= 0 ||
          timestamp <= 0 ||
          !Object.keys(marketData).length
        )
          return fallback;
        return { snapshot: { timestamp, marketData }, fetchedAt };
      } catch (_) {
        return fallback;
      }
    }

    function persistMarketSnapshot(snapshot, fetchedAt, options) {
      try {
        if (!storage || typeof storage.setItem !== "function") return false;
        const timestamp = marketDataApi.normalizeMarketTimestamp(snapshot && snapshot.timestamp);
        const marketData =
          options &&
          options.sanitized === true &&
          snapshot &&
          snapshot.marketData &&
          typeof snapshot.marketData === "object"
            ? snapshot.marketData
            : marketDataApi.sanitizeMarketData(snapshot && snapshot.marketData);
        const normalizedFetchedAt = Number(fetchedAt);
        if (
          timestamp <= 0 ||
          !Object.keys(marketData).length ||
          !Number.isSafeInteger(normalizedFetchedAt) ||
          normalizedFetchedAt <= 0
        )
          return false;
        storage.setItem(
          config.MARKETPLACE_SNAPSHOT_STORAGE_KEY,
          JSON.stringify({ schemaVersion: 1, fetchedAt: normalizedFetchedAt, timestamp, marketData }),
          { trustedJson: true }
        );
        return true;
      } catch (_) {
        return false;
      }
    }

    function loadMarketplaceRequestState() {
      const forbiddenUntilByOrigin = Object.create(null);
      try {
        const raw = storage && storage.getItem(config.MARKETPLACE_REQUEST_STATE_STORAGE_KEY);
        if (!raw) return { forbiddenUntilByOrigin };
        const stored = JSON.parse(raw);
        if (!stored || stored.schemaVersion !== 1 || !stored.forbiddenUntilByOrigin) {
          return { forbiddenUntilByOrigin };
        }
        for (const origin of config.MARKETPLACE_SNAPSHOT_ORIGINS) {
          const forbiddenUntil = Number(stored.forbiddenUntilByOrigin[origin]);
          if (Number.isSafeInteger(forbiddenUntil) && forbiddenUntil > 0) {
            forbiddenUntilByOrigin[origin] = forbiddenUntil;
          }
        }
      } catch (_) {
        // Invalid request metadata should never block a new request.
      }
      return { forbiddenUntilByOrigin };
    }

    function persistMarketplaceRequestState(requestState) {
      try {
        if (!storage || typeof storage.setItem !== "function") return false;
        const forbiddenUntilByOrigin = Object.create(null);
        for (const origin of config.MARKETPLACE_SNAPSHOT_ORIGINS) {
          const forbiddenUntil = Number(
            requestState && requestState.forbiddenUntilByOrigin && requestState.forbiddenUntilByOrigin[origin]
          );
          if (Number.isSafeInteger(forbiddenUntil) && forbiddenUntil > 0) {
            forbiddenUntilByOrigin[origin] = forbiddenUntil;
          }
        }
        if (!Object.keys(forbiddenUntilByOrigin).length) {
          storage.removeItem(config.MARKETPLACE_REQUEST_STATE_STORAGE_KEY);
          return true;
        }
        storage.setItem(
          config.MARKETPLACE_REQUEST_STATE_STORAGE_KEY,
          JSON.stringify({ schemaVersion: 1, forbiddenUntilByOrigin })
        );
        return true;
      } catch (_) {
        return false;
      }
    }

    function loadPriceReference() {
      try {
        const saved = storage && storage.getItem(config.PRICE_REFERENCE_STORAGE_KEY);
        return config.PRICE_REFERENCES[saved] ? saved : "a";
      } catch (_) {
        return "a";
      }
    }

    function persistPriceReference(reference) {
      try {
        storage && storage.setItem(config.PRICE_REFERENCE_STORAGE_KEY, reference);
      } catch (_) {
        // Keep the current page choice even when browser storage is unavailable.
      }
    }

    return {
      guildBuildingPlannerStorageKey,
      guildBuildingPlannerGuildKey,
      savedGuildBuildingPlannerGuildId,
      archivePrimaryGuildBuildingPlanner,
      loadTrialHistory,
      loadTrialViewState,
      saveTrialViewState,
      loadTrialDisplay,
      saveTrialDisplay,
      loadTrialRankingOrder,
      saveTrialRankingOrder,
      saveTrialSnapshot,
      importTrialHistory,
      previewTrialImport,
      trialRecoveryBackupCount,
      loadTrialRecoveryBackups,
      loadSavedPluginUiState,
      loadSavedGuildBuildingPlannerState,
      persistGuildBuildingPlannerState,
      persistPluginUiState,
      loadSavedLiveMarketData,
      persistLiveMarketData,
      loadSavedMarketSnapshot,
      persistMarketSnapshot,
      loadMarketplaceRequestState,
      persistMarketplaceRequestState,
      loadPriceReference,
      persistPriceReference
    };
  }

  return {
    normalizeTrialViewState,
    normalizeConstructionUi,
    normalizeSidebarDisplayName,
    normalizeTrialDisplay,
    normalizePanelView,
    normalizePanelOrder,
    normalizeGuildPointHistory,
    guildPointStateFromSnapshot,
    normalizeGuildShrineAutofillExcludedBuffHrids,
    createPluginStorage
  };
});
