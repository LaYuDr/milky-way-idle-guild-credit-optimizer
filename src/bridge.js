(function () {
  "use strict";

  const page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
  const marketDataApi = page.MwiGuildCreditMarketData || window.MwiGuildCreditMarketData;
  const marketDomApi = page.MwiGuildCreditMarketDom || window.MwiGuildCreditMarketDom;
  // The development loader starts in the page before this runtime is fetched.
  // Reuse its buffer and sockets even when the userscript window is isolated.
  const loaderBridge = Array.isArray(page.__mwiGuildCreditBridge?.sockets) ? page.__mwiGuildCreditBridge : null;
  const bridge =
    window.__mwiGuildCreditBridge ||
    (window.__mwiGuildCreditBridge = loaderBridge || {
      messages: [],
      itemDetails: null,
      guildBuffDetails: null,
      guildBuffLevels: null,
      guildShrineLevels: null,
      guildShrineDetails: null,
      guildBuildingLevels: null,
      guildBuildingDetails: null,
      guildPointSummary: null,
      guildWeekStartAt: null,
      guildCurrentWeekPoints: null,
      characterItems: null,
      characterItemsRevision: 0,
      guildBuffLevelsRevision: 0,
      guildPointSummaryRevision: 0,
      marketOrderBooks: Object.create(null),
      marketOrderBookRevision: 0
    });
  if (!("guildBuildingLevels" in bridge)) bridge.guildBuildingLevels = null;
  if (!("guildBuildingDetails" in bridge)) bridge.guildBuildingDetails = null;
  if (!("guildPointSummary" in bridge)) bridge.guildPointSummary = null;
  if (!("guildWeekStartAt" in bridge)) bridge.guildWeekStartAt = null;
  if (!("guildCurrentWeekPoints" in bridge)) bridge.guildCurrentWeekPoints = null;
  if (!bridge.marketOrderBooks || typeof bridge.marketOrderBooks !== "object")
    bridge.marketOrderBooks = Object.create(null);
  if (!Number.isSafeInteger(bridge.marketOrderBookRevision)) bridge.marketOrderBookRevision = 0;
  if (!Number.isSafeInteger(bridge.characterItemsRevision)) bridge.characterItemsRevision = 0;
  if (!Number.isSafeInteger(bridge.guildBuffLevelsRevision)) bridge.guildBuffLevelsRevision = 0;
  if (!Number.isSafeInteger(bridge.guildPointSummaryRevision)) bridge.guildPointSummaryRevision = 0;
  if (bridge.marketObserverActive !== true) bridge.marketObserverActive = false;
  bridge.trialHistoryContext = bridge.trialHistoryContext || {};
  bridge.pendingTrialSnapshots = bridge.pendingTrialSnapshots || [];

  const SOCKET_MESSAGE_EVENT = "__mwiGuildCreditSocketMessageV1";
  const SOCKET_READY_EVENT = "__mwiGuildCreditSocketReadyV1";
  const DIAGNOSTICS_ATTRIBUTE = "data-mwi-credit-bridge-diagnostics";
  const diagnostics =
    bridge.diagnostics && typeof bridge.diagnostics === "object"
      ? bridge.diagnostics
      : (bridge.diagnostics = {
          scriptStartedAt: Date.now(),
          injectionAttempted: false,
          injectionReady: false,
          installMode: "initializing",
          observerActive: false,
          messageCount: 0,
          lastMessageAt: 0,
          lastMessageType: "",
          lastCharacterItemsUpdatedAt: 0,
          lastCharacterItemsSource: "",
          lastGuildBuffLevelsUpdatedAt: 0,
          lastMarketItemHrid: "",
          lastMarketLevels: null,
          lastMarketReceivedAt: 0,
          lastMarketSource: "",
          domObserverActive: false,
          domSnapshotCount: 0
        });

  function publishBridgeDiagnostics() {
    const documentRef = window.document;
    const root = documentRef && documentRef.documentElement;
    if (!root || typeof root.setAttribute !== "function") return false;
    try {
      root.setAttribute(
        DIAGNOSTICS_ATTRIBUTE,
        JSON.stringify({
          ...diagnostics,
          trialRosterCount: Object.keys(bridge.trialHistoryContext.roster || {}).length,
          trialMembershipEvidenceCount: bridge.trialHistoryContext.membershipEvidence?.length || 0,
          characterItemsRevision: bridge.characterItemsRevision,
          guildBuffLevelsRevision: bridge.guildBuffLevelsRevision,
          guildPointSummaryRevision: bridge.guildPointSummaryRevision,
          marketOrderBookRevision: bridge.marketOrderBookRevision
        })
      );
      return true;
    } catch (_) {
      return false;
    }
  }
  publishBridgeDiagnostics();
  if (window.document && !window.document.documentElement && typeof window.addEventListener === "function") {
    window.addEventListener("DOMContentLoaded", publishBridgeDiagnostics, { once: true });
  }

  let diagnosticsTimer = null;
  function scheduleBridgeDiagnostics() {
    if (diagnosticsTimer !== null) return;
    if (typeof window.setTimeout !== "function") return publishBridgeDiagnostics();
    diagnosticsTimer = window.setTimeout(() => {
      diagnosticsTimer = null;
      publishBridgeDiagnostics();
    }, 250);
  }

  function keepMarketData(message, source) {
    if (!marketDataApi || !message || String(message.type || "") !== "market_item_order_books_updated") return;
    const update = marketDataApi.normalizeMarketOrderBooksUpdate(message);
    if (!update) return;
    const normalizedSource = source === "market_dom" ? "market_dom" : "websocket";
    const receivedAt = Date.now();
    const revision = Math.min(Number.MAX_SAFE_INTEGER, bridge.marketOrderBookRevision + 1);
    bridge.marketOrderBookRevision = revision;
    bridge.marketOrderBooks[update.itemHrid] = {
      update,
      revision,
      receivedAt,
      source: normalizedSource
    };
    const bookKeys = Object.keys(bridge.marketOrderBooks);
    if (bookKeys.length > 500) {
      bookKeys.sort(
        (left, right) =>
          (bridge.marketOrderBooks[left]?.revision || 0) - (bridge.marketOrderBooks[right]?.revision || 0)
      );
      for (let index = 0; index < bookKeys.length - 400; index += 1) {
        delete bridge.marketOrderBooks[bookKeys[index]];
      }
    }
    diagnostics.lastMarketItemHrid = update.itemHrid;
    diagnostics.lastMarketLevels = update.levels;
    diagnostics.lastMarketReceivedAt = receivedAt;
    diagnostics.lastMarketSource = normalizedSource;
    scheduleBridgeDiagnostics();
    if (typeof bridge.onMarketOrderBooksUpdated === "function") {
      try {
        bridge.onMarketOrderBooksUpdated();
      } catch (_) {
        // The observer is optional and must never affect the game socket.
      }
    }
  }

  function isGameWebSocketUrl(value) {
    try {
      const url = new URL(String(value || ""));
      return url.protocol === "wss:" && /^api(?:-test)?\.milkywayidle(?:cn)?\.com$/i.test(url.hostname);
    } catch (_) {
      return false;
    }
  }

  // The game owns the market navigation state. Reuse its controller instead
  // of reconstructing navigation and the market search field in the plugin.
  // React keeps this controller private, so resolve it only when the player
  // clicks one of our item links; never retain a stale component instance.
  function reactFiberRoots() {
    const documentRef = page.document;
    const root = documentRef && documentRef.getElementById && documentRef.getElementById("root");
    if (!root) return [];
    const roots = [];
    const append = (value) => {
      if (value && typeof value === "object") roots.push(value);
    };
    for (const key of Object.getOwnPropertyNames(root)) {
      if (key.startsWith("__reactContainer$") || key.startsWith("__reactFiber$")) append(root[key]);
    }
    append(root._reactRootContainer);
    append(root._reactRootContainer && root._reactRootContainer._internalRoot);
    return roots;
  }

  function findGameController(methodName, includeAlternates = true) {
    const pending = reactFiberRoots();
    const visited = new Set();
    let inspected = 0;
    while (pending.length && inspected < 50000) {
      const fiber = pending.pop();
      if (!fiber || typeof fiber !== "object" || visited.has(fiber)) continue;
      visited.add(fiber);
      inspected += 1;
      const stateNode = fiber.stateNode;
      if (stateNode && typeof stateNode[methodName] === "function") return stateNode;
      if (fiber.current) pending.push(fiber.current);
      if (fiber.child) pending.push(fiber.child);
      if (fiber.sibling) pending.push(fiber.sibling);
      if (includeAlternates && fiber.alternate) pending.push(fiber.alternate);
    }
    return null;
  }

  bridge.goToMarketplace = function (itemHrid, enhancementLevel) {
    if (typeof itemHrid !== "string" || !itemHrid.startsWith("/items/")) return false;
    const controller = findGameController("handleGoToMarketplace");
    if (!controller) return false;
    // The native item UI always supplies a numeric level (0 for ordinary
    // materials). An undefined level builds an invalid market order-book key
    // and can make the game's market renderer fail before it can recover.
    const normalizedEnhancementLevel =
      Number.isInteger(enhancementLevel) && enhancementLevel >= 0 ? enhancementLevel : 0;
    try {
      controller.handleGoToMarketplace(itemHrid, normalizedEnhancementLevel);
      return true;
    } catch (_) {
      return false;
    }
  };

  let guildCreditNavigationRequest = 0;
  bridge.cancelGuildCreditNavigation = function () {
    guildCreditNavigationRequest += 1;
  };
  bridge.openGuildCreditExchange = async function (creditItemHrid) {
    if (!/^\/items\/(?:green|brown|white|blue|purple|red|silver|gold)_guild_credit$/.test(creditItemHrid)) return false;
    const request = ++guildCreditNavigationRequest;
    try {
      const game = findGameController("handleChangeNavTarget", false);
      if (game) game.handleChangeNavTarget("guild");
      // Official client main.8add56c3: shop is the guild credit/shrine tab;
      // creditTileClicked only opens and resets its exchange form. Never call
      // executeExchange or exchangeGuildCreditsHandler here.
      for (let attempt = 0; attempt < 40; attempt += 1) {
        if (request !== guildCreditNavigationRequest) return false;
        const guild = findGameController("creditTileClicked", false);
        if (guild && guild.props?.guild && typeof guild.tabChanged === "function") {
          guild.tabChanged("shop");
          guild.creditTileClicked(creditItemHrid);
          return true;
        }
        if (!game) return false;
        await new Promise((resolve) => {
          page.setTimeout(resolve, 50);
        });
      }
    } catch (_) {
      return false;
    }
    return false;
  };

  let purchaseTimer = null;
  function cancelOnPurchaseInput(event) {
    if (event.target?.closest?.('[class*="MarketplacePanel_modalContent"]')) bridge.cancelPurchasePrefill();
  }
  bridge.cancelPurchasePrefill = function () {
    if (purchaseTimer !== null) page.clearInterval(purchaseTimer);
    purchaseTimer = null;
    page.document?.removeEventListener?.("input", cancelOnPurchaseInput, true);
  };
  bridge.armPurchasePrefill = function (itemHrid, quantity) {
    bridge.cancelPurchasePrefill();
    if (!/^\/items\/[a-z0-9_]+$/.test(itemHrid) || !Number.isSafeInteger(quantity) || quantity <= 0) return false;
    const controller = findGameController("handleGoToMarketplace", false);
    if (!controller) return false;
    const characterId = controller.state?.character?.id;
    const expires = Date.now() + 120000;
    let seenTarget = false;
    let seenForm = false;
    page.document?.addEventListener?.("input", cancelOnPurchaseInput, true);
    purchaseTimer = page.setInterval(() => {
      try {
        if (Date.now() >= expires || controller.state?.character?.id !== characterId)
          return bridge.cancelPurchasePrefill();
        if (
          typeof page.document?.querySelector === "function" &&
          !page.document.querySelector('[class*="MarketplacePanel_"]')
        ) {
          if (seenTarget) bridge.cancelPurchasePrefill();
          return;
        }
        const panel = findGameController("handleQuantityInputChanged", false);
        if (!panel) {
          if (seenTarget) bridge.cancelPurchasePrefill();
          return;
        }
        const state = panel.state;
        if (state?.itemHrid !== itemHrid) {
          if (seenTarget) bridge.cancelPurchasePrefill();
          return;
        }
        seenTarget = true;
        if (!state.showPostListing) {
          if (seenForm) bridge.cancelPurchasePrefill();
          return;
        }
        seenForm = true;
        if (state.isSell !== false || Number(state.enhancementLevelInput) !== 0) return bridge.cancelPurchasePrefill();
        const price = Number(state.priceInput);
        if (!Number.isFinite(price) || price <= 0) return;
        if (typeof panel.getMaxQuantity !== "function") return bridge.cancelPurchasePrefill();
        const maximum = panel.getMaxQuantity(false, itemHrid, 0, price);
        if (!Number.isFinite(maximum) || maximum <= 0) return bridge.cancelPurchasePrefill();
        const amount = Math.min(quantity, Math.floor(maximum), 1e10);
        bridge.cancelPurchasePrefill();
        // Only update the native quantity input, once. Never submit an order.
        if (amount > 0) panel.handleQuantityInputChanged({ target: { value: String(amount) } });
      } catch (_) {
        bridge.cancelPurchasePrefill();
      }
    }, 180);
    return true;
  };

  bridge.openPlayerProfile = function (name) {
    if (typeof name !== "string" || !name.trim() || name.trim().length > 64 || /[\u0000-\u001f\u007f]/.test(name))
      return false;
    const controller = findGameController("handleViewProfile");
    if (!controller) return false;
    try {
      controller.handleViewProfile(name.trim());
      return true;
    } catch (_) {
      return false;
    }
  };

  const profileReaderApi = window.MwiGuildProfileReader || page.MwiGuildProfileReader;
  const profileReader = profileReaderApi?.createReader({
    getController: () => findGameController("handleViewProfile"),
    setTimeout: (...args) => window.setTimeout(...args),
    clearTimeout: (timer) => window.clearTimeout(timer)
  });
  bridge.requestProfile = (name, listener, force = false) => profileReader?.request(name, listener, force) === true;
  bridge.viewedForPlanner = (ownerId) => {
    const state = findGameController("handleViewProfile")?.state;
    const normalize = globalThis.MwiPlannerViewedFragment;
    if (!ownerId || ownerId !== state?.character?.id || typeof normalize !== "function") return [];
    const game = { state, character: state.character, host: page.location.hostname.replace(/^www\./, "") };
    return profileReader?.viewedForPlanner(game, normalize) || [];
  };
  bridge.disposeProfileReader = () => profileReader?.dispose();
  const profileTooltipsApi = window.MwiGuildProfileTooltips || page.MwiGuildProfileTooltips;
  const profileTooltips = profileTooltipsApi?.createRenderer({
    page,
    getController: () => findGameController("renderSharableProfile")
  });
  bridge.renderProfileTooltip = (...args) => profileTooltips?.render(...args) === true;
  bridge.clearProfileTooltip = (container) => profileTooltips?.clear(container);
  bridge.disposeProfileTooltips = () => profileTooltips?.dispose();

  function levelRecordKey(record, fallbackKey) {
    if (record && typeof record === "object") {
      const explicitKey = record.guildShrineHrid || record.shrineHrid || record.guildBuildingHrid || record.hrid;
      if (typeof explicitKey === "string" && explicitKey) return explicitKey;
    }
    return String(fallbackKey || "");
  }

  // Guild-building snapshots can arrive in separate WebSocket frames. Keep a
  // union keyed by the game's own HRID instead of replacing a complete
  // snapshot with a later, partial update.
  function mergeGuildShrineLevels(previous, incoming) {
    if (!incoming || typeof incoming !== "object") return previous;
    const merged = Object.create(null);
    const append = (source) => {
      const entries = Array.isArray(source)
        ? source.map((record, index) => [levelRecordKey(record, index), record])
        : Object.entries(source || {});
      for (const [fallbackKey, record] of entries) {
        const key = levelRecordKey(record, fallbackKey);
        if (key) merged[key] = record;
      }
    };
    append(previous);
    append(incoming);
    return merged;
  }

  function characterItemKey(record) {
    if (!record || typeof record !== "object") return "";
    if (typeof record.hash === "string" && record.hash) return `hash:${record.hash}`;
    if (typeof record.itemHrid !== "string" || !record.itemHrid.startsWith("/items/")) return "";
    if (typeof record.itemLocationHrid !== "string" || !record.itemLocationHrid.startsWith("/item_locations/"))
      return "";
    const enhancementLevel = Number(record.enhancementLevel) || 0;
    return `stack:${record.itemLocationHrid}::${record.itemHrid}::${enhancementLevel}`;
  }

  function characterItemCount(record) {
    const count = Number(record && record.count);
    return Number.isFinite(count) ? count : null;
  }

  function characterItemsEqual(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
    const leftCounts = new Map();
    for (const record of left) {
      const key = characterItemKey(record);
      const count = characterItemCount(record);
      if (key && count !== null) leftCounts.set(key, count);
    }
    if (leftCounts.size !== right.length) return false;
    for (const record of right) {
      const key = characterItemKey(record);
      const count = characterItemCount(record);
      if (!key || count === null || leftCounts.get(key) !== count) return false;
    }
    return true;
  }

  function replaceCharacterItems(incoming) {
    if (!Array.isArray(incoming)) return false;
    const next = incoming.filter((record) => {
      const count = characterItemCount(record);
      return characterItemKey(record) && count !== null && count !== 0;
    });
    if (characterItemsEqual(bridge.characterItems, next)) return false;
    bridge.characterItems = next;
    return true;
  }

  // Runtime inventory changes arrive as endCharacterItems. The game applies
  // those records by stack hash and deletes a stack when its count reaches 0.
  function mergeCharacterItems(incoming) {
    if (!Array.isArray(incoming) || !incoming.length) return false;
    const itemMap = new Map();
    for (const record of bridge.characterItems || []) {
      const key = characterItemKey(record);
      if (key) itemMap.set(key, record);
    }
    for (const record of incoming) {
      const key = characterItemKey(record);
      const count = characterItemCount(record);
      if (!key || count === null) continue;
      if (count === 0) itemMap.delete(key);
      else itemMap.set(key, record);
    }
    const next = Array.from(itemMap.values());
    if (characterItemsEqual(bridge.characterItems, next)) return false;
    bridge.characterItems = next;
    return true;
  }

  function publishCharacterItemsUpdate(source) {
    bridge.characterItemsRevision = Math.min(Number.MAX_SAFE_INTEGER, bridge.characterItemsRevision + 1);
    diagnostics.lastCharacterItemsUpdatedAt = Date.now();
    diagnostics.lastCharacterItemsSource = source;
    scheduleBridgeDiagnostics();
    if (typeof bridge.onCharacterItemsUpdated === "function") {
      try {
        bridge.onCharacterItemsUpdated();
      } catch (_) {
        // The observer is optional and must never affect the game socket.
      }
    }
  }

  function recordSignature(value) {
    try {
      return JSON.stringify(value || null);
    } catch (_) {
      return "";
    }
  }

  function publishGuildBuffLevelsUpdate() {
    bridge.guildBuffLevelsRevision = Math.min(Number.MAX_SAFE_INTEGER, bridge.guildBuffLevelsRevision + 1);
    diagnostics.lastGuildBuffLevelsUpdatedAt = Date.now();
    scheduleBridgeDiagnostics();
    if (typeof bridge.onGuildBuffLevelsUpdated === "function") {
      try {
        bridge.onGuildBuffLevelsUpdated();
      } catch (_) {
        // The observer is optional and must never affect the game socket.
      }
    }
  }

  function publishGuildPointSummaryUpdate() {
    bridge.guildPointSummaryRevision = Math.min(Number.MAX_SAFE_INTEGER, bridge.guildPointSummaryRevision + 1);
    scheduleBridgeDiagnostics();
    if (typeof bridge.onGuildPointSummaryUpdated === "function") {
      try {
        bridge.onGuildPointSummaryUpdated();
      } catch (_) {
        // The observer is optional and must never affect the game socket.
      }
    }
  }

  function weekStartTimestamp(value) {
    const numeric = Number(value);
    if (Number.isSafeInteger(numeric) && numeric > 0) return numeric;
    const parsed = Date.parse(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }

  const SKIP_TRAVERSE_KEYS = new Set([
    "itemDetailMap",
    "itemDetailDict",
    "guildBuffDetailMap",
    "guildBuffDetailDict",
    "characterItems",
    "endCharacterItems"
  ]);

  function keepGuildData(message) {
    if (!message || typeof message !== "object") return;
    const visited = new Set();
    const pending = [message];
    let head = 0;
    let scanned = 0;
    let characterItemsChanged = false;
    let characterItemsSource = "";
    let guildBuffLevelsTouched = false;
    let guildPointSummaryTouched = false;
    const initialGuildBuffLevels = bridge.guildBuffLevels;
    const initialGuildPointSummary = bridge.guildPointSummary;
    const initialGuildWeekStartAt = bridge.guildWeekStartAt;
    while (head < pending.length && scanned < 400) {
      const value = pending[head++];
      if (!value || typeof value !== "object" || visited.has(value)) continue;
      visited.add(value);
      scanned += 1;
      const itemDetails = value.itemDetailMap || value.itemDetailDict;
      const guildBuffDetails = value.guildBuffDetailMap || value.guildBuffDetailDict;
      const guildBuffLevels =
        value.characterGuildBuffMap ||
        value.characterGuildBuffDict ||
        value.characterGuildBuffs ||
        value.characterGuildBuffLevelMap ||
        value.characterGuildBuffLevelDict;
      const guildShrineLevelCandidates = [
        value.guildShrineMap,
        value.guildShrineDict,
        value.guildShrines,
        value.guildShrineLevelMap,
        value.guildShrineLevelDict,
        value.guildShrineLevels,
        value.guildBuildingMap,
        value.guildBuildingDict,
        value.guildBuildings,
        value.guildBuildingLevelMap,
        value.guildBuildingLevelDict,
        value.guildBuildingLevels
      ];
      const guildBuildingLevelCandidates = [
        value.guildBuildingMap,
        value.guildBuildingDict,
        value.guildBuildings,
        value.guildBuildingLevelMap,
        value.guildBuildingLevelDict,
        value.guildBuildingLevels
      ];
      const guildShrineDetailCandidates = [
        value.guildShrineDetailMap,
        value.guildShrineDetailDict,
        value.guildShrineDetails,
        value.guildBuildingDetailMap,
        value.guildBuildingDetailDict,
        value.guildBuildingDetails
      ];
      const guildBuildingDetailCandidates = [
        value.guildBuildingDetailMap,
        value.guildBuildingDetailDict,
        value.guildBuildingDetails
      ];
      const characterItems = value.characterItems;
      const endCharacterItems = value.endCharacterItems;
      const lifetimeGuildPoints = Number(value.lifetimeGuildPoints);
      const guildPoints = Number(value.guildPoints);
      const guildWeekStartAt = weekStartTimestamp(value.currentWeekStartAt);
      const hasGuildBalance =
        Number.isSafeInteger(lifetimeGuildPoints) &&
        lifetimeGuildPoints >= 0 &&
        Number.isSafeInteger(guildPoints) &&
        guildPoints >= 0;
      const explicitGuildId =
        value.guildID || value.guildId || ((hasGuildBalance || guildWeekStartAt || value.guildName) && value.id) || "";
      const guildId = String(explicitGuildId || bridge.guildPointSummary?.guildId || "");
      const guildChanged =
        hasGuildBalance && bridge.guildPointSummary?.guildId && guildId && bridge.guildPointSummary.guildId !== guildId;
      const staleGuildWeek =
        !guildChanged && guildWeekStartAt && bridge.guildWeekStartAt && guildWeekStartAt < bridge.guildWeekStartAt;
      if (itemDetails && typeof itemDetails === "object") bridge.itemDetails = itemDetails;
      if (guildBuffDetails && typeof guildBuffDetails === "object") bridge.guildBuffDetails = guildBuffDetails;
      if (guildBuffLevels && typeof guildBuffLevels === "object") {
        bridge.guildBuffLevels = guildBuffLevels;
        guildBuffLevelsTouched = true;
      }
      for (const guildShrineLevels of guildShrineLevelCandidates) {
        if (guildShrineLevels && typeof guildShrineLevels === "object") {
          bridge.guildShrineLevels = mergeGuildShrineLevels(bridge.guildShrineLevels, guildShrineLevels);
        }
      }
      for (const guildBuildingLevels of guildBuildingLevelCandidates) {
        if (guildBuildingLevels && typeof guildBuildingLevels === "object") {
          bridge.guildBuildingLevels = mergeGuildShrineLevels(bridge.guildBuildingLevels, guildBuildingLevels);
        }
      }
      for (const guildShrineDetails of guildShrineDetailCandidates) {
        if (guildShrineDetails && typeof guildShrineDetails === "object") {
          bridge.guildShrineDetails = mergeGuildShrineLevels(bridge.guildShrineDetails, guildShrineDetails);
        }
      }
      for (const guildBuildingDetails of guildBuildingDetailCandidates) {
        if (guildBuildingDetails && typeof guildBuildingDetails === "object") {
          bridge.guildBuildingDetails = mergeGuildShrineLevels(bridge.guildBuildingDetails, guildBuildingDetails);
        }
      }
      if (Array.isArray(characterItems) && replaceCharacterItems(characterItems)) {
        characterItemsChanged = true;
        characterItemsSource = "snapshot";
      }
      if (Array.isArray(endCharacterItems) && mergeCharacterItems(endCharacterItems)) {
        characterItemsChanged = true;
        characterItemsSource = "incremental";
      }
      if (guildChanged || (!staleGuildWeek && guildWeekStartAt && guildWeekStartAt !== bridge.guildWeekStartAt)) {
        bridge.guildCurrentWeekPoints = null;
        bridge.guildWeekStartAt = guildWeekStartAt;
        if (bridge.guildPointSummary) {
          bridge.guildPointSummary = { ...bridge.guildPointSummary };
          delete bridge.guildPointSummary.currentWeekPoints;
        }
        guildPointSummaryTouched = true;
      }
      if (hasGuildBalance && !staleGuildWeek) {
        bridge.guildPointSummary = {
          guildId,
          lifetimePoints: lifetimeGuildPoints,
          availablePoints: guildPoints,
          ...(Number.isSafeInteger(bridge.guildCurrentWeekPoints)
            ? { currentWeekPoints: bridge.guildCurrentWeekPoints }
            : {})
        };
        guildPointSummaryTouched = true;
      }
      // A balance is never a weekly earning, including on dated guild objects.
      const rawWeekPoints = value.currentWeekGuildPoints ?? value.currentWeekPoints ?? value.weeklyGuildPoints;
      const currentWeekGuildPoints =
        typeof rawWeekPoints === "number" || (typeof rawWeekPoints === "string" && rawWeekPoints.trim())
          ? Number(rawWeekPoints)
          : NaN;
      if (!staleGuildWeek && Number.isSafeInteger(currentWeekGuildPoints) && currentWeekGuildPoints >= 0) {
        bridge.guildCurrentWeekPoints = currentWeekGuildPoints;
        if (bridge.guildPointSummary)
          bridge.guildPointSummary = { ...bridge.guildPointSummary, currentWeekPoints: currentWeekGuildPoints };
        guildPointSummaryTouched = true;
      }
      if (Array.isArray(value)) {
        for (const child of value) {
          if (child && typeof child === "object" && !visited.has(child)) pending.push(child);
        }
      } else {
        for (const [key, child] of Object.entries(value)) {
          if (SKIP_TRAVERSE_KEYS.has(key)) continue;
          if (child && typeof child === "object" && !visited.has(child)) pending.push(child);
        }
      }
    }
    if (characterItemsChanged) publishCharacterItemsUpdate(characterItemsSource);
    if (guildBuffLevelsTouched && recordSignature(bridge.guildBuffLevels) !== recordSignature(initialGuildBuffLevels))
      publishGuildBuffLevelsUpdate();
    if (
      guildPointSummaryTouched &&
      recordSignature([bridge.guildPointSummary, bridge.guildWeekStartAt]) !==
        recordSignature([initialGuildPointSummary, initialGuildWeekStartAt])
    )
      publishGuildPointSummaryUpdate();
  }

  function keepSocketMessage(rawMessage, bufferMessage = true) {
    if (typeof rawMessage !== "string") return;
    if (bufferMessage) {
      bridge.messages.push(rawMessage);
      if (bridge.messages.length > 80) bridge.messages.shift();
    }
    diagnostics.messageCount = Math.min(Number.MAX_SAFE_INTEGER, diagnostics.messageCount + 1);
    diagnostics.lastMessageAt = Date.now();
    try {
      const message = JSON.parse(rawMessage);
      diagnostics.lastMessageType = String((message && message.type) || "");
      keepMarketData(message, "websocket");
      // All fields read by keepGuildData contain one of these markers. This
      // conservative raw-text gate also accepts unknown message types/nesting.
      // Escaped keys take the full path so JSON Unicode escapes cannot hide data.
      if (
        ["guild", "Guild", "itemDetail", "haracterItems", "currentWeek", "\\u"].some((key) => rawMessage.includes(key))
      )
        keepGuildData(message);
      const trialApi = window.MwiGuildTrialHistory;
      if (trialApi) {
        const previousContext = bridge.trialHistoryContext;
        bridge.trialHistoryContext = trialApi.updateContext(bridge.trialHistoryContext, message);
        const snapshots = trialApi.completedSnapshots(bridge.trialHistoryContext, message);
        if (snapshots.length) {
          for (const snapshot of snapshots) {
            const existingIndex = bridge.pendingTrialSnapshots.findIndex((entry) => entry?.key === snapshot?.key);
            if (existingIndex >= 0) bridge.pendingTrialSnapshots[existingIndex] = snapshot;
            else bridge.pendingTrialSnapshots.push(snapshot);
          }
          if (bridge.pendingTrialSnapshots.length > 200) {
            bridge.pendingTrialSnapshots.splice(0, bridge.pendingTrialSnapshots.length - 200);
          }
        }
        if (
          typeof bridge.onTrialStatsUpdated === "function" &&
          (snapshots.length || trialApi.trialContextChanged(previousContext, bridge.trialHistoryContext))
        )
          bridge.onTrialStatsUpdated();
      }
    } catch (_) {
      diagnostics.lastMessageType = "non_json";
      // Ignore non-JSON protocol frames.
    }
    scheduleBridgeDiagnostics();
  }

  let lastMarketDomSignature = "";
  let marketDomScanScheduled = false;
  let marketDomObserver = null;
  let marketDomDirty = true;
  const guildPointSubtrees = new Set();
  const guildPointNodes = new Set();
  const MARKET_DOM_SELECTOR = '[class*="MarketplacePanel_"]';

  function shortGuildPointText(root) {
    if (!root) return "";
    if (typeof window.document.createTreeWalker !== "function")
      return String(root.textContent || "")
        .replace(/\s+/g, " ")
        .trim();
    const walker = window.document.createTreeWalker(root, 4); // SHOW_TEXT
    let text = "";
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      text = (text + node.nodeValue).replace(/\s+/g, " ");
      // A matching label is at most 80 characters. Do not concatenate a whole
      // chat/member/icon panel just because one descendant changed its text.
      if (text.trim().length > 80) return "";
    }
    return text.trim();
  }

  function currentWeekGuildPointsFromDom(root, descendants = true) {
    if (!root) return null;
    const patterns = [
      /^本周公会点数\s*[:：]\s*([\d,]+)$/,
      /^(?:Guild Points This Week|This Week(?:'s)? Guild Points)\s*[:：]\s*([\d,]+)$/i
    ];
    const textRoot = root === window.document ? root.body || root.documentElement : root;
    const rootText = descendants ? String(textRoot?.textContent || "") : shortGuildPointText(textRoot);
    // Switching native guild tabs can insert thousands of icon/member nodes.
    // Without a possible label, no descendant can match: avoid enumerating them.
    if (!/本周公会点数|Guild\s+Points\s+This\s+Week|This\s+Week(?:'s)?\s+Guild\s+Points/i.test(rootText)) return null;
    const elements = descendants && root.querySelectorAll ? root.querySelectorAll("div, span, p") : [];
    for (const element of [root, ...elements]) {
      const text = (element === root ? rootText : shortGuildPointText(element)).replace(/\s+/g, " ").trim();
      if (!text || text.length > 80) continue;
      for (const pattern of patterns) {
        const match = text.match(pattern);
        if (!match) continue;
        const points = Number(match[1].replaceAll(",", ""));
        if (Number.isSafeInteger(points) && points >= 0) return points;
      }
    }
    return null;
  }

  function scanMarketDom() {
    marketDomScanScheduled = false;
    let changed = false;
    if (marketDomDirty && marketDomApi && typeof marketDomApi.readMarketDomSnapshot === "function") {
      const snapshot = marketDomApi.readMarketDomSnapshot(window.document);
      if (snapshot && snapshot.signature !== lastMarketDomSignature) {
        const message = marketDomApi.createMarketMessage(snapshot);
        if (message) {
          lastMarketDomSignature = snapshot.signature;
          diagnostics.domSnapshotCount = Math.min(Number.MAX_SAFE_INTEGER, diagnostics.domSnapshotCount + 1);
          keepMarketData(message, "market_dom");
          changed = true;
        }
      }
    }
    marketDomDirty = false;
    let currentWeekPoints = null;
    // Initial discovery scans once. Later mutations inspect only inserted
    // subtrees and changed text/ancestors, never every div on an unrelated click.
    for (const root of guildPointSubtrees) {
      if (root.isConnected === false) continue;
      let parent = root.parentNode;
      while (parent && !guildPointSubtrees.has(parent)) parent = parent.parentNode;
      if (parent) continue;
      currentWeekPoints = currentWeekGuildPointsFromDom(root);
      if (currentWeekPoints !== null) break;
    }
    if (currentWeekPoints === null) {
      for (const node of guildPointNodes) {
        if (node.isConnected === false) continue;
        currentWeekPoints = currentWeekGuildPointsFromDom(node, false);
        if (currentWeekPoints !== null) break;
      }
    }
    guildPointSubtrees.clear();
    guildPointNodes.clear();
    if (currentWeekPoints !== null && currentWeekPoints !== bridge.guildCurrentWeekPoints) {
      bridge.guildCurrentWeekPoints = currentWeekPoints;
      if (bridge.guildPointSummary) bridge.guildPointSummary = { ...bridge.guildPointSummary, currentWeekPoints };
      diagnostics.domSnapshotCount = Math.min(Number.MAX_SAFE_INTEGER, diagnostics.domSnapshotCount + 1);
      publishGuildPointSummaryUpdate();
      changed = true;
    }
    return changed;
  }

  function scheduleMarketDomScan() {
    if (marketDomScanScheduled) return;
    marketDomScanScheduled = true;
    const schedule = typeof window.setTimeout === "function" ? window.setTimeout.bind(window) : setTimeout;
    schedule(scanMarketDom, 40);
  }

  function isPluginOwnedNode(node) {
    for (let current = node; current; current = current.parentElement) {
      if (current.id === "mwi-credit-optimizer" || current.dataset?.mwiInternalStage === "true") return true;
      if (current === window.document.body || current === window.document.documentElement) break;
    }
    return false;
  }

  function collectDomChanges(records) {
    for (const record of records) {
      let element = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (isPluginOwnedNode(element)) continue;
      if (element?.closest?.(MARKET_DOM_SELECTOR)) marketDomDirty = true;
      // Include parents for labels and values split across adjacent spans.
      for (let depth = 0; element && depth < 3; depth += 1, element = element.parentElement) {
        if (element === window.document.body || element === window.document.documentElement) break;
        guildPointNodes.add(element);
      }
      for (const node of record.addedNodes || []) {
        if (node.nodeType !== 1 || isPluginOwnedNode(node)) continue;
        guildPointSubtrees.add(node);
        if (node.matches?.(MARKET_DOM_SELECTOR) || node.querySelector?.(MARKET_DOM_SELECTOR)) marketDomDirty = true;
      }
    }
    if (marketDomDirty || guildPointNodes.size || guildPointSubtrees.size) scheduleMarketDomScan();
  }

  function installMarketDomObserver() {
    if (marketDomObserver || !window.document) return false;
    const root = window.document.documentElement;
    const Observer = window.MutationObserver || (typeof MutationObserver === "function" ? MutationObserver : null);
    if (!root || typeof Observer !== "function") return false;
    marketDomObserver = new Observer(collectDomChanges);
    marketDomObserver.observe(root, { subtree: true, childList: true, characterData: true });
    bridge.marketDomObserverActive = true;
    diagnostics.domObserverActive = true;
    publishBridgeDiagnostics();
    guildPointSubtrees.add(window.document);
    scheduleMarketDomScan();
    return true;
  }

  if (!installMarketDomObserver() && typeof window.addEventListener === "function") {
    window.addEventListener("DOMContentLoaded", installMarketDomObserver, { once: true });
  }

  // Tampermonkey can expose unsafeWindow through an isolated-world proxy whose
  // expando assignments do not replace the game's real globals. Inject the
  // socket wrapper into MAIN_WORLD and carry only string payloads back through
  // DOM events, which are shared across the two worlds.
  function installPageSocketTap(messageEventName, readyEventName) {
    const dispatchReady = (active) => {
      window.dispatchEvent(new CustomEvent(readyEventName, { detail: active ? "1" : "0" }));
    };
    const NativeWebSocket = window.WebSocket;
    if (typeof NativeWebSocket !== "function") {
      dispatchReady(false);
      return;
    }
    if (NativeWebSocket.__mwiGuildCreditBridge === true) {
      dispatchReady(true);
      return;
    }
    const instrumentedSockets = new WeakSet();
    const isOfficialSocket = (value) => {
      try {
        const url = new URL(String(value || ""));
        return url.protocol === "wss:" && /^api(?:-test)?\.milkywayidle(?:cn)?\.com$/i.test(url.hostname);
      } catch (_) {
        return false;
      }
    };
    const instrumentSocket = (socket) => {
      if (
        !socket ||
        !isOfficialSocket(socket.url) ||
        typeof socket.addEventListener !== "function" ||
        instrumentedSockets.has(socket)
      ) {
        return socket;
      }
      instrumentedSockets.add(socket);
      socket.addEventListener("message", (event) => {
        if (typeof event.data !== "string") return;
        window.dispatchEvent(new CustomEvent(messageEventName, { detail: event.data }));
      });
      return socket;
    };
    function ObservedWebSocket(...args) {
      return instrumentSocket(new NativeWebSocket(...args));
    }
    ObservedWebSocket.prototype = NativeWebSocket.prototype;
    try {
      Object.setPrototypeOf(ObservedWebSocket, NativeWebSocket);
    } catch (_) {
      // Static WebSocket constants are copied below when inheritance is blocked.
    }
    for (const constant of ["CONNECTING", "OPEN", "CLOSING", "CLOSED"]) {
      if (constant in ObservedWebSocket) continue;
      try {
        Object.defineProperty(ObservedWebSocket, constant, {
          configurable: true,
          enumerable: true,
          value: NativeWebSocket[constant]
        });
      } catch (_) {
        // Missing constants do not affect socket construction or observation.
      }
    }
    Object.defineProperty(ObservedWebSocket, "__mwiGuildCreditBridge", { value: true });
    try {
      window.WebSocket = ObservedWebSocket;
      dispatchReady(window.WebSocket === ObservedWebSocket);
    } catch (_) {
      dispatchReady(false);
    }
  }

  let pageSocketTapInstalled = false;
  if (typeof window.addEventListener === "function") {
    window.addEventListener(SOCKET_MESSAGE_EVENT, (event) => {
      keepSocketMessage(event && event.detail);
    });
    window.addEventListener(
      SOCKET_READY_EVENT,
      (event) => {
        pageSocketTapInstalled = Boolean(event && event.detail === "1");
        diagnostics.injectionReady = pageSocketTapInstalled;
        diagnostics.installMode = pageSocketTapInstalled ? "gm_add_element_main_world" : "gm_add_element_rejected";
        diagnostics.observerActive = pageSocketTapInstalled;
        publishBridgeDiagnostics();
      },
      { once: true }
    );
  }
  if (typeof GM_addElement === "function" && !loaderBridge) {
    diagnostics.injectionAttempted = true;
    diagnostics.installMode = "gm_add_element_pending";
    publishBridgeDiagnostics();
    try {
      const source = `;(${installPageSocketTap.toString()})(${JSON.stringify(SOCKET_MESSAGE_EVENT)},${JSON.stringify(SOCKET_READY_EVENT)});`;
      const injected = GM_addElement("script", { textContent: source });
      if (injected && typeof injected.remove === "function") injected.remove();
    } catch (error) {
      diagnostics.installMode = "gm_add_element_error";
      diagnostics.injectionError = String((error && error.message) || error || "unknown");
      publishBridgeDiagnostics();
      // Fall back to unsafeWindow for userscript managers without GM_addElement.
    }
  }
  if (pageSocketTapInstalled) {
    bridge.marketObserverActive = true;
    diagnostics.observerActive = true;
    publishBridgeDiagnostics();
    return;
  }

  const NativeWebSocket = page.WebSocket;
  const adoptLoader =
    NativeWebSocket?.__mwiGuildCreditBridge && loaderBridge === bridge && !bridge.runtimeSocketObserverActive;
  if (!NativeWebSocket || (NativeWebSocket.__mwiGuildCreditBridge && !adoptLoader)) {
    diagnostics.installMode = NativeWebSocket ? "existing_wrapper" : "websocket_unavailable";
    diagnostics.observerActive = Boolean(NativeWebSocket && NativeWebSocket.__mwiGuildCreditBridge);
    publishBridgeDiagnostics();
    return;
  }
  const instrumentedSockets = new WeakSet();

  function instrumentSocket(socket) {
    if (
      !socket ||
      !isGameWebSocketUrl(socket.url) ||
      typeof socket.addEventListener !== "function" ||
      instrumentedSockets.has(socket)
    ) {
      return socket;
    }
    instrumentedSockets.add(socket);
    socket.addEventListener("message", (event) => {
      // The loader's earlier listener already puts this frame in the buffer.
      keepSocketMessage(event.data, !adoptLoader);
    });
    return socket;
  }

  function ObservedWebSocket(...args) {
    return instrumentSocket(new NativeWebSocket(...args));
  }
  ObservedWebSocket.prototype = NativeWebSocket.prototype;
  Object.setPrototypeOf(ObservedWebSocket, NativeWebSocket);
  ObservedWebSocket.__mwiGuildCreditBridge = true;
  page.WebSocket = ObservedWebSocket;
  bridge.runtimeSocketObserverActive = true;
  if (adoptLoader) {
    for (const socket of bridge.sockets) instrumentSocket(socket);
    for (const message of bridge.messages.slice()) keepSocketMessage(message, false);
  }
  bridge.marketObserverActive = true;
  diagnostics.installMode = adoptLoader
    ? "development_loader_handoff"
    : page === window
      ? "direct_main_world"
      : "unsafe_window_fallback";
  diagnostics.injectionReady = page.WebSocket === ObservedWebSocket;
  diagnostics.observerActive = true;
  publishBridgeDiagnostics();
})();
