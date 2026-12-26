(function () {
  "use strict";
  const runtimeRoot = typeof globalThis !== "undefined" ? globalThis : window;
  const readGlobal = (name) => runtimeRoot[name] || window[name];
  const core = readGlobal("MwiGuildCreditCore");
  const marketDataApi = readGlobal("MwiGuildCreditMarketData");
  const itemNameCatalogApi = readGlobal("MwiGuildCreditItemNameCatalog");
  const releaseInfoApi = readGlobal("MwiGuildCreditReleaseInfo");
  const localizationApi = readGlobal("MwiGuildCreditLocalization");
  const buildingDataApi = readGlobal("MwiGuildBuildingData");
  const shrineGuideApi = readGlobal("MwiGuildCreditShrineGuide");
  const actionStepperApi = readGlobal("MwiGuildActionStepper");
  const configApi = readGlobal("MwiGuildCreditConfig");
  const storageApi = readGlobal("MwiGuildCreditStorage");
  const schedulerApi = readGlobal("MwiGuildCreditScheduler");
  const gameStateApi = readGlobal("MwiGuildCreditGameState");
  const gameDataApi = readGlobal("MwiGuildCreditGameData");
  const domApi = readGlobal("MwiGuildCreditDom");
  const sidebarIntegrationApi = readGlobal("MwiGuildCreditSidebarIntegration");
  const sortableApi = readGlobal("MwiGuildCreditSortable");
  const stylesApi = readGlobal("MwiGuildCreditStyles");
  const constructionViewApi = readGlobal("MwiGuildCreditConstructionView");
  const upgradeViewApi = readGlobal("MwiGuildCreditUpgradeView");
  const settingsViewApi = readGlobal("MwiGuildCreditSettingsView");
  const storageTransferViewApi = readGlobal("MwiGuildStorageTransferView");
  const shrineGuideUiApi = readGlobal("MwiGuildCreditShrineGuideUi");
  const exchangeAdvisorApi = readGlobal("MwiGuildCreditExchangeAdvisor");
  const panelShellApi = readGlobal("MwiGuildCreditPanelShell");
  const trialHistoryApi = readGlobal("MwiGuildTrialHistory");
  const trialHistoryViewApi = readGlobal("MwiGuildTrialHistoryView");
  const creditViewApi = readGlobal("MwiGuildCreditCreditView");
  if (
    !core ||
    !marketDataApi ||
    !itemNameCatalogApi ||
    !releaseInfoApi ||
    !localizationApi ||
    !buildingDataApi ||
    !shrineGuideApi ||
    !actionStepperApi ||
    !configApi ||
    !storageApi ||
    !schedulerApi ||
    !gameStateApi ||
    !gameDataApi ||
    !domApi ||
    !sidebarIntegrationApi ||
    !sortableApi ||
    !stylesApi ||
    !constructionViewApi ||
    !upgradeViewApi ||
    !settingsViewApi ||
    !storageTransferViewApi ||
    !shrineGuideUiApi ||
    !exchangeAdvisorApi ||
    !panelShellApi ||
    !creditViewApi ||
    !trialHistoryApi ||
    !trialHistoryViewApi
  )
    return;
  const pageWindow = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
  const PLUGIN_VERSION = String(readGlobal("MwiGuildCreditVersion") || "0.0.0");
  const {
    UPDATE_SOURCES,
    FALLBACK_INSTALL_URL,
    UPDATE_CHECK_TIMEOUT_MS,
    SHOW_ALL_CREDIT_TOKEN_TOGGLE,
    PRICE_REFERENCES,
    GUILD_TOKEN_BUDGET_SNAP_PERCENTAGES,
    GUILD_TOKEN_BUDGET_SNAP_THRESHOLD_PERCENTAGE,
    RENDERED_MARKUP_PROPERTY,
    PANEL_VIEWS,
    DEFAULT_PANEL_ORDER,
    CREDIT_TYPES,
    GUILD_TOKEN_CREDIT_CONVERSIONS,
    SELLER_TAX_RATE,
    GUILD_SHRINE_NAME_KEYS
  } = configApi;
  const pluginStorage = storageApi.createPluginStorage({
    storage: pageWindow.localStorage,
    location: pageWindow.location,
    config: configApi,
    buildingDataApi,
    marketDataApi,
    trialHistoryApi
  });
  const savedUiState = pluginStorage.loadSavedPluginUiState();
  const savedBuildingPlannerState = pluginStorage.loadSavedGuildBuildingPlannerState();
  const savedMarketState = pluginStorage.loadSavedLiveMarketData();
  const savedMarketSnapshot = pluginStorage.loadSavedMarketSnapshot();
  const savedMarketplaceRequestState = pluginStorage.loadMarketplaceRequestState();
  const itemNameCatalog = itemNameCatalogApi.createItemNameCatalog({
    pageWindow,
    document,
    storage: pageWindow.localStorage,
    version: PLUGIN_VERSION
  });
  const updateChecker = releaseInfoApi.createVersionChecker({
    fetchImpl: pageWindow.fetch && pageWindow.fetch.bind(pageWindow),
    sources: UPDATE_SOURCES,
    timeoutMs: UPDATE_CHECK_TIMEOUT_MS,
    setTimeout: pageWindow.setTimeout && pageWindow.setTimeout.bind(pageWindow),
    clearTimeout: pageWindow.clearTimeout && pageWindow.clearTimeout.bind(pageWindow),
    AbortController: pageWindow.AbortController
  });
  const state = {
    itemDetails: null,
    conversionCache: new Map(),
    guildBuffDetails: null,
    guildBuffLevels: null,
    ...storageApi.guildPointStateFromSnapshot(savedBuildingPlannerState.guildPointSnapshot),
    guildStatus: "unknown",
    guildId: "",
    guildName: "",
    guildContextBridgeRevision: 0,
    loadedPlannerGuildId: pluginStorage.savedGuildBuildingPlannerGuildId(),
    guildPointSummaryBridgeRevision: 0,
    ...savedBuildingPlannerState.guildPointSettings,
    guildShrineLevels: null,
    guildShrineDetails: null,
    characterItems: null,
    characterItemMarks: null,
    characterItemsBridgeRevision: 0,
    characterItemMarksBridgeRevision: 0,
    guildBuffLevelsBridgeRevision: 0,
    detectedGameLocale: null,
    panelLocale: null,
    upgradePlans: savedUiState.upgradePlans.map((plan, index) => ({ id: `plan-${index + 1}`, ...plan })),
    nextUpgradePlanId: savedUiState.upgradePlans.length + 1,
    upgradePresetNotice: "",
    guildTokenCreditHrids: new Set(savedUiState.guildTokenCreditHrids),
    autoGuildTokenBudget: savedUiState.autoGuildTokenBudget,
    shrineGuideEnabled: savedUiState.shrineGuideEnabled,
    maxConversionItemUnitPrice: savedUiState.maxConversionItemUnitPrice,
    guildShrineAutofillExcludedBuffHrids: new Set(savedUiState.guildShrineAutofillExcludedBuffHrids),
    showConstructionView: savedUiState.showConstructionView,
    showTrialHistoryView: savedUiState.showTrialHistoryView,
    sidebarDisplayName: savedUiState.sidebarDisplayName,
    settingsOpen: savedUiState.settingsOpen,
    openHelpTopics: savedUiState.openHelpTopics,
    shrineGuideContext: null,
    shrineGuideModel: null,
    shrineGuideFrame: null,
    shrineGuideObserver: null,
    shrineGuideObservedNodes: new Set(),
    shrineGuideDocumentListenersInstalled: false,
    shrineGuideDocumentHandlers: null,
    snapshot: savedMarketSnapshot.snapshot,
    snapshotTimestamp: marketDataApi.normalizeMarketTimestamp(savedMarketSnapshot.snapshot?.timestamp),
    snapshotFetchedAt: savedMarketSnapshot.fetchedAt,
    marketSnapshotForbiddenUntilByOrigin: savedMarketplaceRequestState.forbiddenUntilByOrigin,
    marketSnapshotFallbackActive: false,
    marketSnapshotCandidateSignature: "",
    marketSnapshotCandidateTimestamp: 0,
    marketSnapshotCandidateConfirmations: 0,
    marketLiveData: savedMarketState.liveData,
    marketLiveRevision: savedMarketState.revision,
    marketBridgeRevision: 0,
    marketUpdateSignatures: Object.create(null),
    priceReference: pluginStorage.loadPriceReference(),
    targetCredit: savedUiState.targetCredit,
    activeView: savedUiState.activeView,
    panelOrder: savedUiState.panelOrder,
    panel: null,
    creditTab: null,
    refreshTimer: null,
    refreshInFlight: false,
    refreshQueued: false,
    collapsedCreditSections: new Set(savedUiState.collapsedCreditSections),
    guildTokenValuesCollapsed: savedUiState.guildTokenValuesCollapsed,
    guildTokenValuesUpgradeCollapsed: savedUiState.guildTokenValuesUpgradeCollapsed,
    upgradeRefreshId: 0,
    exchangeAdvisorUi: null,
    exchangeAdvisorRootObserver: null,
    exchangeAdvisorModalObserver: null,
    exchangeAdvisorObservedModal: null,
    exchangeAdvisorListenersInstalled: false,
    exchangeAdvisorRepositionHandler: null,
    exchangeAdvisorLoadInFlight: false,
    exchangeAdvisorSnapshotFailed: false
  };
  state.guildBuildingLevels = null;
  state.guildBuildingLevelsComplete = false;
  state.guildBuildingDetails = null;
  state.buildingPlans = savedBuildingPlannerState.plans.map((plan, index) => ({
    id: `building-plan-${index + 1}`,
    ...plan
  }));
  state.nextBuildingPlanId = state.buildingPlans.length + 1;
  state.manualGuildPoints = savedBuildingPlannerState.manualGuildPoints;
  state.guildPointHistory = savedBuildingPlannerState.guildPointHistory;
  state.buildingCategory = savedBuildingPlannerState.category;
  state.buildingSearch = savedBuildingPlannerState.search;
  state.constructionUi = savedBuildingPlannerState.constructionUi;
  state.buildingPlanNotice = "";
  let guildBuildingSpriteHref = "";
  let guildBuildingSpriteLoadPromise = null;
  let itemSpriteBaseHrefCache = "";
  const gameState = gameStateApi.createGameStateAdapter(state);
  const { guildShrineLevelRecordKey } = gameStateApi;
  const {
    resetGuildState,
    applyGuildPointSnapshot,
    setGuildContext,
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
    setGuildWeekStartAtFrom
  } = gameState;
  const updateRenderedMarkup = (element, markup) =>
    domApi.updateRenderedMarkup(element, markup, RENDERED_MARKUP_PROPERTY);
  const escapeHtml = domApi.escapeHtml;
  const itemHridFromIcon = domApi.itemHridFromIcon;
  const enhancementLevelFromIcon = domApi.enhancementLevelFromIcon;
  const isPanelVisible = () =>
    Boolean(state.panel && state.panel.isConnected && !state.panel.hidden && !document.hidden);
  const marketStorageTask = schedulerApi.createDebouncedTask({
    task: () => pluginStorage.persistLiveMarketData(state.marketLiveData, state.marketLiveRevision),
    delay: 250,
    maxWait: 2000,
    setTimer: window.setTimeout.bind(window),
    clearTimer: window.clearTimeout.bind(window)
  });
  const guildTokenBudgetRefreshTask = schedulerApi.createDebouncedTask({
    task: (panel) => refreshGuildUpgrade(panel),
    delay: 80,
    setTimer: window.setTimeout.bind(window),
    clearTimer: window.clearTimeout.bind(window)
  });
  const marketDataRefreshTask = schedulerApi.createDebouncedTask({
    task: () => {
      if (isPanelVisible()) {
        if (state.panel.dataset.activeView === "upgrade") refreshGuildUpgrade(state.panel);
        else refreshPanel(state.panel);
      }
      scheduleGuildExchangeAdvisor(true);
    },
    delay: 120,
    setTimer: window.setTimeout.bind(window),
    clearTimer: window.clearTimeout.bind(window)
  });
  const inventoryDataRefreshTask = schedulerApi.createDebouncedTask({
    task: () => {
      if (isPanelVisible() && state.panel.dataset.activeView === "upgrade") {
        refreshGuildUpgrade(state.panel);
      }
      scheduleGuildExchangeAdvisor(true);
      scheduleShrineGuide();
    },
    delay: 120,
    setTimer: window.setTimeout.bind(window),
    clearTimer: window.clearTimeout.bind(window)
  });
  const guildDataRefreshTask = schedulerApi.createDebouncedTask({
    task: () => {
      if (state.guildStatus !== "none") {
        constructionView.syncGuildPointHistory();
        persistGuildBuildingPlannerState();
      }
      if (isPanelVisible()) {
        if (state.panel.dataset.activeView === "upgrade") refreshGuildUpgrade(state.panel);
        else if (state.panel.dataset.activeView === "construction") refreshGuildConstruction(state.panel);
        else if (state.panel.dataset.activeView === "trials") refreshTrialHistory(state.panel);
        else scheduleShrineGuide();
        if (state.settingsOpen) refreshSettings(state.panel);
      } else {
        scheduleShrineGuide();
      }
    },
    delay: 120,
    setTimer: window.setTimeout.bind(window),
    clearTimer: window.clearTimeout.bind(window)
  });
  const requestAdvisorFrame =
    typeof window.requestAnimationFrame === "function"
      ? window.requestAnimationFrame.bind(window)
      : (handler) => window.setTimeout(handler, 0);
  const cancelAdvisorFrame =
    typeof window.cancelAnimationFrame === "function"
      ? window.cancelAnimationFrame.bind(window)
      : window.clearTimeout.bind(window);
  const exchangeAdvisorFrameTask = schedulerApi.createFrameTask({
    task: (forceRender) => refreshGuildExchangeAdvisor(Boolean(forceRender)),
    requestFrame: requestAdvisorFrame,
    cancelFrame: cancelAdvisorFrame,
    merge: (current, next) => Boolean(current || next)
  });

  function normalizePanelView(view) {
    return storageApi.normalizePanelView(view, PANEL_VIEWS);
  }
  function persistGuildBuildingPlannerState() {
    const saved = pluginStorage.persistGuildBuildingPlannerState(state);
    state.guildPointForecastSaveFailed = !saved;
    return saved;
  }
  function persistPluginUiState() {
    return pluginStorage.persistPluginUiState(state);
  }
  function persistLiveMarketData() {
    marketStorageTask.schedule();
  }
  function setPriceReference(reference) {
    if (!PRICE_REFERENCES[reference]) return;
    state.priceReference = reference;
    pluginStorage.persistPriceReference(reference);
  }

  const CREDIT_TYPE_SET = new Set(CREDIT_TYPES.map(([hrid]) => hrid));
  let cachedUiLocale = null;
  let cachedUiLocalizer = null;

  function ui() {
    const locale = currentGameLocale();
    if (locale !== cachedUiLocale || !cachedUiLocalizer) {
      cachedUiLocale = locale;
      cachedUiLocalizer = localizationApi.createLocalizer(locale);
    }
    return cachedUiLocalizer;
  }
  function t(key, values) {
    return ui().t(key, values);
  }
  function itemQuantity(value) {
    return ui().quantity("itemQuantity", value);
  }
  function creditQuantity(value) {
    return ui().quantity("creditQuantity", value);
  }
  function priceReference(reference) {
    const suffix = reference === "b" ? "B" : "A";
    return { label: t(`priceReference${suffix}`), title: t(`priceReference${suffix}Title`) };
  }

  function simpleItemName(itemHrid) {
    return String(itemHrid || t("unknownItem"))
      .split("/")
      .pop()
      .replaceAll("_", " ");
  }

  function titleCase(value) {
    return String(value || "").replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function currentGameLocale() {
    const detected = localizationApi.supportedLocale(state.detectedGameLocale);
    if (detected) return detected;
    const candidates = [];
    try {
      const i18nCandidates = [
        pageWindow.i18next && pageWindow.i18next.resolvedLanguage,
        pageWindow.i18next && pageWindow.i18next.language,
        pageWindow.i18n && pageWindow.i18n.resolvedLanguage,
        pageWindow.i18n && pageWindow.i18n.language
      ];
      for (const candidate of i18nCandidates) {
        const supported = localizationApi.supportedLocale(candidate);
        if (supported) return supported;
      }
      candidates.push(pageWindow.localStorage && pageWindow.localStorage.getItem("i18nextLng"));
    } catch (_) {}
    candidates.push(document.documentElement?.lang);
    return localizationApi.resolveLocaleCandidates(candidates, "zh-CN");
  }

  function refreshOfficialItemNameCatalog(force, requiredItemHrids) {
    return itemNameCatalog.refreshIfDue({
      force: force === true,
      requiredItemHrids: Array.isArray(requiredItemHrids) ? requiredItemHrids : []
    }).changed;
  }

  // This is the sole item-name resolver used by the UI. Official game names
  // remain authoritative; stable guild currencies have a bundled localized
  // fallback for environments where the game's i18n catalog is unavailable.
  function resolveItemName(itemHrid, englishFallback) {
    const localizer = ui();
    if (localizer.locale === "zh-CN") refreshOfficialItemNameCatalog(false, [itemHrid]);
    return itemNameCatalog.resolveItemName({
      itemHrid,
      englishFallback: localizer.itemName(itemHrid) || englishFallback,
      locale: localizer.locale
    });
  }

  let constructionView = null;

  function handleGuildContextChanged(change) {
    if (!change || !change.changed) return;
    if (change.status === "none") {
      pluginStorage.archivePrimaryGuildBuildingPlanner(change.previousGuildId || state.loadedPlannerGuildId);
      if (constructionView) {
        constructionView.applyGuildPlannerState({
          plans: [],
          manualGuildPoints: null,
          guildPointSettings: {
            guildPointForecastStartAt: configApi.GUILD_TRIAL_FIRST_START_AT,
            guildPointPlanningWeeks: 0
          },
          category: "all",
          search: "",
          constructionUi: storageApi.normalizeConstructionUi(null),
          guildPointHistory: storageApi.normalizeGuildPointHistory(null),
          guildPointSnapshot: null
        });
      }
      state.loadedPlannerGuildId = "";
      return;
    }
    if (change.status === "member" && change.guildId) {
      if (state.loadedPlannerGuildId !== change.guildId) {
        if (state.loadedPlannerGuildId) {
          pluginStorage.archivePrimaryGuildBuildingPlanner(state.loadedPlannerGuildId);
        }
        const loaded = pluginStorage.loadSavedGuildBuildingPlannerState(change.guildId);
        if (constructionView) constructionView.applyGuildPlannerState(loaded);
        if (
          !state.guildPointSummary &&
          loaded.guildPointSnapshot &&
          (!loaded.guildPointSnapshot.guildId || loaded.guildPointSnapshot.guildId === change.guildId)
        ) {
          applyGuildPointSnapshot(storageApi.guildPointStateFromSnapshot(loaded.guildPointSnapshot));
        }
        state.loadedPlannerGuildId = change.guildId;
      } else if (
        state.guildPointSummaryCached &&
        state.guildPointSummary?.guildId &&
        state.guildPointSummary.guildId !== change.guildId
      ) {
        applyGuildPointSnapshot(storageApi.guildPointStateFromSnapshot(null));
      }
    }
  }

  // The game persists initClientData with LZString.compressToUTF16. Reading it
  // avoids depending on the timing of the one-time WebSocket initialization.
  const gameData = gameDataApi.createGameData({
    state,
    pageWindow,
    document,
    marketDataApi,
    core,
    resetGuildState,
    setGuildContext,
    onGuildContextChanged: handleGuildContextChanged,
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
    persistLiveMarketData,
    pluginStorage,
    config: configApi,
    scheduleMarketDataRefresh,
    scheduleInventoryDataRefresh,
    scheduleGuildDataRefresh,
    resolveItemName,
    CREDIT_TYPES,
    fetchImpl: pageWindow.fetch && pageWindow.fetch.bind(pageWindow)
  });
  const {
    hydrateLocalInitData,
    extractItemDetailsFromReact,
    hydrateBridgeData,
    loadSnapshot,
    snapshotOrderBook,
    snapshotPrice,
    snapshotImmediateSellPrice,
    allConversions,
    creditConversionGroups
  } = gameData;

  function itemSpriteHref(itemHrid) {
    if (!itemSpriteBaseHrefCache) {
      const spriteUse = document.querySelector('use[href*="items_sprite"]');
      const href = spriteUse && spriteUse.getAttribute("href");
      if (!href || !href.includes("#")) return "";
      itemSpriteBaseHrefCache = href.slice(0, href.indexOf("#"));
    }
    return `${itemSpriteBaseHrefCache}#${String(itemHrid || "")
      .split("/")
      .pop()}`;
  }

  function iconMarkup(itemHrid, label) {
    const href = itemSpriteHref(itemHrid);
    const icon = href
      ? `<svg class="mwi-item-icon" role="img" aria-label="${escapeHtml(label)}"><use href="${escapeHtml(href)}"></use></svg>`
      : '<span class="mwi-item-icon mwi-item-icon-fallback" aria-hidden="true"></span>';
    if (!CREDIT_TYPE_SET.has(itemHrid)) return icon;
    const action = t("openGuildCreditExchange", { credit: label });
    return `<button class="mwi-credit-icon-link" data-role="guild-credit-link" data-credit-hrid="${escapeHtml(itemHrid)}" type="button" title="${escapeHtml(action)}" aria-label="${escapeHtml(action)}">${icon}</button>`;
  }

  let guildCreditNavigationRequest = 0;
  async function openGuildCreditExchange(itemHrid) {
    if (!CREDIT_TYPE_SET.has(itemHrid)) return;
    const request = ++guildCreditNavigationRequest;
    const status = state.panel?.querySelector('[data-role="credit-navigation-status"]');
    if (status) status.hidden = true;
    let opened = false;
    try {
      opened = await window.__mwiGuildCreditBridge?.openGuildCreditExchange?.(itemHrid);
    } catch (_) {
      // A changed or not-yet-mounted game UI must leave the player's plan intact.
    }
    if (request !== guildCreditNavigationRequest || opened || !status?.isConnected) return;
    status.textContent = t("guildCreditExchangeUnavailable");
    status.hidden = false;
  }

  function guildBuildingSpriteBaseHref() {
    if (guildBuildingSpriteHref) return guildBuildingSpriteHref;
    const discovered = domApi.findSpriteBaseHref(document, "misc_sprite");
    if (discovered) {
      guildBuildingSpriteHref = discovered;
      return guildBuildingSpriteHref;
    }
    void loadGuildBuildingSpriteBaseHref();
    return "";
  }

  function loadGuildBuildingSpriteBaseHref() {
    if (guildBuildingSpriteHref) return Promise.resolve(guildBuildingSpriteHref);
    if (guildBuildingSpriteLoadPromise) return guildBuildingSpriteLoadPromise;
    const fetchImpl = pageWindow.fetch && pageWindow.fetch.bind(pageWindow);
    if (!fetchImpl || !pageWindow.location || !pageWindow.location.origin) return Promise.resolve("");
    const manifestUrl = new URL("/asset-manifest.json", pageWindow.location.origin).href;
    guildBuildingSpriteLoadPromise = fetchImpl(manifestUrl, { cache: "force-cache" })
      .then((response) => {
        if (!response || !response.ok) throw new Error("asset manifest unavailable");
        return response.json();
      })
      .then((manifest) => {
        const reference = domApi.spriteBaseFromAssetManifest(manifest, "misc_sprite");
        if (!reference) throw new Error("misc sprite unavailable");
        guildBuildingSpriteHref = new URL(reference, pageWindow.location.origin).href;
        if (isPanelVisible()) {
          if (state.panel.dataset.activeView === "construction") refreshGuildConstruction(state.panel);
          if (state.settingsOpen) refreshSettings(state.panel);
          if (state.panel.dataset.activeView === "upgrade") refreshGuildUpgrade(state.panel);
        }
        return guildBuildingSpriteHref;
      })
      .catch(() => "");
    return guildBuildingSpriteLoadPromise;
  }

  function guildBuildingIconMarkup(definition, spriteBaseHref) {
    const symbolId = definition && (definition.iconSymbolId || buildingDataApi.iconSymbolId(definition.hrid));
    if (!spriteBaseHref || !symbolId)
      return '<span class="mwi-building-icon mwi-building-icon-fallback" aria-hidden="true"><svg viewBox="0 0 50 50" focusable="false"><path d="M7 43V20l18-12 18 12v23H7Z"></path><path d="M17 43V28h16v15M4 43h42"></path></svg></span>';
    const href = `${spriteBaseHref}#${symbolId}`;
    return `<span class="mwi-building-icon" data-icon-source="game"><svg aria-hidden="true" focusable="false" viewBox="0 0 50 50" width="100%" height="100%"><use href="${escapeHtml(href)}" width="50" height="50"></use></svg></span>`;
  }

  function marketItemIconMarkup(itemHrid, label, className = "", purchaseQuantity = null) {
    if (CREDIT_TYPE_SET.has(itemHrid)) return iconMarkup(itemHrid, label);
    const marketLabel = t("marketItem", { item: label });
    return `<button class="mwi-market-item-link ${escapeHtml(className)}" data-role="market-item-link" data-item-hrid="${escapeHtml(itemHrid)}" data-item-name="${escapeHtml(label)}" data-purchase-quantity="${Number.isSafeInteger(purchaseQuantity) && purchaseQuantity > 0 ? purchaseQuantity : ""}" type="button" title="${escapeHtml(marketLabel)}" aria-label="${escapeHtml(marketLabel)}">${iconMarkup(itemHrid, label)}</button>`;
  }

  function marketplaceSearchInput() {
    return (
      Array.from(document.querySelectorAll("input")).find((input) => {
        if (input.closest("#mwi-credit-optimizer")) return false;
        const text =
          `${input.getAttribute("placeholder") || ""} ${input.getAttribute("aria-label") || ""}`.toLowerCase();
        return text.includes("物品搜索") || text.includes("search") || text.includes("item");
      }) || null
    );
  }

  let marketplaceFallbackTimer = null;
  function cancelMarketplaceFallback() {
    if (marketplaceFallbackTimer !== null) {
      window.clearTimeout(marketplaceFallbackTimer);
      marketplaceFallbackTimer = null;
    }
  }

  function openMarketplaceFallback(itemHrid, itemName) {
    cancelMarketplaceFallback();
    const searchText = resolveItemName(itemHrid, itemName);
    const navigate = Array.from(document.querySelectorAll("button,[role='button'],a,div")).find((element) => {
      if (element.closest("#mwi-credit-optimizer")) return false;
      return ["市场", "Marketplace", "Market"].includes(String(element.textContent || "").trim());
    });
    if (navigate) navigate.click();
    let attempts = 0;
    const search = () => {
      marketplaceFallbackTimer = null;
      const input = marketplaceSearchInput();
      if (!input && attempts++ < 20) {
        marketplaceFallbackTimer = window.setTimeout(search, 80);
        return;
      }
      if (!input) return;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
      if (setter && setter.set) setter.set.call(input, searchText);
      else input.value = searchText;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      input.focus();
    };
    marketplaceFallbackTimer = window.setTimeout(search, navigate ? 80 : 0);
  }

  function openMarketplaceForItem(itemHrid, itemName, purchaseQuantity) {
    cancelMarketplaceFallback();
    const bridge = window.__mwiGuildCreditBridge;
    bridge?.cancelPurchasePrefill?.();
    try {
      // Our recommendation rows are unenhanced materials. Mirror the native
      // inventory action by explicitly using level 0 instead of leaving the
      // market order-book selection undefined.
      if (bridge && typeof bridge.goToMarketplace === "function" && bridge.goToMarketplace(itemHrid, 0)) {
        bridge.armPurchasePrefill?.(itemHrid, Number(purchaseQuantity));
        return;
      }
    } catch (_) {
      // Fall through to the compatibility path if the game changes its React internals.
    }
    openMarketplaceFallback(itemHrid, itemName);
  }

  function formatNumber(value, digits) {
    if (value === null || value === undefined || !Number.isFinite(value)) return "-";
    return ui().number(value, digits);
  }

  let cachedPluginUpdatePromise = null;
  async function checkPluginUpdate(panel) {
    const status = panel.querySelector('[data-role="version-status"]');
    if (!status) return;
    if (!cachedPluginUpdatePromise) {
      status.textContent = t("updateChecking", { current: PLUGIN_VERSION });
      cachedPluginUpdatePromise = updateChecker.latestRelease().then(
        (release) => ({ ok: true, release }),
        () => ({ ok: false })
      );
    }
    const result = await cachedPluginUpdatePromise;
    if (!status.isConnected) return;
    if (result.ok) {
      const { latestVersion, installUrl } = result.release;
      if (core.compareVersions(PLUGIN_VERSION, latestVersion) < 0) {
        status.classList.add("mwi-update-available");
        status.replaceChildren(t("updateAvailable", { current: PLUGIN_VERSION, latest: latestVersion }));
        const updateLink = document.createElement("a");
        updateLink.className = "mwi-update-link";
        updateLink.href = installUrl;
        updateLink.target = "_blank";
        updateLink.rel = "noopener noreferrer";
        updateLink.textContent = t("updateNow");
        status.append(" · ", updateLink);
      } else {
        status.classList.remove("mwi-update-available");
        status.textContent = t("updateLatest", { current: PLUGIN_VERSION, latest: latestVersion });
      }
    } else {
      status.classList.remove("mwi-update-available");
      status.textContent = t("updateUnavailable", { current: PLUGIN_VERSION });
    }
  }

  const upgradeView = upgradeViewApi.createUpgradeView({
    refreshGuildTokenValuesCopy: (panel) => creditView.refreshGuildTokenValuesCopy(panel),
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
    scheduleShrineGuide: (...args) => scheduleShrineGuide(...args),
    scheduleGuildExchangeAdvisor: (...args) => scheduleGuildExchangeAdvisor(...args),
    guildTokenBudgetRefreshTask
  });
  const {
    guildBuffEntries,
    guildBuffLabel,
    itemNameForMaterial,
    currentGuildBuffLevel,
    shrineLevelValue,
    shrineIdentityValues,
    applyGuildShrineTargets,
    addGuildUpgradePlan,
    clearGuildUpgradePlans,
    removeGuildUpgradePlan,
    guildTokenCreditSelectionState,
    updateGuildTokenCreditPlanButton,
    renderGuildTokenCreditPlanToggle,
    renderGuildTokenBudgetControl,
    setGuildTokenBudget,
    refreshGuildUpgrade
  } = upgradeView;

  let disposeUpgradePlanning = null;
  const upgradePlanningApi = readGlobal("MwiGuildUpgradePlanning");
  if (upgradePlanningApi) {
    const planningProvider = upgradePlanningApi.create({
      core,
      capture: upgradeView.captureUpgradePlanning,
      owner: () => state.planningCharacterId,
      guildId: () => (state.guildStatus === "none" ? "__none__" : String(state.guildId || "")),
      hostname: pageWindow.location.hostname,
      version: PLUGIN_VERSION
    });
    disposeUpgradePlanning = upgradePlanningApi.install(pageWindow, planningProvider);
  }

  const storageTransferView = storageTransferViewApi.create({
    document,
    pageWindow,
    storage: pageWindow.localStorage,
    version: PLUGIN_VERSION,
    t,
    escapeHtml,
    // Keep the success/reload controls reachable; persisted writes are already
    // blocked by the generation guard until this page is refreshed.
    onFinished: () => {
      stopShrineGuideObserver();
    }
  });
  const settingsView = settingsViewApi.createSettingsView({
    renderStorageTransfer: () => storageTransferView.render(),
    core,
    guildBuildingSpriteBaseHref,
    guildBuildingIconMarkup,
    state,
    t,
    ui,
    escapeHtml,
    guildBuffEntries,
    guildBuffLabel,
    updateRenderedMarkup
  });
  const { renderSettingsMarkup, refreshSettings } = settingsView;
  constructionView = constructionViewApi.createConstructionView({
    getTrialPointEstimate: () => trialHistoryView.estimateCurrentTrialPoints(),
    getTrialContext: () => window.__mwiGuildCreditBridge?.trialHistoryContext,
    state,
    buildingDataApi,
    t,
    ui,
    core,
    escapeHtml,
    formatNumber,
    titleCase,
    simpleItemName,
    shrineIdentityValues,
    shrineLevelValue,
    guildBuildingSpriteBaseHref,
    guildBuildingIconMarkup,
    updateRenderedMarkup,
    persistGuildBuildingPlannerState,
    hydrateBridgeData,
    extractItemDetailsFromReact,
    hydrateLocalInitData,
    pageWindow,
    document,
    URL,
    Blob,
    guildTrialFirstStartAt: configApi.GUILD_TRIAL_FIRST_START_AT
  });
  const {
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
    refreshGuildConstruction,
    copyGuildConstructionPlan,
    exportGuildConstructionCsv,
    exportGuildPointHistoryCsv,
    resetGuildPointHistory,
    dispose: disposeConstructionView
  } = constructionView;

  const shrineGuideUi = shrineGuideUiApi.createShrineGuideUi({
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
    actionStepperApi,
    getBridge: () => window.__mwiGuildCreditBridge,
    hydrateBridgeData,
    openMarketplaceForItem,
    refreshGuildUpgrade,
    persistPluginUiState,
    scheduleGuildExchangeAdvisor: (...args) => scheduleGuildExchangeAdvisor(...args),
    guildExchangeMutationObserver: (...args) => guildExchangeMutationObserver(...args),
    findGuildExchangeModal: (...args) => findGuildExchangeModal(...args)
  });
  const {
    scheduleShrineGuide,
    startShrineGuideObserver,
    stopShrineGuideObserver,
    setShrineGuideEnabled,
    triggerShrineStep,
    resetShrineStep,
    disposeShrineStepper
  } = shrineGuideUi;

  const trialHistoryView = trialHistoryViewApi.createTrialHistoryView({
    document,
    domApi,
    pageWindow,
    t,
    escapeHtml,
    pluginStorage,
    trialHistoryApi,
    playerViewApi: readGlobal("MwiGuildTrialPlayerView"),
    sortableApi,
    screenshotApi: readGlobal("MwiGuildTrialScreenshot"),
    profileReaderApi: readGlobal("MwiGuildProfileReader"),
    profileTooltipApi: readGlobal("MwiGuildProfileTooltip"),
    shrineEffects: readGlobal("MwiGuildShrineEffects").createFormatter({ core, t, ui }),
    guildBuffEntries,
    resolveItemName,
    getBridge: () => window.__mwiGuildCreditBridge,
    getPanel: () => state.panel,
    onRecordsChanged: () => {
      if (state.panel?.dataset.activeView === "construction") guildDataRefreshTask.schedule();
    }
  });
  const refreshTrialHistory = (panel) => trialHistoryView.refresh(panel);

  const panelShell = panelShellApi.createPanelShell({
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
    normalizeSidebarDisplayName: storageApi.normalizeSidebarDisplayName,
    checkPluginUpdate,
    refreshPanel: (...args) => refreshPanel(...args),
    refreshGuildUpgrade,
    refreshGuildConstruction,
    refreshTrialHistory,
    bindTrialHistory: (panel) => trialHistoryView.bind(panel),
    refreshGuildExchangeAdvisor: (...args) => refreshGuildExchangeAdvisor(...args),
    renderSettingsMarkup,
    refreshSettings,
    renderGuildTokenCreditPlanToggle,
    renderGuildTokenBudgetControl,
    updateGuildTokenCreditPlanButton,
    setGuildTokenBudget,
    setShrineGuideEnabled,
    triggerShrineStep,
    resetShrineStep,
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
  });
  const { createPanel, recreatePanel, dispose: disposePanelShell } = panelShell;

  const creditView = creditViewApi.createCreditView({
    state,
    window,
    t,
    escapeHtml,
    formatNumber,
    iconMarkup,
    marketItemIconMarkup,
    itemNameForMaterial,
    creditQuantity,
    itemQuantity,
    core,
    GUILD_TOKEN_CREDIT_CONVERSIONS,
    loadSnapshot,
    creditConversionGroups,
    snapshotOrderBook,
    updateRenderedMarkup,
    refreshOfficialItemNameCatalog
  });
  const { refreshPanel } = creditView;

  function scheduleMarketDataRefresh() {
    marketDataRefreshTask.schedule();
  }

  function scheduleInventoryDataRefresh() {
    inventoryDataRefreshTask.schedule();
  }
  function scheduleGuildDataRefresh() {
    guildDataRefreshTask.schedule();
  }

  const exchangeAdvisor = exchangeAdvisorApi.createExchangeAdvisor({
    state,
    document,
    window,
    pageWindow,
    stylesApi,
    CREDIT_TYPES,
    SELLER_TAX_RATE,
    t,
    escapeHtml,
    formatNumber,
    itemNameForMaterial,
    itemHridFromIcon,
    enhancementLevelFromIcon,
    itemQuantity,
    creditQuantity,
    iconMarkup,
    priceReference,
    core,
    loadSnapshot,
    snapshotOrderBook,
    snapshotImmediateSellPrice,
    snapshotPrice,
    allConversions,
    exchangeAdvisorFrameTask
  });
  const {
    findGuildExchangeModal,
    refreshGuildExchangeAdvisor,
    scheduleGuildExchangeAdvisor,
    guildExchangeMutationObserver,
    startGuildExchangeAdvisor
  } = exchangeAdvisor;

  const sidebarController = sidebarIntegrationApi.createController({
    window,
    state,
    getLocale: currentGameLocale,
    getLabel: () => state.sidebarDisplayName || t("sidebarCredit"),
    onLocale: (locale) => {
      state.detectedGameLocale = locale;
    },
    createPanel,
    recreatePanel,
    beforeRefresh: refreshOfficialItemNameCatalog,
    onRefresh: refreshActivePanel,
    onActivate: (panel) => {
      hydrateBridgeData();
      extractItemDetailsFromReact();
      hydrateLocalInitData();
      refreshActivePanel(panel);
    },
    onMount: (panel) => {
      if (state.shrineGuideEnabled) {
        startShrineGuideObserver();
        refreshGuildUpgrade(panel);
      } else {
        scheduleShrineGuide();
      }
    }
  });

  function refreshActivePanel(panel) {
    if (state.settingsOpen) refreshSettings(panel);
    if (panel.dataset.activeView === "upgrade") refreshGuildUpgrade(panel);
    else if (panel.dataset.activeView === "construction") refreshGuildConstruction(panel);
    else if (panel.dataset.activeView === "trials") refreshTrialHistory(panel);
    else refreshPanel(panel);
  }

  function exchangeModalInteractionHandler(event) {
    if (!state.exchangeAdvisorObservedModal) return;
    const target = event.target && (event.target.nodeType === 1 ? event.target : event.target.parentElement);
    if (target && target.closest && target.closest('[class*="GuildPanel_exchangeModalContent"]'))
      scheduleGuildExchangeAdvisor();
  }

  function flushMarketStorage() {
    if (document.hidden) marketStorageTask.flush();
  }

  function disposeRuntime(event) {
    marketStorageTask.flush();
    // A cached page resumes with its live runtime; dispose only on a real exit.
    if (event?.persisted) return;
    window.removeEventListener("pagehide", disposeRuntime);
    document.removeEventListener("visibilitychange", flushMarketStorage);
    cancelMarketplaceFallback();
    marketStorageTask.dispose();
    storageTransferView.dispose();
    disposeUpgradePlanning?.();
    trialHistoryView.dispose();
    disposePanelShell();
    disposeConstructionView();
    guildTokenBudgetRefreshTask.dispose();
    marketDataRefreshTask.dispose();
    window.__mwiGuildCreditBridge?.dispose?.();
    window.__mwiGuildCreditBridge?.cancelPurchasePrefill?.();
    window.__mwiGuildCreditBridge?.cancelGuildCreditNavigation?.();
    guildCreditNavigationRequest += 1;
    inventoryDataRefreshTask.dispose();
    guildDataRefreshTask.dispose();
    sidebarController.destroy();
    exchangeAdvisorFrameTask.dispose();
    window.clearTimeout(state.refreshTimer);
    disposeShrineStepper?.();
    stopShrineGuideObserver();
    if (state.exchangeAdvisorRootObserver) state.exchangeAdvisorRootObserver.disconnect();
    if (state.exchangeAdvisorModalObserver) state.exchangeAdvisorModalObserver.disconnect();
    if (state.exchangeAdvisorRepositionHandler) {
      const reposition = state.exchangeAdvisorRepositionHandler;
      window.removeEventListener("resize", reposition);
      window.removeEventListener("orientationchange", reposition);
      window.removeEventListener("scroll", reposition, true);
    }
    document.removeEventListener("input", exchangeModalInteractionHandler, true);
    document.removeEventListener("click", exchangeModalInteractionHandler, true);
  }

  trialHistoryView.start();
  hydrateBridgeData();
  extractItemDetailsFromReact();
  hydrateLocalInitData();
  document.addEventListener("input", exchangeModalInteractionHandler, true);
  document.addEventListener("click", exchangeModalInteractionHandler, true);
  window.addEventListener("pagehide", disposeRuntime);
  document.addEventListener("visibilitychange", flushMarketStorage);
  if (document.body) startGuildExchangeAdvisor();
  else document.addEventListener("DOMContentLoaded", startGuildExchangeAdvisor, { once: true });
  if (document.documentElement) sidebarController.start();
  else document.addEventListener("DOMContentLoaded", () => sidebarController.start(), { once: true });
})();
