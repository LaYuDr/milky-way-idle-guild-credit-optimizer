(function (root, factory) {
  const lz =
    typeof module !== "undefined" && module.exports ? require("../vendor/lz-string.js") : root.MwiGuildStorageLZ;
  const api = factory(lz);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditGameData = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (lz) {
  "use strict";

  function marketplaceSnapshotUrls(location, snapshotOrigins, snapshotPath) {
    const path =
      typeof snapshotPath === "string" && snapshotPath.startsWith("/") ? snapshotPath : "/game_data/marketplace.json";
    const currentOrigin = String((location && location.origin) || "").replace(/\/$/, "");
    if (!currentOrigin) return [path];

    const origins = Array.from(
      new Set(
        (Array.isArray(snapshotOrigins) ? snapshotOrigins : [])
          .map((origin) => String(origin || "").replace(/\/$/, ""))
          .filter(Boolean)
      )
    );
    if (!origins.includes(currentOrigin)) return [`${currentOrigin}${path}`];
    return [currentOrigin, ...origins.filter((origin) => origin !== currentOrigin)].map((origin) => `${origin}${path}`);
  }

  function createGameData(dependencies) {
    const {
      state,
      pageWindow,
      document,
      marketDataApi,
      core,
      setItemDetails,
      setGuildBuffDetails,
      setCharacterItems,
      setCharacterItemMarks,
      setGuildBuffLevelsFrom,
      setGuildShrineLevelsFrom,
      replaceGuildShrineLevels,
      setGuildShrineDetailsFrom,
      setGuildBuildingLevelsFrom,
      replaceGuildBuildingLevels,
      seedCompleteGuildBuildingLevelsFrom,
      setGuildBuildingDetailsFrom,
      setGuildPointSummaryFrom,
      setGuildWeekStartAtFrom,
      setGuildContext,
      resetGuildState,
      onGuildContextChanged,
      persistLiveMarketData,
      scheduleMarketDataRefresh,
      scheduleInventoryDataRefresh,
      scheduleGuildDataRefresh,
      pluginStorage,
      config,
      resolveItemName,
      CREDIT_TYPES,
      fetchImpl,
      now
    } = dependencies;
    const persistMarketSnapshot =
      dependencies.persistMarketSnapshot || (pluginStorage && pluginStorage.persistMarketSnapshot);
    const persistMarketplaceRequestState =
      dependencies.persistMarketplaceRequestState || (pluginStorage && pluginStorage.persistMarketplaceRequestState);
    const runtimeConfig = config || dependencies;
    const {
      MARKETPLACE_SNAPSHOT_PATH,
      MARKETPLACE_SNAPSHOT_ORIGINS,
      MARKETPLACE_SNAPSHOT_MAX_AGE_MS,
      MARKETPLACE_SNAPSHOT_REFRESH_COOLDOWN_MS,
      MARKETPLACE_SNAPSHOT_FORBIDDEN_BACKOFF_MS
    } = runtimeConfig;
    let snapshotLoadPromise = null;
    let marketValues = null;
    let marketValuesVersion = 0;
    let marketValuesRaw;
    let nextValuesRequestAt = 0;
    let valuesRequest = null;
    const valuesRefreshInterval = 60 * 60 * 1000;
    let initDataRaw = null;
    let initData = null;
    let lastInitGuildScanRaw = null;
    let lastInitGuildScanKey = "";
    let lastInitGuildScanHadResult = false;
    let lastBridgeRef = null;
    let lastBridgeItemDetails = null;
    let lastBridgeGuildBuffDetails = null;
    let lastBridgeGuildBuffLevels = null;
    let lastBridgeGuildShrineDetails = null;
    let lastBridgeGuildBuildingDetails = null;
    let lastBridgeGuildShrineLevels = null;
    let lastBridgeGuildBuildingLevels = null;
    let lastBridgeGuildBuildingLevelsComplete = false;
    let lastBridgeGuildPointSummary = null;
    let lastBridgeGuildWeekStartAt = undefined;
    let lastBridgeGuildCurrentWeekPoints = undefined;

    function isScannableObject(value) {
      return Boolean(value && typeof value === "object" && !value.$$typeof && typeof value.nodeType !== "number");
    }

    function scanGuildPointFields(rootValue, maxDepth = 8, maxScanned = 400, sharedVisited = null) {
      if (!isScannableObject(rootValue)) return false;
      const visited = sharedVisited || new Set();
      if (visited.has(rootValue)) return false;
      const pending = [{ value: rootValue, depth: 0 }];
      let scanned = 0;
      let found = false;
      while (pending.length && scanned < maxScanned) {
        const { value, depth } = pending.pop();
        if (!isScannableObject(value) || visited.has(value)) continue;
        visited.add(value);
        scanned += 1;
        found = setGuildPointSummaryFrom(value) || found;
        found = setGuildWeekStartAtFrom(value) || found;
        if (depth >= maxDepth) continue;
        if (Array.isArray(value)) {
          for (let index = 0; index < value.length; index += 1) {
            const child = value[index];
            if (isScannableObject(child) && !visited.has(child)) pending.push({ value: child, depth: depth + 1 });
          }
        } else {
          for (const key in value) {
            if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
            const child = value[key];
            if (isScannableObject(child) && !visited.has(child)) pending.push({ value: child, depth: depth + 1 });
          }
        }
      }
      return found;
    }

    function decompressFromUtf16(compressed) {
      if (compressed == null) return "";
      if (compressed === "") return null;
      return lz && typeof lz.decompressFromUTF16 === "function" ? lz.decompressFromUTF16(compressed) : null;
    }

    function syncGuildContext(next) {
      if (typeof setGuildContext !== "function") return { changed: false, switched: false };
      const result = setGuildContext(next);
      if (result.changed && typeof onGuildContextChanged === "function") onGuildContextChanged(result);
      return result;
    }

    function guildIdFromObject(candidate) {
      if (!candidate || typeof candidate !== "object") return "";
      const raw = candidate.id ?? candidate.guildID ?? candidate.guildId;
      return raw != null && String(raw) ? String(raw) : "";
    }

    function hydrateLocalInitData() {
      if (
        state.itemDetails &&
        state.guildBuffDetails &&
        state.guildBuffLevels &&
        (state.guildStatus === "none" ||
          (state.guildShrineLevels && state.guildBuildingLevels && state.guildBuildingLevelsComplete === true)) &&
        state.characterItems
      )
        return true;
      let raw;
      try {
        raw = pageWindow.localStorage && pageWindow.localStorage.getItem("initClientData");
      } catch (_) {
        return false;
      }
      if (!raw) {
        initDataRaw = null;
        initData = null;
        return false;
      }
      try {
        if (raw !== initDataRaw) {
          initDataRaw = raw;
          initData = null;
          lastInitGuildScanRaw = null;
          // Some clients store plain JSON. Do not try to decompress that text.
          if (raw.trimStart().startsWith("{")) {
            try {
              initData = JSON.parse(raw);
            } catch (_) {
              const decompressed = decompressFromUtf16(raw);
              initData = decompressed ? JSON.parse(decompressed) : null;
            }
          } else {
            const decompressed = decompressFromUtf16(raw);
            initData = decompressed ? JSON.parse(decompressed) : null;
          }
        }
        const data = initData;
        if (!data || typeof data !== "object") return false;
        const initGuildId = guildIdFromObject(data.guild);
        const allowGuildInstanceData =
          state.guildStatus !== "none" &&
          !(state.guildStatus === "member" && state.guildId && initGuildId && initGuildId !== state.guildId);
        // initClientData is a durable fallback and can outlive a game data update.
        // Never let it overwrite values already captured from the current session.
        const hasItems = !state.itemDetails && setItemDetails(data.itemDetailMap || data.itemDetailDict);
        const hasGuildBuffs =
          !state.guildBuffDetails && setGuildBuffDetails(data.guildBuffDetailMap || data.guildBuffDetailDict);
        const hasGuildBuffLevels =
          !state.guildBuffLevels && (setGuildBuffLevelsFrom(data) || setGuildBuffLevelsFrom(data.character));
        const hasGuildShrineLevels =
          allowGuildInstanceData &&
          !state.guildShrineLevels &&
          (setGuildShrineLevelsFrom(data) || setGuildShrineLevelsFrom(data.guild));
        const hasGuildShrineDetails =
          !state.guildShrineDetails && (setGuildShrineDetailsFrom(data) || setGuildShrineDetailsFrom(data.guild));
        const hasRootGuildBuildingLevels = allowGuildInstanceData && seedCompleteGuildBuildingLevelsFrom(data);
        const hasNestedGuildBuildingLevels = allowGuildInstanceData && seedCompleteGuildBuildingLevelsFrom(data.guild);
        const hasGuildBuildingLevels = hasRootGuildBuildingLevels || hasNestedGuildBuildingLevels;
        const hasGuildBuildingDetails =
          !state.guildBuildingDetails && (setGuildBuildingDetailsFrom(data) || setGuildBuildingDetailsFrom(data.guild));
        let hasGuildPointData = false;
        if (allowGuildInstanceData) {
          const scanKey = `${state.guildStatus || ""}|${state.guildId || ""}`;
          const alreadyScanned =
            lastInitGuildScanRaw === raw &&
            lastInitGuildScanKey === scanKey &&
            (!lastInitGuildScanHadResult || Boolean(state.guildPointSummary));
          if (!alreadyScanned) {
            hasGuildPointData = scanGuildPointFields(data);
            lastInitGuildScanRaw = raw;
            lastInitGuildScanKey = scanKey;
            lastInitGuildScanHadResult = hasGuildPointData;
          }
        }
        const hasCharacterItems =
          !state.characterItems && setCharacterItems(data.characterItems || (data.character && data.character.items));
        return (
          hasItems ||
          hasGuildBuffs ||
          hasGuildBuffLevels ||
          hasGuildShrineLevels ||
          hasGuildShrineDetails ||
          hasGuildBuildingLevels ||
          hasGuildBuildingDetails ||
          hasGuildPointData ||
          hasCharacterItems
        );
      } catch (_) {
        return false;
      }
    }

    function extractItemDetailsFromReact(force = false) {
      if (
        !force &&
        state.itemDetails &&
        state.guildBuffDetails &&
        state.guildBuffLevels &&
        (state.guildStatus === "none" || (state.guildShrineLevels && state.guildBuildingLevels)) &&
        state.characterItems
      )
        return true;
      const roots = [document.getElementById("root"), document.body].filter(Boolean);
      const visited = new Set();
      const guildPointVisited = new Set();
      const stack = [];
      for (const root of roots) {
        for (const key of Object.keys(root)) {
          if (
            key.startsWith("__reactFiber$") ||
            key.startsWith("__reactContainer$") ||
            key.startsWith("__reactInternalInstance$")
          )
            stack.push(root[key]);
        }
      }
      let scanned = 0;
      let found = false;
      while (stack.length && scanned < 6000) {
        const fiber = stack.pop();
        if (!fiber || typeof fiber !== "object" || visited.has(fiber)) continue;
        visited.add(fiber);
        scanned += 1;
        const stateValue = fiber.stateNode && fiber.stateNode.state;
        if (Number.isSafeInteger(stateValue?.character?.id) && stateValue.character.id > 0) {
          if (state.planningCharacterId && state.planningCharacterId !== stateValue.character.id) {
            state.guildBuffLevels = null;
            if (typeof resetGuildState === "function") resetGuildState();
            else {
              state.guildShrineLevels = null;
              state.guildBuildingLevels = null;
              state.guildBuildingLevelsComplete = false;
              state.guildPointSummary = null;
              state.guildWeekStartAt = null;
            }
            if ("guildStatus" in state) state.guildStatus = "unknown";
            if ("guildId" in state) state.guildId = "";
            if ("guildName" in state) state.guildName = "";
            state.characterItems = null;
            state.characterItemMarks = null;
          }
          state.planningCharacterId = stateValue.character.id;
          if (Object.hasOwn(stateValue, "guild")) {
            if (stateValue.guild == null) {
              const ctx = syncGuildContext({ status: "none" });
              if (ctx.changed) found = true;
            } else {
              const reactGuildId = guildIdFromObject(stateValue.guild);
              if (reactGuildId) {
                const ctx = syncGuildContext({
                  status: "member",
                  guildId: reactGuildId,
                  guildName: typeof stateValue.guild.name === "string" ? stateValue.guild.name : ""
                });
                if (ctx.changed) found = true;
              }
            }
          }
        }
        const candidates =
          fiber.pendingProps === fiber.memoizedProps
            ? [fiber.memoizedProps, stateValue, fiber.memoizedState]
            : [fiber.memoizedProps, fiber.pendingProps, stateValue, fiber.memoizedState];
        for (const candidate of candidates) {
          if (!candidate || typeof candidate !== "object") continue;
          found = setItemDetails(candidate.itemDetailMap || candidate.itemDetailDict) || found;
          found = setGuildBuffDetails(candidate.guildBuffDetailMap || candidate.guildBuffDetailDict) || found;
          found = setGuildBuffLevelsFrom(candidate) || found;
          found = setGuildShrineDetailsFrom(candidate) || found;
          found = setGuildBuildingDetailsFrom(candidate) || found;
          if (typeof setCharacterItemMarks === "function" && candidate.characterItemMarkDict)
            found = setCharacterItemMarks(candidate.characterItemMarkDict) || found;
          if (state.guildStatus !== "none") {
            found = setGuildShrineLevelsFrom(candidate) || found;
            found = setGuildBuildingLevelsFrom(candidate) || found;
            found = scanGuildPointFields(candidate, 2, 40, guildPointVisited) || found;
          }
          const candidateItems = Array.isArray(candidate.characterItems)
            ? candidate.characterItems
            : candidate.characterItemMap &&
                typeof candidate.characterItemMap.values === "function" &&
                typeof candidate.characterItemMap.get === "function"
              ? Array.from(candidate.characterItemMap.values())
              : candidate.characterItemMap && typeof candidate.characterItemMap === "object"
                ? Object.values(candidate.characterItemMap)
                : null;
          found = setCharacterItems(candidateItems) || found;
          if (
            state.itemDetails &&
            state.guildBuffDetails &&
            state.guildBuffLevels &&
            (state.guildStatus === "none" ||
              (state.guildShrineLevels &&
                state.guildBuildingLevels &&
                state.guildPointSummary &&
                state.guildWeekStartAt)) &&
            state.characterItems &&
            (!force || state.planningCharacterId)
          )
            return true;
        }
        // React 18 containers point at a FiberRoot whose active tree is .current.
        if (fiber.current) stack.push(fiber.current);
        if (fiber.stateNode && fiber.stateNode.current) stack.push(fiber.stateNode.current);
        if (fiber.child) stack.push(fiber.child);
        if (fiber.sibling) stack.push(fiber.sibling);
      }
      return found;
    }

    function scanMessage(value, depth, visited = new Set(), budget = { count: 0 }) {
      if (!value || typeof value !== "object" || depth > 8 || visited.has(value) || budget.count >= 400) return;
      visited.add(value);
      budget.count += 1;
      setItemDetails(value.itemDetailMap || value.itemDetailDict);
      setGuildBuffDetails(value.guildBuffDetailMap || value.guildBuffDetailDict);
      setGuildBuffLevelsFrom(value);
      setGuildShrineLevelsFrom(value);
      setGuildShrineDetailsFrom(value);
      setGuildBuildingLevelsFrom(value);
      setGuildBuildingDetailsFrom(value);
      setGuildPointSummaryFrom(value);
      setGuildWeekStartAtFrom(value);
      setCharacterItems(value.characterItems);
      if (Array.isArray(value)) {
        for (const child of value) {
          if (budget.count >= 400) break;
          scanMessage(child, depth + 1, visited, budget);
        }
        return;
      }
      for (const [key, child] of Object.entries(value)) {
        if (budget.count >= 400) break;
        if (
          key === "itemDetailMap" ||
          key === "itemDetailDict" ||
          key === "guildBuffDetailMap" ||
          key === "guildBuffDetailDict" ||
          key === "characterItems" ||
          key === "endCharacterItems"
        )
          continue;
        scanMessage(child, depth + 1, visited, budget);
      }
    }

    function rememberLiveMarketUpdate(update, receivedAt) {
      if (!update) return false;
      const signature = JSON.stringify(update.levels);
      const observedAt = Number(receivedAt);
      if (
        (!Number.isFinite(observedAt) || observedAt <= 0) &&
        state.marketUpdateSignatures[update.itemHrid] === signature
      )
        return false;
      state.marketUpdateSignatures[update.itemHrid] = signature;
      state.marketLiveRevision = Math.min(Number.MAX_SAFE_INTEGER, state.marketLiveRevision + 1);
      const changed = marketDataApi.applyLiveMarketUpdate(state.marketLiveData, update, {
        revision: state.marketLiveRevision,
        receivedAt: observedAt || Date.now(),
        snapshotTimestamp: state.snapshotTimestamp
      });
      return changed;
    }

    function hydrateBridgeData() {
      const bridge = window.__mwiGuildCreditBridge;
      if (!bridge || typeof bridge !== "object") return false;
      let marketChanged = false;
      bridge.onMarketOrderBooksUpdated = hydrateBridgeData;
      bridge.onCharacterItemsUpdated = hydrateBridgeData;
      bridge.onCharacterItemMarksUpdated = hydrateBridgeData;
      bridge.onGuildBuffLevelsUpdated = hydrateBridgeData;
      bridge.onGuildPointSummaryUpdated = hydrateBridgeData;
      bridge.onGuildContextUpdated = hydrateBridgeData;
      if (typeof setCharacterItemMarks === "function" && bridge.characterItemMarks) {
        setCharacterItemMarks(bridge.characterItemMarks);
      }
      let guildContextChanged = false;
      if (bridge.guildStatus === "none") {
        guildContextChanged = syncGuildContext({ status: "none" }).changed;
      } else if (bridge.guildStatus === "member" && bridge.guildId) {
        guildContextChanged = syncGuildContext({
          status: "member",
          guildId: bridge.guildId,
          guildName: bridge.guildName || ""
        }).changed;
      } else if (bridge.trialHistoryContext && Object.hasOwn(bridge.trialHistoryContext, "guild")) {
        const trialGuild = bridge.trialHistoryContext.guild;
        if (trialGuild == null) {
          guildContextChanged = syncGuildContext({ status: "none" }).changed;
        } else if (guildIdFromObject(trialGuild)) {
          guildContextChanged = syncGuildContext({
            status: "member",
            guildId: guildIdFromObject(trialGuild),
            guildName: typeof trialGuild.name === "string" ? trialGuild.name : ""
          }).changed;
        }
      }
      if (bridge !== lastBridgeRef || guildContextChanged) {
        lastBridgeRef = bridge;
        lastBridgeItemDetails = null;
        lastBridgeGuildBuffDetails = null;
        lastBridgeGuildBuffLevels = null;
        lastBridgeGuildShrineDetails = null;
        lastBridgeGuildBuildingDetails = null;
        lastBridgeGuildShrineLevels = null;
        lastBridgeGuildBuildingLevels = null;
        lastBridgeGuildBuildingLevelsComplete = false;
        lastBridgeGuildPointSummary = null;
        lastBridgeGuildWeekStartAt = undefined;
        lastBridgeGuildCurrentWeekPoints = undefined;
      }
      if (bridge.itemDetails && (bridge.itemDetails !== lastBridgeItemDetails || !state.itemDetails)) {
        if (setItemDetails(bridge.itemDetails)) lastBridgeItemDetails = bridge.itemDetails;
      }
      if (
        bridge.guildBuffDetails &&
        (bridge.guildBuffDetails !== lastBridgeGuildBuffDetails || !state.guildBuffDetails)
      ) {
        if (setGuildBuffDetails(bridge.guildBuffDetails)) lastBridgeGuildBuffDetails = bridge.guildBuffDetails;
      }
      if (bridge.guildBuffLevels !== lastBridgeGuildBuffLevels || !state.guildBuffLevels) {
        if (setGuildBuffLevelsFrom(bridge)) lastBridgeGuildBuffLevels = bridge.guildBuffLevels;
      }
      if (
        bridge.guildShrineDetails &&
        (bridge.guildShrineDetails !== lastBridgeGuildShrineDetails || !state.guildShrineDetails)
      ) {
        if (setGuildShrineDetailsFrom(bridge)) lastBridgeGuildShrineDetails = bridge.guildShrineDetails;
      }
      if (
        bridge.guildBuildingDetails &&
        (bridge.guildBuildingDetails !== lastBridgeGuildBuildingDetails || !state.guildBuildingDetails)
      ) {
        if (setGuildBuildingDetailsFrom(bridge)) lastBridgeGuildBuildingDetails = bridge.guildBuildingDetails;
      }
      if (state.guildStatus !== "none") {
        if (
          bridge.guildShrineLevels !== lastBridgeGuildShrineLevels ||
          bridge.guildBuildingLevelsComplete !== lastBridgeGuildBuildingLevelsComplete ||
          !state.guildShrineLevels
        ) {
          if (
            bridge.guildBuildingLevelsComplete === true &&
            typeof replaceGuildShrineLevels === "function" &&
            bridge.guildShrineLevels
          ) {
            if (replaceGuildShrineLevels(bridge.guildShrineLevels))
              lastBridgeGuildShrineLevels = bridge.guildShrineLevels;
          } else if (setGuildShrineLevelsFrom(bridge)) {
            lastBridgeGuildShrineLevels = bridge.guildShrineLevels;
          }
        }
        if (
          bridge.guildBuildingLevels !== lastBridgeGuildBuildingLevels ||
          bridge.guildBuildingLevelsComplete !== lastBridgeGuildBuildingLevelsComplete ||
          !state.guildBuildingLevels
        ) {
          if (
            bridge.guildBuildingLevelsComplete === true &&
            typeof replaceGuildBuildingLevels === "function" &&
            bridge.guildBuildingLevels
          ) {
            if (replaceGuildBuildingLevels(bridge.guildBuildingLevels, true))
              lastBridgeGuildBuildingLevels = bridge.guildBuildingLevels;
          } else if (setGuildBuildingLevelsFrom(bridge)) {
            lastBridgeGuildBuildingLevels = bridge.guildBuildingLevels;
          }
        }
        lastBridgeGuildBuildingLevelsComplete = bridge.guildBuildingLevelsComplete === true;
        if (
          bridge.guildPointSummary &&
          (bridge.guildPointSummary !== lastBridgeGuildPointSummary || !state.guildPointSummary)
        ) {
          setGuildPointSummaryFrom(bridge.guildPointSummary);
          lastBridgeGuildPointSummary = bridge.guildPointSummary;
        }
        if (
          bridge.guildWeekStartAt !== lastBridgeGuildWeekStartAt ||
          bridge.guildCurrentWeekPoints !== lastBridgeGuildCurrentWeekPoints
        ) {
          setGuildWeekStartAtFrom({
            currentWeekStartAt: bridge.guildWeekStartAt,
            currentWeekGuildPoints: bridge.guildCurrentWeekPoints
          });
          lastBridgeGuildWeekStartAt = bridge.guildWeekStartAt;
          lastBridgeGuildCurrentWeekPoints = bridge.guildCurrentWeekPoints;
        }
      }
      const guildContextRevision = Number(bridge.guildContextRevision);
      if (
        (Number.isSafeInteger(guildContextRevision) &&
          guildContextRevision > (state.guildContextBridgeRevision || 0)) ||
        guildContextChanged
      ) {
        if (Number.isSafeInteger(guildContextRevision)) state.guildContextBridgeRevision = guildContextRevision;
        scheduleGuildDataRefresh();
      }
      const characterItemsRevision = Number(bridge.characterItemsRevision);
      if (Number.isSafeInteger(characterItemsRevision)) {
        if (characterItemsRevision > state.characterItemsBridgeRevision) {
          if (setCharacterItems(bridge.characterItems)) scheduleInventoryDataRefresh();
          state.characterItemsBridgeRevision = characterItemsRevision;
        } else if (!state.characterItems) {
          setCharacterItems(bridge.characterItems);
        }
      } else {
        setCharacterItems(bridge.characterItems);
      }
      const guildBuffLevelsRevision = Number(bridge.guildBuffLevelsRevision);
      if (
        Number.isSafeInteger(guildBuffLevelsRevision) &&
        guildBuffLevelsRevision > state.guildBuffLevelsBridgeRevision
      ) {
        state.guildBuffLevelsBridgeRevision = guildBuffLevelsRevision;
        scheduleGuildDataRefresh();
      }
      const characterItemMarksRevision = Number(bridge.characterItemMarksRevision);
      if (
        Number.isSafeInteger(characterItemMarksRevision) &&
        characterItemMarksRevision > (state.characterItemMarksBridgeRevision || 0)
      ) {
        state.characterItemMarksBridgeRevision = characterItemMarksRevision;
        scheduleInventoryDataRefresh();
      }
      const guildPointSummaryRevision = Number(bridge.guildPointSummaryRevision);
      if (
        Number.isSafeInteger(guildPointSummaryRevision) &&
        guildPointSummaryRevision > state.guildPointSummaryBridgeRevision
      ) {
        state.guildPointSummaryBridgeRevision = guildPointSummaryRevision;
        scheduleGuildDataRefresh();
      }
      const bridgeRevision = Number(bridge.marketOrderBookRevision);
      if (Number.isSafeInteger(bridgeRevision) && bridgeRevision > state.marketBridgeRevision) {
        const books = bridge.marketOrderBooks || {};
        const lastHrid = bridge.diagnostics && bridge.diagnostics.lastMarketItemHrid;
        const fastRecord =
          bridgeRevision === state.marketBridgeRevision + 1 &&
          bridgeRevision < Number.MAX_SAFE_INTEGER &&
          lastHrid &&
          books[lastHrid];
        if (fastRecord && Number(fastRecord.revision) === bridgeRevision) {
          marketChanged = rememberLiveMarketUpdate(fastRecord.update, fastRecord.receivedAt) || marketChanged;
        } else {
          const records = [];
          for (const key in books) {
            if (!Object.prototype.hasOwnProperty.call(books, key)) continue;
            const record = books[key];
            if (record && Number(record.revision) > state.marketBridgeRevision) records.push(record);
          }
          if (records.length > 1) records.sort((left, right) => Number(left.revision) - Number(right.revision));
          for (const record of records) {
            marketChanged = rememberLiveMarketUpdate(record.update, record.receivedAt) || marketChanged;
          }
        }
        state.marketBridgeRevision = bridgeRevision;
      }
      if (Array.isArray(bridge.messages) && bridge.marketObserverActive !== true) {
        const latestMarketUpdates = new Map();
        for (const rawMessage of bridge.messages) {
          try {
            const message = JSON.parse(rawMessage);
            if (String((message && message.type) || "") !== "market_item_order_books_updated") continue;
            const update = marketDataApi.normalizeMarketOrderBooksUpdate(message);
            if (update) latestMarketUpdates.set(update.itemHrid, update);
          } catch (_) {
            // Ignore non-JSON protocol frames.
          }
        }
        for (const update of latestMarketUpdates.values()) {
          marketChanged = rememberLiveMarketUpdate(update) || marketChanged;
        }
      }
      // Current bridges already reconcile characterItems snapshots with
      // endCharacterItems deltas. Only replay raw messages for an older bridge;
      // otherwise an old initialization frame could overwrite the live array.
      if (Array.isArray(bridge.messages) && !Number.isSafeInteger(characterItemsRevision)) {
        for (let index = bridge.messages.length - 1; index >= 0; index -= 1) {
          const rawMessage = bridge.messages[index];
          try {
            const message = JSON.parse(rawMessage);
            scanMessage(message, 0);
          } catch (_) {
            // Ignore non-JSON protocol frames.
          }
        }
      }
      if (marketChanged) {
        persistLiveMarketData();
        scheduleMarketDataRefresh();
      }
      return marketChanged;
    }

    function clearMarketSnapshotCandidate() {
      state.marketSnapshotCandidateSignature = "";
      state.marketSnapshotCandidateTimestamp = 0;
      state.marketSnapshotCandidateConfirmations = 0;
    }

    function confirmMissingMarketSnapshot(marketData, marketTimestamp) {
      const signature = JSON.stringify(marketDataApi.createMarketStructure(marketData));
      const normalizedTimestamp = marketDataApi.normalizeMarketTimestamp(marketTimestamp);
      const matchesCandidate =
        state.marketSnapshotCandidateSignature === signature &&
        normalizedTimestamp >= state.marketSnapshotCandidateTimestamp;
      state.marketSnapshotCandidateSignature = signature;
      state.marketSnapshotCandidateTimestamp = normalizedTimestamp;
      state.marketSnapshotCandidateConfirmations = matchesCandidate
        ? Math.min(2, state.marketSnapshotCandidateConfirmations + 1)
        : 1;
      return state.marketSnapshotCandidateConfirmations >= 2;
    }

    function currentTime() {
      const value = Number(typeof now === "function" ? now() : Date.now());
      return Number.isSafeInteger(value) && value > 0 ? value : Date.now();
    }

    function snapshotCacheCanSatisfy(force, requestedAt) {
      if (!state.snapshot) return false;
      const fetchedAt = Number(state.snapshotFetchedAt);
      if (!Number.isSafeInteger(fetchedAt) || fetchedAt <= 0 || requestedAt < fetchedAt) return false;
      const maxAge = Number(force ? MARKETPLACE_SNAPSHOT_REFRESH_COOLDOWN_MS : MARKETPLACE_SNAPSHOT_MAX_AGE_MS);
      return Number.isFinite(maxAge) && maxAge >= 0 && requestedAt - fetchedAt < maxAge;
    }

    function snapshotOrigin(url) {
      try {
        return new URL(url, pageWindow && pageWindow.location && pageWindow.location.href).origin;
      } catch (_) {
        return "";
      }
    }

    function snapshotSourceLabel(url) {
      try {
        return new URL(url, pageWindow && pageWindow.location && pageWindow.location.href).host || url;
      } catch (_) {
        return url;
      }
    }

    function persistRequestBackoff() {
      if (typeof persistMarketplaceRequestState !== "function") return;
      persistMarketplaceRequestState({
        forbiddenUntilByOrigin: state.marketSnapshotForbiddenUntilByOrigin || Object.create(null)
      });
    }

    function setForbiddenBackoff(origin, requestedAt) {
      if (!origin) return;
      const duration = Number(MARKETPLACE_SNAPSHOT_FORBIDDEN_BACKOFF_MS);
      if (!Number.isFinite(duration) || duration <= 0) return;
      if (!state.marketSnapshotForbiddenUntilByOrigin) {
        state.marketSnapshotForbiddenUntilByOrigin = Object.create(null);
      }
      state.marketSnapshotForbiddenUntilByOrigin[origin] = requestedAt + duration;
      persistRequestBackoff();
    }

    function clearForbiddenBackoff(origin) {
      if (!origin || !state.marketSnapshotForbiddenUntilByOrigin) return;
      if (!Object.prototype.hasOwnProperty.call(state.marketSnapshotForbiddenUntilByOrigin, origin)) return;
      delete state.marketSnapshotForbiddenUntilByOrigin[origin];
      persistRequestBackoff();
    }

    function hasActiveForbiddenBackoff(requestedAt) {
      return Object.values(state.marketSnapshotForbiddenUntilByOrigin || {}).some(
        (forbiddenUntil) => Number.isSafeInteger(Number(forbiddenUntil)) && Number(forbiddenUntil) > requestedAt
      );
    }

    async function requestSnapshot(force, requestedAt) {
      const liveRevisionAtRequestStart = state.marketLiveRevision;
      const request =
        typeof fetchImpl === "function"
          ? fetchImpl
          : pageWindow && typeof pageWindow.fetch === "function"
            ? pageWindow.fetch.bind(pageWindow)
            : typeof fetch === "function"
              ? fetch
              : null;
      if (!request) throw new Error("Fetch API is unavailable.");
      const urls = marketplaceSnapshotUrls(
        pageWindow && pageWindow.location,
        MARKETPLACE_SNAPSHOT_ORIGINS,
        MARKETPLACE_SNAPSHOT_PATH
      );
      const failures = [];
      let rawSnapshot;
      let marketData;
      let nextTimestamp;
      for (const url of urls) {
        const origin = snapshotOrigin(url);
        const forbiddenUntil = Number(
          state.marketSnapshotForbiddenUntilByOrigin && state.marketSnapshotForbiddenUntilByOrigin[origin]
        );
        if (Number.isSafeInteger(forbiddenUntil) && forbiddenUntil > requestedAt) {
          failures.push(`${snapshotSourceLabel(url)}: HTTP 403 backoff`);
          continue;
        }
        if (Number.isSafeInteger(forbiddenUntil) && forbiddenUntil > 0) clearForbiddenBackoff(origin);
        try {
          const response = await request(url, { cache: force ? "reload" : "default" });
          if (!response || !response.ok) {
            if (response && response.status === 403) setForbiddenBackoff(origin, requestedAt);
            throw new Error(`HTTP ${response ? response.status : "unknown"}`);
          }
          clearForbiddenBackoff(origin);
          rawSnapshot = await response.json();
          marketData = marketDataApi.sanitizeMarketData(rawSnapshot && rawSnapshot.marketData);
          if (!Object.keys(marketData).length) throw new Error("Marketplace payload is empty.");
          nextTimestamp = marketDataApi.normalizeMarketTimestamp(rawSnapshot && rawSnapshot.timestamp);
          if (nextTimestamp <= 0) throw new Error("Marketplace payload has no valid timestamp.");
          state.marketSnapshotFallbackActive = false;
          state.marketSnapshotFallbackError = "";
          break;
        } catch (error) {
          failures.push(`${snapshotSourceLabel(url)}: ${error && error.message ? error.message : String(error)}`);
          rawSnapshot = null;
          marketData = null;
          nextTimestamp = 0;
        }
      }
      if (!rawSnapshot || !marketData || nextTimestamp <= 0) {
        if (state.snapshot) {
          state.marketSnapshotFallbackActive = true;
          state.marketSnapshotFallbackError = failures.join("; ");
          return state.snapshot;
        }
        throw new Error(failures.join("; "));
      }
      const snapshot = { ...rawSnapshot, marketData };
      if (state.snapshotTimestamp > 0 && nextTimestamp > 0 && nextTimestamp < state.snapshotTimestamp) {
        return state.snapshot;
      }
      const confirmedMarketData = state.snapshot && state.snapshot.marketData;
      const missingCount = marketDataApi.countMissingMarketEntries(confirmedMarketData, marketData);
      if (missingCount > 0 && nextTimestamp === state.snapshotTimestamp) {
        clearMarketSnapshotCandidate();
        return state.snapshot;
      }
      if (missingCount > 0 && !confirmMissingMarketSnapshot(marketData, nextTimestamp)) {
        return state.snapshot;
      }
      const reconciliation = marketDataApi.reconcileLiveMarketData(state.marketLiveData, {
        previousSnapshotTimestamp: state.snapshotTimestamp,
        nextSnapshotTimestamp: nextTimestamp,
        coveredRevision: liveRevisionAtRequestStart,
        snapshotData: marketData
      });
      if (reconciliation.changed) {
        state.marketUpdateSignatures = Object.create(null);
        persistLiveMarketData();
      }
      state.snapshot = snapshot;
      state.snapshotTimestamp = nextTimestamp || state.snapshotTimestamp;
      state.snapshotFetchedAt = requestedAt;
      if (typeof persistMarketSnapshot === "function")
        persistMarketSnapshot(snapshot, requestedAt, { sanitized: true });
      clearMarketSnapshotCandidate();
      return state.snapshot;
    }

    function acceptMarketValues(payload, fromWire) {
      const version = payload?.marketValuesVersion;
      if (!Number.isSafeInteger(version) || version <= marketValuesVersion) return;
      const values = Object.create(null);
      for (const [key, levels] of Object.entries(payload.marketItemValues || {})) {
        if (fromWire ? !Array.isArray(levels) : !key.startsWith("/items/")) continue;
        const hrid = fromWire ? "/items/" + key : key;
        for (const [level, price] of Object.entries(levels || {})) {
          if (!/^\d{1,2}$/.test(level) || !Number.isSafeInteger(price) || price <= 0 || price > 1e12) continue;
          (values[hrid] ??= Object.create(null))[level] = price;
        }
      }
      if (!Object.keys(values).length) return;
      marketValues = values;
      marketValuesVersion = version;
    }

    async function loadMarketValues() {
      const requestedAt = currentTime();
      // The game stores the expanded official table as LZ-compressed JSON.
      try {
        const raw = pageWindow.localStorage?.getItem("marketItemValues");
        if (raw !== marketValuesRaw) {
          marketValuesRaw = raw;
          if (raw) acceptMarketValues(JSON.parse(decompressFromUtf16(raw)), false);
        }
      } catch (_) {
        // A cold, inaccessible or malformed game cache can use the public file.
      }
      if (marketValuesVersion > 0 && requestedAt - marketValuesVersion < valuesRefreshInterval) return;
      if (valuesRequest) return valuesRequest;
      if (requestedAt < nextValuesRequestAt || typeof fetchImpl !== "function") return;
      nextValuesRequestAt = requestedAt + 60_000;
      valuesRequest = (async () => {
        try {
          const response = await fetchImpl("/game_data/market_values.json", {
            cache: "no-cache",
            credentials: "omit",
            signal: AbortSignal.timeout(5000)
          });
          if (response.ok) acceptMarketValues(await response.json(), true);
        } catch (_) {
          // Optional estimates must never prevent the order book from loading.
        }
      })();
      try {
        await valuesRequest;
      } finally {
        valuesRequest = null;
      }
    }

    async function loadSnapshot(force) {
      const [snapshot] = await Promise.all([loadQuoteSnapshot(force), loadMarketValues()]);
      return snapshot;
    }

    async function loadQuoteSnapshot(force) {
      const requestedAt = currentTime();
      if (snapshotCacheCanSatisfy(Boolean(force), requestedAt)) {
        if (hasActiveForbiddenBackoff(requestedAt)) {
          state.marketSnapshotFallbackActive = true;
          state.marketSnapshotFallbackError = "HTTP 403 backoff";
        }
        return state.snapshot;
      }
      if (snapshotLoadPromise) return snapshotLoadPromise;
      snapshotLoadPromise = requestSnapshot(Boolean(force), requestedAt);
      try {
        return await snapshotLoadPromise;
      } finally {
        snapshotLoadPromise = null;
      }
    }

    function snapshotOrderBook(itemHrid, reference = state.priceReference) {
      const price = snapshotPrice(itemHrid, reference);
      return price === null ? null : { asks: [{ price, quantity: Number.MAX_SAFE_INTEGER }] };
    }

    function snapshotPrice(itemHrid, field, enhancementLevel = 0) {
      return marketDataApi.resolveMarketPrice(
        state.snapshot,
        state.marketLiveData,
        itemHrid,
        enhancementLevel,
        field,
        marketValues?.[itemHrid]?.[enhancementLevel]
      );
    }

    function snapshotImmediateSellPrice(itemHrid, enhancementLevel = 0) {
      return snapshotPrice(itemHrid, "b", enhancementLevel);
    }

    function ensureConversionSources() {
      // Prefer data captured from this game session. The persisted init payload is
      // only a fallback, so a previous game version cannot misclassify conversions.
      hydrateBridgeData();
      extractItemDetailsFromReact();
      if (!state.itemDetails) hydrateLocalInitData();
    }

    function allConversions(creditItemHrid, options = {}) {
      if (!options._hydrated) ensureConversionSources();
      let conversions = state.conversionCache.get(creditItemHrid);
      if (!conversions) {
        conversions = core.conversionsFromItemDetails(state.itemDetails, creditItemHrid);
        state.conversionCache.set(creditItemHrid, conversions);
      }
      return conversions.flatMap((conversion) => {
        const itemName = resolveItemName(conversion.itemHrid, conversion.itemName);
        if (
          options.applyPriceLimit !== false &&
          Number.isSafeInteger(state.maxConversionItemUnitPrice) &&
          state.maxConversionItemUnitPrice > 0 &&
          !core.isUnitPriceWithinLimit(
            snapshotPrice(conversion.itemHrid, state.priceReference),
            state.maxConversionItemUnitPrice
          )
        )
          return [];
        return [{ ...conversion, itemName }];
      });
    }

    function creditConversionGroups(options) {
      ensureConversionSources();
      const hydratedOptions = { ...(options || {}), _hydrated: true };
      return CREDIT_TYPES.map(([creditItemHrid, color]) => ({
        creditItemHrid,
        color,
        conversions: allConversions(creditItemHrid, hydratedOptions)
      }));
    }

    return {
      hydrateLocalInitData,
      extractItemDetailsFromReact,
      hydrateBridgeData,
      loadSnapshot,
      snapshotOrderBook,
      snapshotPrice,
      snapshotImmediateSellPrice,
      allConversions,
      creditConversionGroups
    };
  }

  return { marketplaceSnapshotUrls, createGameData };
});
