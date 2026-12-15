(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditMarketData = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const LIVE_MARKET_CACHE_SCHEMA_VERSION = 3;
  const SUPPORTED_LIVE_MARKET_CACHE_SCHEMA_VERSIONS = new Set([1, 2, 3]);
  const MAX_CACHED_ITEMS = 2000;
  const MAX_LEVELS_PER_ITEM = 101;

  function normalizeMarketTimestamp(value) {
    if (typeof value !== "number" && typeof value !== "string") return 0;
    const normalized = typeof value === "string" ? value.trim() : value;
    if (normalized === "") return 0;
    const numeric = Number(normalized);
    if (Number.isFinite(numeric)) {
      const timestamp = numeric > 0 && numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
      return timestamp > 0 && Number.isFinite(new Date(timestamp).getTime()) ? timestamp : 0;
    }
    const parsed = Date.parse(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function normalizeEnhancementLevel(value) {
    const level = Number(value);
    return Number.isSafeInteger(level) && level >= 0 ? level : null;
  }

  function normalizeCachedPrice(value) {
    const price = Number(value);
    return Number.isFinite(price) && (price > 0 || price === -1) ? price : null;
  }

  function normalizeTradablePrice(value) {
    const price = Number(value);
    return Number.isFinite(price) && price > 0 ? price : null;
  }

  function levelValue(values, level) {
    if (!values || typeof values !== "object") return undefined;
    return values[level] ?? values[String(level)];
  }

  function hasLevelValue(values, level) {
    return Boolean(
      values &&
      typeof values === "object" &&
      (Object.prototype.hasOwnProperty.call(values, level) ||
        Object.prototype.hasOwnProperty.call(values, String(level)))
    );
  }

  function metadataFieldValue(levelMap, level, field, fallback) {
    const levelValue = levelMap && levelMap[level];
    if (
      levelValue &&
      typeof levelValue === "object" &&
      !Array.isArray(levelValue) &&
      Object.prototype.hasOwnProperty.call(levelValue, field)
    ) {
      return levelValue[field];
    }
    return levelValue !== undefined && (typeof levelValue !== "object" || levelValue === null) ? levelValue : fallback;
  }

  function sanitizeMarketData(rawMarketData) {
    const marketData = Object.create(null);
    if (!rawMarketData || typeof rawMarketData !== "object" || Array.isArray(rawMarketData)) {
      return marketData;
    }
    for (const [itemHrid, levelMap] of Object.entries(rawMarketData)) {
      if (!itemHrid.startsWith("/items/") || !levelMap || typeof levelMap !== "object" || Array.isArray(levelMap))
        continue;
      const levels = Object.create(null);
      for (const [rawLevel, rawQuote] of Object.entries(levelMap)) {
        const level = normalizeEnhancementLevel(rawLevel);
        if (level === null || !rawQuote || typeof rawQuote !== "object" || Array.isArray(rawQuote)) continue;
        const quote = Object.create(null);
        for (const field of ["a", "b"]) {
          if (!Object.prototype.hasOwnProperty.call(rawQuote, field)) {
            quote[field] = -1;
            continue;
          }
          const price = Number(rawQuote[field]);
          if (Number.isFinite(price)) quote[field] = price;
        }
        if (Object.keys(quote).length) levels[String(level)] = quote;
      }
      if (Object.keys(levels).length) marketData[itemHrid] = levels;
    }
    return marketData;
  }

  function createMarketStructure(marketData) {
    return Object.entries(marketData || {})
      .map(([itemHrid, levelMap]) => [
        itemHrid,
        Object.entries(levelMap || {})
          .filter(([, quote]) => quote && typeof quote === "object" && !Array.isArray(quote))
          .map(([level, quote]) => [
            level,
            ["a", "b"].filter(
              (field) => Object.prototype.hasOwnProperty.call(quote, field) && Number.isFinite(Number(quote[field]))
            )
          ])
          .sort((left, right) => left[0].localeCompare(right[0]))
      ])
      .sort((left, right) => left[0].localeCompare(right[0]));
  }

  function countMissingMarketEntries(confirmedMarketData, incomingMarketData) {
    if (!confirmedMarketData || typeof confirmedMarketData !== "object") return 0;
    const incoming = incomingMarketData && typeof incomingMarketData === "object" ? incomingMarketData : null;
    let missingCount = 0;
    for (const itemHrid in confirmedMarketData) {
      if (!Object.prototype.hasOwnProperty.call(confirmedMarketData, itemHrid)) continue;
      const confirmedLevels = confirmedMarketData[itemHrid];
      const hasIncomingItem = incoming !== null && Object.prototype.hasOwnProperty.call(incoming, itemHrid);
      const incomingLevels = hasIncomingItem ? incoming[itemHrid] : null;
      if (!hasIncomingItem) {
        missingCount += 1;
        if (confirmedLevels && typeof confirmedLevels === "object") {
          for (const level in confirmedLevels) {
            if (!Object.prototype.hasOwnProperty.call(confirmedLevels, level)) continue;
            const quote = confirmedLevels[level];
            if (!quote || typeof quote !== "object" || Array.isArray(quote)) continue;
            missingCount += 1;
            if (Object.prototype.hasOwnProperty.call(quote, "a") && Number.isFinite(Number(quote.a))) missingCount += 1;
            if (Object.prototype.hasOwnProperty.call(quote, "b") && Number.isFinite(Number(quote.b))) missingCount += 1;
          }
        }
        continue;
      }
      if (!confirmedLevels || typeof confirmedLevels !== "object") continue;
      const validIncomingLevels = incomingLevels && typeof incomingLevels === "object" ? incomingLevels : null;
      for (const level in confirmedLevels) {
        if (!Object.prototype.hasOwnProperty.call(confirmedLevels, level)) continue;
        const quote = confirmedLevels[level];
        if (!quote || typeof quote !== "object" || Array.isArray(quote)) continue;
        const incomingQuote =
          validIncomingLevels && Object.prototype.hasOwnProperty.call(validIncomingLevels, level)
            ? validIncomingLevels[level]
            : null;
        const hasIncomingQuote = Boolean(
          incomingQuote && typeof incomingQuote === "object" && !Array.isArray(incomingQuote)
        );
        const hasA = Object.prototype.hasOwnProperty.call(quote, "a") && Number.isFinite(Number(quote.a));
        const hasB = Object.prototype.hasOwnProperty.call(quote, "b") && Number.isFinite(Number(quote.b));
        if (!hasIncomingQuote) {
          missingCount += 1 + (hasA ? 1 : 0) + (hasB ? 1 : 0);
          continue;
        }
        if (
          hasA &&
          !(Object.prototype.hasOwnProperty.call(incomingQuote, "a") && Number.isFinite(Number(incomingQuote.a)))
        )
          missingCount += 1;
        if (
          hasB &&
          !(Object.prototype.hasOwnProperty.call(incomingQuote, "b") && Number.isFinite(Number(incomingQuote.b)))
        )
          missingCount += 1;
      }
    }
    return missingCount;
  }

  function edgePrice(entries, useLowest) {
    if (!Array.isArray(entries)) return null;
    let result = null;
    for (const entry of entries) {
      const price = Number(entry && typeof entry === "object" ? entry.price : entry);
      if (!Number.isFinite(price) || price <= 0) continue;
      if (result === null || (useLowest ? price < result : price > result)) result = price;
    }
    // An explicitly empty side of a complete order book means there is no
    // current public quote. Preserve that fact instead of falling back to a
    // potentially stale static snapshot.
    return result === null ? -1 : result;
  }

  function normalizeMarketOrderBooksUpdate(payload) {
    const source =
      payload && (payload.marketItemOrderBooks || (payload.data && payload.data.marketItemOrderBooks) || payload);
    const itemHrid = String((source && source.itemHrid) || "").trim();
    if (!itemHrid.startsWith("/items/")) return null;

    const hasDirectBook =
      source &&
      (Object.prototype.hasOwnProperty.call(source, "asks") || Object.prototype.hasOwnProperty.call(source, "bids"));
    let rawBooks = source && source.orderBooks;
    if (!rawBooks && hasDirectBook) {
      const level = Object.prototype.hasOwnProperty.call(source, "enhancementLevel")
        ? normalizeEnhancementLevel(source.enhancementLevel)
        : 0;
      if (level === null) return null;
      rawBooks = { [level]: source };
    }
    if (!rawBooks || typeof rawBooks !== "object" || Array.isArray(rawBooks)) return null;

    const levels = Object.create(null);
    for (const [rawLevel, rawBook] of Object.entries(rawBooks)) {
      const level = normalizeEnhancementLevel(rawLevel);
      if (level === null || !rawBook || typeof rawBook !== "object" || Array.isArray(rawBook)) continue;
      const quote = Object.create(null);
      if (Object.prototype.hasOwnProperty.call(rawBook, "asks")) quote.a = edgePrice(rawBook.asks, true);
      if (Object.prototype.hasOwnProperty.call(rawBook, "bids")) quote.b = edgePrice(rawBook.bids, false);
      const hasMin =
        Object.prototype.hasOwnProperty.call(rawBook, "priceBandMin") || hasLevelValue(source.priceBandMins, level);
      const hasMax =
        Object.prototype.hasOwnProperty.call(rawBook, "priceBandMax") || hasLevelValue(source.priceBandMaxs, level);
      const rawMin = rawBook.priceBandMin ?? levelValue(source.priceBandMins, level);
      const min = rawMin === 0 ? 0 : normalizeTradablePrice(rawMin);
      const max = normalizeTradablePrice(rawBook.priceBandMax ?? levelValue(source.priceBandMaxs, level));
      if (hasMin) quote.min = min ?? -1;
      if (hasMax) quote.max = max ?? -1;
      if (Object.keys(quote).length) levels[String(level)] = quote;
    }
    return Object.keys(levels).length ? { itemHrid, levels } : null;
  }

  function levelMetaNormalized(map, level, quote) {
    const value = map && map[level];
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    if (Object.prototype.hasOwnProperty.call(quote, "a") && !Object.prototype.hasOwnProperty.call(value, "a"))
      return false;
    if (Object.prototype.hasOwnProperty.call(quote, "b") && !Object.prototype.hasOwnProperty.call(value, "b"))
      return false;
    return true;
  }

  function applyLiveMarketUpdate(liveData, update, options) {
    if (!liveData || typeof liveData !== "object" || !update) return false;
    const revision = Number(options && options.revision);
    const receivedAt = Number(options && options.receivedAt);
    if (!Number.isSafeInteger(revision) || revision <= 0 || !Number.isFinite(receivedAt) || receivedAt <= 0)
      return false;

    const existing = liveData[update.itemHrid] || {};
    const levels = { ...(existing.levels || {}) };
    const revisionByLevel = { ...(existing.revisionByLevel || {}) };
    const receivedAtByLevel = { ...(existing.receivedAtByLevel || {}) };
    const snapshotTimestampByLevel = { ...(existing.snapshotTimestampByLevel || {}) };
    const snapshotConflictDeferredByLevel = { ...(existing.snapshotConflictDeferredByLevel || {}) };
    const snapshotTimestamp = normalizeMarketTimestamp(options && options.snapshotTimestamp);
    for (const level in levels) {
      if (!Object.prototype.hasOwnProperty.call(levels, level)) continue;
      const quote = levels[level] || {};
      if (
        levelMetaNormalized(revisionByLevel, level, quote) &&
        levelMetaNormalized(receivedAtByLevel, level, quote) &&
        levelMetaNormalized(snapshotTimestampByLevel, level, quote) &&
        levelMetaNormalized(snapshotConflictDeferredByLevel, level, quote)
      ) {
        continue;
      }
      const fieldRevisions = Object.create(null);
      const fieldTimes = Object.create(null);
      const fieldSnapshotTimestamps = Object.create(null);
      const fieldConflictDeferrals = Object.create(null);
      for (const field of ["a", "b"]) {
        if (!Object.prototype.hasOwnProperty.call(quote, field)) continue;
        fieldRevisions[field] = Number(metadataFieldValue(revisionByLevel, level, field, existing.revision));
        fieldTimes[field] = Number(metadataFieldValue(receivedAtByLevel, level, field, existing.receivedAt));
        fieldSnapshotTimestamps[field] = normalizeMarketTimestamp(
          metadataFieldValue(snapshotTimestampByLevel, level, field, existing.snapshotTimestamp)
        );
        fieldConflictDeferrals[field] =
          metadataFieldValue(snapshotConflictDeferredByLevel, level, field, false) === true;
      }
      revisionByLevel[level] = fieldRevisions;
      receivedAtByLevel[level] = fieldTimes;
      snapshotTimestampByLevel[level] = fieldSnapshotTimestamps;
      snapshotConflictDeferredByLevel[level] = fieldConflictDeferrals;
    }
    for (const [level, quote] of Object.entries(update.levels || {})) {
      const mergedQuote = { ...(levels[level] || {}) };
      const fieldRevisions = { ...(revisionByLevel[level] || {}) };
      const fieldTimes = { ...(receivedAtByLevel[level] || {}) };
      const fieldSnapshotTimestamps = { ...(snapshotTimestampByLevel[level] || {}) };
      const fieldConflictDeferrals = { ...(snapshotConflictDeferredByLevel[level] || {}) };
      for (const field of ["a", "b"]) {
        if (!Object.prototype.hasOwnProperty.call(quote, field)) continue;
        mergedQuote[field] = quote[field];
        fieldRevisions[field] = revision;
        fieldTimes[field] = receivedAt;
        fieldSnapshotTimestamps[field] = snapshotTimestamp;
        fieldConflictDeferrals[field] = false;
      }
      for (const field of ["min", "max"]) {
        if (!Object.prototype.hasOwnProperty.call(quote, field)) continue;
        const price = field === "min" && quote.min === 0 ? 0 : normalizeTradablePrice(quote[field]);
        if (price === null) delete mergedQuote[field];
        else mergedQuote[field] = price;
      }
      levels[level] = mergedQuote;
      revisionByLevel[level] = fieldRevisions;
      receivedAtByLevel[level] = fieldTimes;
      snapshotTimestampByLevel[level] = fieldSnapshotTimestamps;
      snapshotConflictDeferredByLevel[level] = fieldConflictDeferrals;
    }
    if (!Object.keys(levels).length) return false;
    liveData[update.itemHrid] = {
      levels,
      revisionByLevel,
      receivedAtByLevel,
      snapshotTimestampByLevel,
      snapshotConflictDeferredByLevel,
      revision,
      receivedAt
    };
    return true;
  }

  function reconcileLiveMarketData(liveData, options) {
    if (!liveData || typeof liveData !== "object") return { changed: false, expired: false };
    const previousTimestamp = normalizeMarketTimestamp(options && options.previousSnapshotTimestamp);
    const nextTimestamp = normalizeMarketTimestamp(options && options.nextSnapshotTimestamp);
    const snapshotData = options && options.snapshotData;
    const coveredRevision = Number(options && options.coveredRevision);
    if (nextTimestamp <= 0 || !Number.isSafeInteger(coveredRevision) || coveredRevision < 0) {
      return { changed: false, expired: false };
    }

    let changed = false;
    let expired = false;
    for (const itemHrid of Object.keys(liveData)) {
      const entry = liveData[itemHrid];
      const existingLevels = (entry && entry.levels) || {};
      const existingRevisions = (entry && entry.revisionByLevel) || {};
      const existingTimes = (entry && entry.receivedAtByLevel) || {};
      const existingSnapshotTimestamps = (entry && entry.snapshotTimestampByLevel) || {};
      const existingConflictDeferrals = (entry && entry.snapshotConflictDeferredByLevel) || {};
      const snapshotLevels = snapshotData && snapshotData[itemHrid];
      let levels = null;
      let revisionByLevel = null;
      let receivedAtByLevel = null;
      let snapshotTimestampByLevel = null;
      let snapshotConflictDeferredByLevel = null;
      let remainingLevelCount = 0;
      let maxRevision = -Infinity;
      let maxReceivedAt = -Infinity;
      const ensureCloned = () => {
        if (levels) return;
        levels = { ...existingLevels };
        revisionByLevel = { ...existingRevisions };
        receivedAtByLevel = { ...existingTimes };
        snapshotTimestampByLevel = { ...existingSnapshotTimestamps };
        snapshotConflictDeferredByLevel = { ...existingConflictDeferrals };
      };
      for (const level of Object.keys(existingLevels)) {
        const quote = existingLevels[level];
        const fieldRevisions = Object.create(null);
        const fieldTimes = Object.create(null);
        const fieldSnapshotTimestamps = Object.create(null);
        const fieldConflictDeferrals = Object.create(null);
        const snapshotQuote = snapshotLevels && snapshotLevels[level];
        let levelChanged =
          !levelMetaNormalized(existingRevisions, level, quote || {}) ||
          !levelMetaNormalized(existingTimes, level, quote || {}) ||
          !levelMetaNormalized(existingSnapshotTimestamps, level, quote || {}) ||
          !levelMetaNormalized(existingConflictDeferrals, level, quote || {});
        for (const field of ["a", "b"]) {
          if (!Object.prototype.hasOwnProperty.call(quote || {}, field)) continue;
          const revision = Number(metadataFieldValue(existingRevisions, level, field, entry.revision));
          const receivedAt = Number(metadataFieldValue(existingTimes, level, field, entry.receivedAt));
          const baselineTimestamp = normalizeMarketTimestamp(
            metadataFieldValue(existingSnapshotTimestamps, level, field, entry.snapshotTimestamp ?? previousTimestamp)
          );
          const conflictWasDeferred = metadataFieldValue(existingConflictDeferrals, level, field, false) === true;
          const snapshotHasField = Object.prototype.hasOwnProperty.call(snapshotQuote || {}, field);
          const snapshotMatchesLive = snapshotHasField && Number(snapshotQuote[field]) === Number(quote[field]);
          const arrivedDuringRequest = Number.isSafeInteger(revision) && revision > coveredRevision;
          const snapshotIsNewer = nextTimestamp > baselineTimestamp;
          const shouldDeferConflict =
            !snapshotMatchesLive && (arrivedDuringRequest || (snapshotIsNewer && !conflictWasDeferred));
          const isCoveredBySnapshot =
            snapshotMatchesLive || (!arrivedDuringRequest && snapshotIsNewer && conflictWasDeferred);
          if (isCoveredBySnapshot) {
            delete quote[field];
            changed = true;
            expired = true;
            levelChanged = true;
            continue;
          }
          fieldRevisions[field] = revision;
          fieldTimes[field] = receivedAt;
          fieldSnapshotTimestamps[field] =
            baselineTimestamp <= 0
              ? nextTimestamp
              : shouldDeferConflict
                ? Math.max(baselineTimestamp, nextTimestamp)
                : baselineTimestamp;
          fieldConflictDeferrals[field] = shouldDeferConflict || conflictWasDeferred;
          if (Number.isSafeInteger(revision) && revision > maxRevision) maxRevision = revision;
          if (Number.isFinite(receivedAt) && receivedAt > maxReceivedAt) maxReceivedAt = receivedAt;
          if (
            fieldSnapshotTimestamps[field] !== baselineTimestamp ||
            fieldConflictDeferrals[field] !== conflictWasDeferred
          ) {
            changed = true;
            levelChanged = true;
          }
        }
        if (!quote || !Object.keys(quote).length) {
          ensureCloned();
          delete levels[level];
          delete revisionByLevel[level];
          delete receivedAtByLevel[level];
          delete snapshotTimestampByLevel[level];
          delete snapshotConflictDeferredByLevel[level];
        } else {
          remainingLevelCount += 1;
          if (levelChanged) {
            ensureCloned();
            revisionByLevel[level] = fieldRevisions;
            receivedAtByLevel[level] = fieldTimes;
            snapshotTimestampByLevel[level] = fieldSnapshotTimestamps;
            snapshotConflictDeferredByLevel[level] = fieldConflictDeferrals;
          }
        }
      }
      if (!remainingLevelCount) {
        delete liveData[itemHrid];
      } else if (levels) {
        liveData[itemHrid] = {
          levels,
          revisionByLevel,
          receivedAtByLevel,
          snapshotTimestampByLevel,
          snapshotConflictDeferredByLevel,
          revision: maxRevision > -Infinity ? maxRevision : entry.revision,
          receivedAt: maxReceivedAt > -Infinity ? maxReceivedAt : entry.receivedAt
        };
      }
    }
    return { changed, expired };
  }

  function expireLiveMarketData(liveData, options) {
    return reconcileLiveMarketData(liveData, options).expired;
  }

  function restoreLiveMarketData(value) {
    let stored = value;
    try {
      if (typeof stored === "string") stored = JSON.parse(stored);
    } catch (_) {
      return { liveData: Object.create(null), revision: 0, valid: false };
    }
    if (
      !stored ||
      typeof stored !== "object" ||
      Array.isArray(stored) ||
      !SUPPORTED_LIVE_MARKET_CACHE_SCHEMA_VERSIONS.has(stored.schemaVersion) ||
      !stored.items ||
      typeof stored.items !== "object" ||
      Array.isArray(stored.items)
    ) {
      return { liveData: Object.create(null), revision: 0, valid: false };
    }

    const liveData = Object.create(null);
    let revision = 0;
    let itemCount = 0;
    for (const [itemHrid, entry] of Object.entries(stored.items)) {
      if (itemCount >= MAX_CACHED_ITEMS) break;
      if (!itemHrid.startsWith("/items/") || !entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const levels = Object.create(null);
      const revisionByLevel = Object.create(null);
      const receivedAtByLevel = Object.create(null);
      const snapshotTimestampByLevel = Object.create(null);
      const snapshotConflictDeferredByLevel = Object.create(null);
      let levelCount = 0;
      for (const [rawLevel, rawQuote] of Object.entries(entry.levels || {})) {
        if (levelCount >= MAX_LEVELS_PER_ITEM) break;
        const level = normalizeEnhancementLevel(rawLevel);
        if (level === null || !rawQuote || typeof rawQuote !== "object" || Array.isArray(rawQuote)) continue;
        const quote = Object.create(null);
        const fieldRevisions = Object.create(null);
        const fieldTimes = Object.create(null);
        const fieldSnapshotTimestamps = Object.create(null);
        const fieldConflictDeferrals = Object.create(null);
        for (const field of ["a", "b"]) {
          if (!Object.prototype.hasOwnProperty.call(rawQuote, field)) continue;
          const price = normalizeCachedPrice(rawQuote[field]);
          if (price === null) continue;
          const levelKey = String(level);
          const levelRevision = Number(metadataFieldValue(entry.revisionByLevel, levelKey, field, entry.revision));
          const receivedAt = Number(metadataFieldValue(entry.receivedAtByLevel, levelKey, field, entry.receivedAt));
          if (
            !Number.isSafeInteger(levelRevision) ||
            levelRevision <= 0 ||
            !Number.isFinite(receivedAt) ||
            receivedAt <= 0
          )
            continue;
          quote[field] = price;
          fieldRevisions[field] = levelRevision;
          fieldTimes[field] = receivedAt;
          fieldSnapshotTimestamps[field] = normalizeMarketTimestamp(
            metadataFieldValue(entry.snapshotTimestampByLevel, levelKey, field, entry.snapshotTimestamp)
          );
          fieldConflictDeferrals[field] =
            metadataFieldValue(entry.snapshotConflictDeferredByLevel, levelKey, field, false) === true;
          revision = Math.max(revision, levelRevision);
        }
        for (const field of ["min", "max"]) {
          if (!Object.prototype.hasOwnProperty.call(rawQuote, field)) continue;
          const price = field === "min" && rawQuote.min === 0 ? 0 : normalizeTradablePrice(rawQuote[field]);
          if (price !== null) quote[field] = price;
        }
        if (!Object.keys(quote).length) continue;
        const levelKey = String(level);
        levels[levelKey] = quote;
        revisionByLevel[levelKey] = fieldRevisions;
        receivedAtByLevel[levelKey] = fieldTimes;
        snapshotTimestampByLevel[levelKey] = fieldSnapshotTimestamps;
        snapshotConflictDeferredByLevel[levelKey] = fieldConflictDeferrals;
        levelCount += 1;
      }
      if (!Object.keys(levels).length) continue;
      const revisions = Object.values(revisionByLevel).flatMap((value) => Object.values(value));
      const receivedTimes = Object.values(receivedAtByLevel).flatMap((value) => Object.values(value));
      const entryRevision = Number(entry.revision);
      const entryReceivedAt = Number(entry.receivedAt);
      liveData[itemHrid] = {
        levels,
        revisionByLevel,
        receivedAtByLevel,
        snapshotTimestampByLevel,
        snapshotConflictDeferredByLevel,
        revision: revisions.length
          ? Math.max(...revisions)
          : Number.isSafeInteger(entryRevision) && entryRevision > 0
            ? entryRevision
            : 0,
        receivedAt: receivedTimes.length
          ? Math.max(...receivedTimes)
          : Number.isFinite(entryReceivedAt) && entryReceivedAt > 0
            ? entryReceivedAt
            : 0
      };
      itemCount += 1;
    }
    const storedRevision = Number(stored.revision);
    if (Number.isSafeInteger(storedRevision) && storedRevision > 0) revision = Math.max(revision, storedRevision);
    return { liveData, revision, valid: true };
  }

  function serializeLiveMarketData(liveData, options) {
    const revision = Number(options && options.revision);
    const restored = restoreLiveMarketData({
      schemaVersion: LIVE_MARKET_CACHE_SCHEMA_VERSION,
      revision: Number.isSafeInteger(revision) && revision > 0 ? revision : 0,
      items: liveData
    });
    return {
      schemaVersion: LIVE_MARKET_CACHE_SCHEMA_VERSION,
      revision: restored.revision,
      storedAt: Number(options && options.storedAt) || Date.now(),
      items: restored.liveData
    };
  }

  // The official price ladder has wider steps for enhanced equipment.
  const PRICE_TIERS = [
    [12, 4],
    [15, 5],
    [18, 6],
    [24, 8],
    [30, 10],
    [36, 12],
    [48, 16],
    [60, 20],
    [75, 25],
    [90, 30]
  ];
  function priceStep(price, level) {
    if (price < 100) return 1;
    if (price < 1000) {
      if (level > 0) return price < 200 ? 2 : price < 400 ? 5 : price < 800 ? 10 : 20;
      return price < 400 ? 1 : price < 800 ? 2 : 4;
    }
    const scale = 10 ** (String(price).length - 4);
    const prefix = Math.floor(price / (100 * scale));
    const unit = PRICE_TIERS.find(([limit]) => prefix < limit)?.[1] ?? 40;
    return unit * scale * (level > 0 ? 5 : 1);
  }

  function estimatedBidFloor(value, level) {
    if (!Number.isSafeInteger(value) || value <= 0 || value > 1e12) return null;
    const lower = Math.floor((value * 9) / 10);
    const step = priceStep(lower, level);
    const tick = Math.floor(lower / step) * step;
    return Math.max(1, tick - priceStep(tick - 1, level));
  }

  function resolveMarketPrice(snapshot, liveData, itemHrid, enhancementLevel, field, marketValue) {
    const level = normalizeEnhancementLevel(enhancementLevel);
    if (!itemHrid || level === null || (field !== "a" && field !== "b")) return null;
    const liveQuote =
      liveData && liveData[itemHrid] && liveData[itemHrid].levels && liveData[itemHrid].levels[String(level)];
    const minTradable =
      field === "b" && liveQuote?.min !== 0
        ? (normalizeTradablePrice(liveQuote && liveQuote.min) ?? estimatedBidFloor(marketValue, level))
        : null;
    if (liveQuote && Object.prototype.hasOwnProperty.call(liveQuote, field)) {
      const livePrice = Number(liveQuote[field]);
      if (!Number.isFinite(livePrice) || livePrice <= 0) return null;
      return minTradable !== null && livePrice < minTradable ? null : livePrice;
    }
    const snapshotQuote =
      snapshot && snapshot.marketData && snapshot.marketData[itemHrid] && snapshot.marketData[itemHrid][String(level)];
    const snapshotPrice = Number(snapshotQuote && snapshotQuote[field]);
    if (!Number.isFinite(snapshotPrice) || snapshotPrice <= 0) return null;
    return minTradable !== null && snapshotPrice < minTradable ? null : snapshotPrice;
  }

  function resolveTradableRange(liveData, itemHrid, enhancementLevel) {
    const level = normalizeEnhancementLevel(enhancementLevel);
    const quote =
      itemHrid &&
      level !== null &&
      liveData &&
      liveData[itemHrid] &&
      liveData[itemHrid].levels &&
      liveData[itemHrid].levels[String(level)];
    return {
      min: normalizeTradablePrice(quote && quote.min),
      max: normalizeTradablePrice(quote && quote.max)
    };
  }

  return {
    normalizeMarketTimestamp,
    sanitizeMarketData,
    createMarketStructure,
    countMissingMarketEntries,
    normalizeMarketOrderBooksUpdate,
    applyLiveMarketUpdate,
    reconcileLiveMarketData,
    expireLiveMarketData,
    restoreLiveMarketData,
    serializeLiveMarketData,
    resolveMarketPrice,
    resolveTradableRange
  };
});
