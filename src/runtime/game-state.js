(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditGameState = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function objectCollection(candidate) {
    return Boolean(candidate && (Array.isArray(candidate) || typeof candidate === "object"));
  }

  function guildShrineLevelRecordKey(record, fallbackKey) {
    if (record && typeof record === "object") {
      const explicitKey = record.guildShrineHrid || record.shrineHrid || record.guildBuildingHrid || record.hrid;
      if (typeof explicitKey === "string" && explicitKey) return explicitKey;
    }
    return String(fallbackKey || "");
  }

  function mergeGuildShrineLevels(previous, incoming) {
    if (!incoming || typeof incoming !== "object") return previous;
    const merged = Object.create(null);
    const append = (source) => {
      const entries = Array.isArray(source)
        ? source.map((record, index) => [guildShrineLevelRecordKey(record, index), record])
        : Object.entries(source || {});
      for (const [fallbackKey, record] of entries) {
        const key = guildShrineLevelRecordKey(record, fallbackKey);
        if (key) merged[key] = record;
      }
    };
    append(previous);
    append(incoming);
    return merged;
  }

  const GUILD_BUILDING_LEVEL_FIELDS = [
    "guildBuildingMap",
    "guildBuildingDict",
    "guildBuildings",
    "guildBuildingLevelMap",
    "guildBuildingLevelDict",
    "guildBuildingLevels"
  ];
  const GUILD_SHRINE_LEVEL_FIELDS = [
    "guildShrineMap",
    "guildShrineDict",
    "guildShrines",
    "guildShrineLevelMap",
    "guildShrineLevelDict",
    "guildShrineLevels",
    ...GUILD_BUILDING_LEVEL_FIELDS
  ];
  const GUILD_BUILDING_DETAIL_FIELDS = ["guildBuildingDetailMap", "guildBuildingDetailDict", "guildBuildingDetails"];
  const GUILD_SHRINE_DETAIL_FIELDS = [
    "guildShrineDetailMap",
    "guildShrineDetailDict",
    "guildShrineDetails",
    ...GUILD_BUILDING_DETAIL_FIELDS
  ];

  function guildWeekStartTimestamp(value) {
    const numeric = Number(value);
    if (Number.isSafeInteger(numeric) && numeric > 0) return numeric;
    const parsed = Date.parse(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }

  function createGameStateAdapter(state) {
    let currentWeekGuildPoints = Number.isSafeInteger(state.guildPointSummary?.currentWeekPoints)
      ? state.guildPointSummary.currentWeekPoints
      : undefined;

    function resetGuildState() {
      currentWeekGuildPoints = undefined;
      state.guildShrineLevels = null;
      state.guildBuildingLevels = null;
      state.guildBuildingLevelsComplete = false;
      state.guildPointSummary = null;
      state.guildWeekStartAt = null;
      state.guildPointSummaryObservedAt = null;
      state.guildPointSummaryCached = false;
    }

    function applyGuildPointSnapshot(snapshotState) {
      if (!snapshotState || typeof snapshotState !== "object") return false;
      Object.assign(state, snapshotState);
      currentWeekGuildPoints = Number.isSafeInteger(state.guildPointSummary?.currentWeekPoints)
        ? state.guildPointSummary.currentWeekPoints
        : undefined;
      return true;
    }

    function setGuildContext(next) {
      const previousStatus = state.guildStatus || "unknown";
      const previousGuildId = String(state.guildId || "");
      const previousGuildName = String(state.guildName || "");
      if (!next || typeof next !== "object") {
        return { changed: false, switched: false, status: previousStatus, guildId: previousGuildId, previousGuildId };
      }
      if (next.status === "none") {
        const changed =
          previousStatus !== "none" ||
          previousGuildId !== "" ||
          previousGuildName !== "" ||
          state.guildBuildingLevels !== null ||
          state.guildShrineLevels !== null ||
          state.guildPointSummary !== null ||
          state.guildWeekStartAt !== null;
        if (changed) resetGuildState();
        state.guildStatus = "none";
        state.guildId = "";
        state.guildName = "";
        return { changed, switched: changed, status: "none", guildId: "", previousGuildId };
      }
      const nextId = String(next.guildId || "");
      if (next.status !== "member" || !nextId) {
        return { changed: false, switched: false, status: previousStatus, guildId: previousGuildId, previousGuildId };
      }
      const switched = previousStatus === "none" || (Boolean(previousGuildId) && previousGuildId !== nextId);
      if (switched) resetGuildState();
      const nextName =
        typeof next.guildName === "string" && next.guildName ? next.guildName : switched ? "" : previousGuildName;
      const changed =
        switched || previousStatus !== "member" || previousGuildId !== nextId || nextName !== previousGuildName;
      state.guildStatus = "member";
      state.guildId = nextId;
      state.guildName = nextName;
      return { changed, switched, status: "member", guildId: nextId, previousGuildId };
    }

    function setItemDetails(candidate) {
      if (!objectCollection(candidate)) return false;
      if (state.itemDetails !== candidate) state.conversionCache.clear();
      state.itemDetails = candidate;
      return true;
    }

    function setGuildBuffDetails(candidate) {
      if (!objectCollection(candidate)) return false;
      state.guildBuffDetails = candidate;
      return true;
    }

    function setGuildBuffLevels(candidate) {
      if (!objectCollection(candidate)) return false;
      state.guildBuffLevels = candidate;
      return true;
    }

    function setMergedStateField(field, candidate) {
      if (!objectCollection(candidate)) return false;
      state[field] = mergeGuildShrineLevels(state[field], candidate);
      return true;
    }

    function setGuildShrineLevels(candidate) {
      return setMergedStateField("guildShrineLevels", candidate);
    }

    function setGuildShrineDetails(candidate) {
      return setMergedStateField("guildShrineDetails", candidate);
    }

    function setGuildBuildingLevels(candidate) {
      return setMergedStateField("guildBuildingLevels", candidate);
    }

    function setGuildBuildingDetails(candidate) {
      return setMergedStateField("guildBuildingDetails", candidate);
    }

    function setGuildPointSummaryFrom(source) {
      if (!source || typeof source !== "object" || state.guildStatus === "none") return false;
      const lifetimePoints = Number(source.lifetimeGuildPoints ?? source.lifetimePoints);
      const availablePoints = Number(source.guildPoints ?? source.availablePoints);
      if (
        !Number.isSafeInteger(lifetimePoints) ||
        lifetimePoints < 0 ||
        !Number.isSafeInteger(availablePoints) ||
        availablePoints < 0
      )
        return false;
      const previous = state.guildPointSummary;
      const guildId = String(source.guildID || source.guildId || source.id || (previous && previous.guildId) || "");
      const guildChanged = previous?.guildId && guildId && previous.guildId !== guildId;
      const sourceWeekStartAt = guildWeekStartTimestamp(source.currentWeekStartAt);
      if (!guildChanged && sourceWeekStartAt && state.guildWeekStartAt && sourceWeekStartAt < state.guildWeekStartAt)
        return false;
      if (guildChanged) {
        resetGuildState();
        if ("guildStatus" in state || "guildId" in state) {
          state.guildStatus = "member";
          state.guildId = guildId;
          state.guildName =
            typeof source.name === "string"
              ? source.name
              : typeof source.guildName === "string"
                ? source.guildName
                : "";
        }
      }
      const weekChanged = setGuildWeekStartAtFrom(source);
      state.guildPointSummaryObservedAt = Date.now();
      state.guildPointSummaryCached = false;
      if (
        previous &&
        previous.guildId === guildId &&
        previous.lifetimePoints === lifetimePoints &&
        previous.availablePoints === availablePoints &&
        previous.currentWeekPoints === currentWeekGuildPoints
      )
        return weekChanged;
      state.guildPointSummary = {
        guildId,
        lifetimePoints,
        availablePoints,
        ...(Number.isSafeInteger(currentWeekGuildPoints) ? { currentWeekPoints: currentWeekGuildPoints } : {})
      };
      return true;
    }

    function setGuildWeekStartAtFrom(source) {
      if (!source || typeof source !== "object" || state.guildStatus === "none") return false;
      const weekStartAt = guildWeekStartTimestamp(source.currentWeekStartAt);
      if (weekStartAt && state.guildWeekStartAt && weekStartAt < state.guildWeekStartAt) return false;
      // Only explicitly weekly fields identify trial progress. guildPoints is
      // the spendable balance, even when the same object contains a week date.
      const rawPoints = source.currentWeekGuildPoints ?? source.currentWeekPoints ?? source.weeklyGuildPoints;
      const sourceCurrentWeekPoints =
        typeof rawPoints === "number" || (typeof rawPoints === "string" && rawPoints.trim()) ? Number(rawPoints) : NaN;
      let changed = false;
      if (weekStartAt && weekStartAt !== state.guildWeekStartAt) {
        state.guildWeekStartAt = weekStartAt;
        currentWeekGuildPoints = undefined;
        if (state.guildPointSummary) {
          state.guildPointSummary = { ...state.guildPointSummary };
          delete state.guildPointSummary.currentWeekPoints;
        }
        changed = true;
      }
      if (Number.isSafeInteger(sourceCurrentWeekPoints) && sourceCurrentWeekPoints >= 0) {
        currentWeekGuildPoints = sourceCurrentWeekPoints;
        if (state.guildPointSummary && state.guildPointSummary.currentWeekPoints !== currentWeekGuildPoints) {
          state.guildPointSummary = { ...state.guildPointSummary, currentWeekPoints: currentWeekGuildPoints };
          changed = true;
        }
      }
      return changed;
    }

    function setCharacterItems(candidate) {
      if (!Array.isArray(candidate)) return false;
      state.characterItems = candidate;
      return true;
    }

    function setCharacterItemMarks(candidate) {
      if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return false;
      state.characterItemMarks = candidate;
      return true;
    }

    function setGuildBuffLevelsFrom(source) {
      if (!source || typeof source !== "object") return false;
      return setGuildBuffLevels(
        source.characterGuildBuffMap ||
          source.characterGuildBuffDict ||
          source.characterGuildBuffs ||
          source.characterGuildBuffLevelMap ||
          source.characterGuildBuffLevelDict ||
          source.guildBuffLevelMap ||
          source.guildBuffLevelDict ||
          source.guildBuffLevels ||
          source.guildBuffMap ||
          source.guildBuffDict
      );
    }

    function applyCandidates(source, fields, setter) {
      if (!source || typeof source !== "object") return false;
      let updated = false;
      for (const field of fields) updated = setter(source[field]) || updated;
      return updated;
    }

    function setGuildShrineLevelsFrom(source) {
      return applyCandidates(source, GUILD_SHRINE_LEVEL_FIELDS, setGuildShrineLevels);
    }

    function setGuildShrineDetailsFrom(source) {
      return applyCandidates(source, GUILD_SHRINE_DETAIL_FIELDS, setGuildShrineDetails);
    }

    function setGuildBuildingLevelsFrom(source) {
      return applyCandidates(source, GUILD_BUILDING_LEVEL_FIELDS, setGuildBuildingLevels);
    }

    function seedCompleteGuildBuildingLevelsFrom(source) {
      if (!source || typeof source !== "object") return false;
      let snapshot = null;
      let found = false;
      for (const field of GUILD_BUILDING_LEVEL_FIELDS) {
        if (!Object.prototype.hasOwnProperty.call(source, field) || !objectCollection(source[field])) continue;
        snapshot = mergeGuildShrineLevels(snapshot, source[field]);
        found = true;
      }
      if (!found) return false;
      // Initialization data is the complete baseline; current-session frames
      // already merged into state take precedence when the snapshot is older.
      state.guildBuildingLevels = mergeGuildShrineLevels(snapshot, state.guildBuildingLevels);
      state.guildBuildingLevelsComplete = true;
      return true;
    }

    function setGuildBuildingDetailsFrom(source) {
      return applyCandidates(source, GUILD_BUILDING_DETAIL_FIELDS, setGuildBuildingDetails);
    }

    function replaceGuildShrineLevels(candidate) {
      if (!objectCollection(candidate)) return false;
      state.guildShrineLevels = mergeGuildShrineLevels(null, candidate);
      return true;
    }

    function replaceGuildBuildingLevels(candidate, complete = false) {
      if (!objectCollection(candidate)) return false;
      state.guildBuildingLevels = mergeGuildShrineLevels(null, candidate);
      if (complete) state.guildBuildingLevelsComplete = true;
      return true;
    }

    return {
      resetGuildState,
      applyGuildPointSnapshot,
      setGuildContext,
      setItemDetails,
      setGuildBuffDetails,
      setGuildBuffLevels,
      setGuildShrineLevels,
      replaceGuildShrineLevels,
      setGuildShrineDetails,
      setGuildBuildingLevels,
      replaceGuildBuildingLevels,
      setGuildBuildingDetails,
      setGuildPointSummaryFrom,
      setGuildWeekStartAtFrom,
      setCharacterItems,
      setCharacterItemMarks,
      setGuildBuffLevelsFrom,
      setGuildShrineLevelsFrom,
      setGuildShrineDetailsFrom,
      setGuildBuildingLevelsFrom,
      seedCompleteGuildBuildingLevelsFrom,
      setGuildBuildingDetailsFrom
    };
  }

  return { guildShrineLevelRecordKey, mergeGuildShrineLevels, guildWeekStartTimestamp, createGameStateAdapter };
});
