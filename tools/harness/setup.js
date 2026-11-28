/* exported searchParams, tokenGuideAudit, surplusPlan, layoutAudit, stabilityAudit, creditAudit, marketFilterAudit, upgradeEmptyAudit, constructionAudit, constructionSnapshotAudit, trackedEditAudit, coldStartAudit, settingsAudit, localeRaceAudit, sidebarResizeAudit, sidebarStartupAudit, sidebarTabsAudit, upgradeEmptyAuditStageKey, upgradeEmptyAuditEvidenceKey, upgradeEmptyAuditStage, english, sidebarWidth, copies, i18nextListeners, initialRuntimeLocale, applyHarnessNativeCopy, resizeGutter, resizeWrapper, sidebarResizeDrag, finishSidebarResize */
const searchParams = new URLSearchParams(location.search);
const tokenGuideAudit = searchParams.get("tokenGuideAudit") === "1";
const runtimeContractsAudit = searchParams.get("runtimeContractsAudit") === "1";
const surplusPlan = searchParams.get("surplusPlan") === "1" || tokenGuideAudit || runtimeContractsAudit;
const layoutAudit = searchParams.get("layoutAudit") === "1";
const stabilityAudit = searchParams.get("stabilityAudit") === "1";
const creditAudit = searchParams.get("creditAudit") === "1";
const marketFilterAudit = searchParams.get("marketFilterAudit") === "1";
const upgradeEmptyAudit = searchParams.get("upgradeEmptyAudit") === "1";
const constructionAudit = searchParams.get("constructionAudit") === "1";
const constructionSnapshotAudit = searchParams.get("constructionSnapshotAudit") === "1";
const trackedEditAudit = searchParams.get("trackedEditAudit") === "1";
const coldStartAudit = searchParams.get("coldStartAudit") === "1";
const settingsAudit = searchParams.get("settingsAudit") === "1";
const localeRaceAudit = searchParams.get("localeRaceAudit") === "1";
const sidebarResizeAudit = searchParams.get("sidebarResizeAudit") === "1";
const sidebarStartupAudit = searchParams.get("sidebarStartupAudit") === "1";
const sidebarTabsAudit = searchParams.get("sidebarTabsAudit") === "1";
const upgradeEmptyAuditStageKey = "mwi-upgrade-empty-audit-stage-v1";
const upgradeEmptyAuditEvidenceKey = "mwi-upgrade-empty-audit-evidence-v1";
const upgradeEmptyAuditStage = upgradeEmptyAudit ? sessionStorage.getItem(upgradeEmptyAuditStageKey) : "";
if (
  layoutAudit ||
  upgradeEmptyAudit ||
  constructionAudit ||
  constructionSnapshotAudit ||
  trackedEditAudit ||
  settingsAudit
)
  document.body.dataset.layoutAudit = "true";
if (sidebarResizeAudit) document.body.dataset.sidebarResizeAudit = "true";
if (sidebarTabsAudit) document.body.dataset.sidebarTabsAudit = "true";
if (
  (surplusPlan ||
    layoutAudit ||
    creditAudit ||
    marketFilterAudit ||
    upgradeEmptyAudit ||
    constructionAudit ||
    constructionSnapshotAudit ||
    trackedEditAudit ||
    settingsAudit ||
    localeRaceAudit ||
    sidebarResizeAudit ||
    sidebarStartupAudit ||
    sidebarTabsAudit) &&
  searchParams.get("resetState") === "1" &&
  upgradeEmptyAuditStage !== "reloaded"
) {
  localStorage.removeItem("mwi-guild-credit-ui-state-v1");
  localStorage.removeItem(`mwi-guild-building-planner-v1:${location.hostname}:default`);
}
if (upgradeEmptyAudit && searchParams.get("resetState") === "1" && upgradeEmptyAuditStage !== "reloaded") {
  localStorage.setItem(
    "mwi-guild-credit-ui-state-v1",
    JSON.stringify({
      activeView: "upgrade",
      panelOrder: ["upgrade", "credit", "construction"],
      upgradePlans: [{ guildBuffHrid: "/guild_buffs/tempo_life", startLevel: 0, targetLevel: 1 }]
    })
  );
}
if ((constructionAudit || constructionSnapshotAudit) && searchParams.get("resetState") === "1") {
  const currentWeekStart =
    Date.parse("2026-07-10T00:00:00Z") +
    Math.floor((Date.now() - Date.parse("2026-07-10T00:00:00Z")) / 604800000) * 604800000;
  localStorage.setItem(
    `mwi-guild-building-planner-v1:${location.hostname}:default`,
    JSON.stringify({
      schemaVersion: 6,
      rulesVersion: "2026-08-04-v1",
      manualGuildPoints: null,
      guildPointForecastWeeks: 6,
      guildPointPlanningWeeks: 0,
      category: "all",
      plans: [],
      guildPointHistory: {
        guildId: "fixture-guild",
        lastObservation: {
          guildId: "fixture-guild",
          lifetimePoints: 72044,
          availablePoints: 244,
          weekStartAt: currentWeekStart,
          observedAt: currentWeekStart + 60 * 60 * 1000
        },
        // Construction interactions start with only the current week, then
        // add/remove a manual sample to verify regression and empty gaps.
        weeks:
          coldStartAudit || constructionAudit
            ? []
            : [
                {
                  weekStartAt: Date.parse("2026-08-25T02:00:00Z"),
                  earnedPoints: 300,
                  complete: true,
                  observedAt: Date.parse("2026-09-01T02:00:00Z")
                },
                {
                  weekStartAt: Date.parse("2026-09-01T02:00:00Z"),
                  earnedPoints: 360,
                  complete: true,
                  observedAt: currentWeekStart
                }
              ]
      }
    })
  );
}
if (trackedEditAudit && searchParams.get("resetState") === "1") {
  const trackedWeekStart = Date.parse("2026-09-11T00:00:00Z");
  localStorage.setItem(
    "mwi-guild-credit-ui-state-v1",
    JSON.stringify({ activeView: "construction", panelOrder: ["construction", "upgrade", "credit"] })
  );
  localStorage.setItem(
    `mwi-guild-building-planner-v1:${location.hostname}:default`,
    JSON.stringify({
      schemaVersion: 6,
      rulesVersion: "2026-08-04-v1",
      guildPointHistory: {
        guildId: "fixture-guild",
        lastObservation: null,
        weeks: [
          {
            weekStartAt: trackedWeekStart,
            earnedPoints: 6400,
            complete: true,
            observedAt: trackedWeekStart + 7 * 24 * 60 * 60 * 1000
          }
        ],
        manualWeeks: []
      },
      plans: []
    })
  );
}
if ((tokenGuideAudit || runtimeContractsAudit) && searchParams.get("resetState") === "1") {
  localStorage.setItem(
    "mwi-guild-credit-ui-state-v1",
    JSON.stringify({
      activeView: "upgrade",
      panelOrder: ["upgrade", "credit", "construction"],
      upgradePlans: [{ guildBuffHrid: "/guild_buffs/tempo_life", startLevel: 0, targetLevel: 1 }]
    })
  );
}
if (settingsAudit && searchParams.get("resetState") === "1") {
  localStorage.setItem(
    "mwi-guild-credit-ui-state-v1",
    JSON.stringify({
      activeView: "construction",
      panelOrder: ["construction", "credit", "upgrade"],
      guildShrineAutofillExcludedBuffHrids: [],
      upgradePlans: [{ guildBuffHrid: "/guild_buffs/spirit_life", startLevel: 0, targetLevel: 1 }]
    })
  );
  localStorage.setItem(
    `mwi-guild-building-planner-v1:${location.hostname}:default`,
    JSON.stringify({
      schemaVersion: 1,
      rulesVersion: "2026-08-04-v1",
      manualGuildPoints: 5000,
      category: "all",
      plans: [{ buildingHrid: "/guild_buildings/guild_hall", startLevel: 3, targetLevel: 4 }]
    })
  );
}
if (searchParams.has("trialHistoryAudit") && searchParams.get("resetState") === "1") {
  localStorage.removeItem(`mwi-guild-trial-display-v1:mwi-guild-building-planner-v1:${location.hostname}:default`);
}
if (constructionAudit || constructionSnapshotAudit || trackedEditAudit) localStorage.removeItem("initClientData");
document.body.dataset.sidebarLayout = "wide";
const english = searchParams.get("locale") === "en";
const sidebarWidth = Number(searchParams.get("sidebarWidth"));
if (Number.isFinite(sidebarWidth) && sidebarWidth >= 320 && sidebarWidth <= 1800) {
  document.querySelectorAll(".test-sidebar-wrapper").forEach((wrapper) => {
    wrapper.style.width = `${sidebarWidth}px`;
  });
}
const copies = {
  en: {
    pageTitle: "Local sidebar automation harness",
    close: "Close test exchange modal",
    dialog: "Test exchange modal",
    exchangeCount: "Exchange quantity",
    nativeContent: "Native sidebar content",
    tabs: {
      inventory: "Inventory",
      equipment: "Equipment",
      skills: "Skills",
      house: "House",
      loadout: "Loadout",
      harvest: "Harvest"
    }
  },
  "zh-CN": {
    pageTitle: "本地右侧栏自动化测试页",
    close: "关闭测试兑换窗口",
    dialog: "测试兑换窗口",
    exchangeCount: "兑换数量",
    nativeContent: "原生右侧内容",
    tabs: {
      inventory: "库存",
      equipment: "装备",
      skills: "技能",
      house: "房屋",
      loadout: "配装",
      harvest: "收获"
    }
  }
};
const i18nextListeners = new Map();
const initialRuntimeLocale = english || localeRaceAudit ? "en" : "zh-CN";
document.documentElement.lang = initialRuntimeLocale;
window.i18next = {
  language: initialRuntimeLocale,
  resolvedLanguage: initialRuntimeLocale,
  on(eventName, listener) {
    if (typeof listener !== "function") return this;
    if (!i18nextListeners.has(eventName)) i18nextListeners.set(eventName, new Set());
    i18nextListeners.get(eventName).add(listener);
    return this;
  },
  off(eventName, listener) {
    if (typeof listener === "function") i18nextListeners.get(eventName)?.delete(listener);
    else i18nextListeners.delete(eventName);
    return this;
  }
};
const applyHarnessNativeCopy = (locale) => {
  const normalizedLocale = String(locale).toLowerCase().startsWith("zh") ? "zh-CN" : "en";
  const copy = copies[normalizedLocale];
  document.title = copy.pageTitle;
  document.getElementById("test-page-title").textContent = copy.pageTitle;
  document.getElementById("close-exchange-modal").textContent = copy.close;
  document.getElementById("test-exchange-modal").setAttribute("aria-label", copy.dialog);
  document.getElementById("test-exchange-count").setAttribute("aria-label", copy.exchangeCount);
  document.querySelectorAll("[data-native-content-copy]").forEach((content) => {
    content.textContent = copy.nativeContent;
  });
  document.querySelectorAll("[data-tab-key]").forEach((tab) => {
    tab.textContent = copy.tabs[tab.dataset.tabKey];
  });
  return normalizedLocale;
};
window.__mwiHarnessSetLocale = (locale) => {
  const normalizedLocale = applyHarnessNativeCopy(locale);
  document.documentElement.lang = normalizedLocale;
  window.i18next.language = normalizedLocale;
  window.i18next.resolvedLanguage = normalizedLocale;
  for (const listener of i18nextListeners.get("languageChanged") || []) listener(normalizedLocale);
  window.dispatchEvent(new Event("languagechange"));
  return normalizedLocale;
};
applyHarnessNativeCopy(localeRaceAudit ? "zh-CN" : initialRuntimeLocale);
document.getElementById("toggle-responsive-layout").addEventListener("click", () => {
  const narrow = document.body.dataset.sidebarLayout !== "narrow";
  document.body.dataset.sidebarLayout = narrow ? "narrow" : "wide";
  document.getElementById("toggle-responsive-layout").textContent = narrow ? "切换宽屏布局" : "切换窄屏布局";
  window.dispatchEvent(new Event("resize"));
});
const resizeGutter = document.getElementById("test-sidebar-resize-gutter");
const resizeWrapper = document.getElementById("test-sidebar-wrapper");
let sidebarResizeDrag = null;
resizeGutter.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  sidebarResizeDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startWidth: resizeWrapper.getBoundingClientRect().width
  };
  try {
    resizeGutter.setPointerCapture?.(event.pointerId);
  } catch (_) {
    // Synthetic harness pointers are not registered as active browser pointers.
  }
  event.preventDefault();
});
window.addEventListener("pointermove", (event) => {
  if (!sidebarResizeDrag || event.pointerId !== sidebarResizeDrag.pointerId) return;
  const nextWidth = Math.min(
    1200,
    Math.max(320, sidebarResizeDrag.startWidth + sidebarResizeDrag.startX - event.clientX)
  );
  resizeWrapper.style.width = `${nextWidth}px`;
  window.dispatchEvent(new Event("resize"));
});
const finishSidebarResize = (event) => {
  if (!sidebarResizeDrag || event.pointerId !== sidebarResizeDrag.pointerId) return;
  try {
    resizeGutter.releasePointerCapture?.(event.pointerId);
  } catch (_) {
    // Synthetic harness pointers may not own capture.
  }
  sidebarResizeDrag = null;
};
window.addEventListener("pointerup", finishSidebarResize);
window.addEventListener("pointercancel", finishSidebarResize);
window.__mwiGuildCreditBridge = {
  messages: [],
  guildPointSummary: {
    guildId: "fixture-guild",
    lifetimePoints: 72044,
    availablePoints: 244,
    currentWeekPoints: 9648
  },
  guildCurrentWeekPoints: 9648,
  guildWeekStartAt:
    constructionAudit || constructionSnapshotAudit
      ? Date.parse("2026-07-10T00:00:00Z") +
        Math.floor((Date.now() - Date.parse("2026-07-10T00:00:00Z")) / 604800000) * 604800000
      : Date.parse("2026-09-08T02:00:00Z"),
  guildPointSummaryRevision: 1,
  itemDetails: {
    "/items/guild_token": { itemHrid: "/items/guild_token", name: "Guild Token" },
    "/items/green_guild_credit": { itemHrid: "/items/green_guild_credit", name: "Green Guild Credit" },
    "/items/brown_guild_credit": { itemHrid: "/items/brown_guild_credit", name: "Brown Guild Credit" },
    "/items/white_guild_credit": { itemHrid: "/items/white_guild_credit", name: "White Guild Credit" },
    "/items/blue_guild_credit": { itemHrid: "/items/blue_guild_credit", name: "Blue Guild Credit" },
    "/items/purple_guild_credit": { itemHrid: "/items/purple_guild_credit", name: "Purple Guild Credit" },
    "/items/red_guild_credit": { itemHrid: "/items/red_guild_credit", name: "Red Guild Credit" },
    "/items/silver_guild_credit": { itemHrid: "/items/silver_guild_credit", name: "Silver Guild Credit" },
    "/items/gold_guild_credit": { itemHrid: "/items/gold_guild_credit", name: "Gold Guild Credit" },
    "/items/cheese": { itemHrid: "/items/cheese", name: "Cheese" },
    "/items/beast_hide": {
      itemHrid: "/items/beast_hide",
      name: "Beast Hide",
      guildCreditConversions: [{ creditItemHrid: "/items/green_guild_credit", itemCount: 4, creditCount: 1 }]
    },
    "/items/sage_market_charm": {
      itemHrid: "/items/sage_market_charm",
      name: "Sage Market Charm",
      guildCreditConversions: [{ creditItemHrid: "/items/green_guild_credit", itemCount: 1, creditCount: 100 }]
    },
    "/items/master_market_charm": {
      itemHrid: "/items/master_market_charm",
      name: "Master Milking Charm",
      guildCreditConversions: [{ creditItemHrid: "/items/green_guild_credit", itemCount: 1, creditCount: 100 }]
    },
    "/items/grandmaster_market_charm": {
      itemHrid: "/items/grandmaster_market_charm",
      name: "Grandmaster Enhancing Charm",
      guildCreditConversions: [{ creditItemHrid: "/items/green_guild_credit", itemCount: 1, creditCount: 100 }]
    },
    "/items/below_range_material": {
      itemHrid: "/items/below_range_material",
      name: "Below Range Material",
      guildCreditConversions: [{ creditItemHrid: "/items/green_guild_credit", itemCount: 1, creditCount: 100 }]
    },
    "/items/purple_plan_material": {
      itemHrid: "/items/purple_plan_material",
      name: "Purple Plan Material",
      guildCreditConversions: [{ creditItemHrid: "/items/purple_guild_credit", itemCount: 1, creditCount: 1 }]
    },
    "/items/silver_plan_material": {
      itemHrid: "/items/silver_plan_material",
      name: "Silver Plan Material",
      guildCreditConversions: [{ creditItemHrid: "/items/silver_guild_credit", itemCount: 1, creditCount: 1 }]
    }
  },
  guildBuffDetails: {
    "/guild_buffs/tempo_life": {
      guildBuffHrid: "/guild_buffs/tempo_life",
      buffs: [{ typeHrid: "/buff_types/action_speed", flatBoost: 0.005, flatBoostLevelBonus: 0.005 }],
      shrineHrid: "/guild_shrines/tempo",
      isCombat: false,
      levelCosts: surplusPlan
        ? [
            null,
            {
              guildTokenCost: 0,
              creditCosts: [
                { itemHrid: "/items/purple_guild_credit", count: 3000 },
                { itemHrid: "/items/silver_guild_credit", count: 3000 },
                { itemHrid: "/items/green_guild_credit", count: 3000 }
              ]
            }
          ]
        : [
            null,
            { guildTokenCost: 1200, creditCosts: [{ itemHrid: "/items/green_guild_credit", count: 6000 }] },
            { guildTokenCost: 1800, creditCosts: [{ itemHrid: "/items/brown_guild_credit", count: 2000 }] }
          ]
    },
    "/guild_buffs/tempo_combat": {
      guildBuffHrid: "/guild_buffs/tempo_combat",
      buffs: [
        { typeHrid: "/buff_types/attack_speed", ratioBoost: 0.004, ratioBoostLevelBonus: 0.004 },
        { typeHrid: "/buff_types/cast_speed", flatBoost: 0.004, flatBoostLevelBonus: 0.004 }
      ],
      shrineHrid: "/guild_shrines/tempo",
      isCombat: true,
      levelCosts: [
        null,
        { guildTokenCost: 900, creditCosts: [{ itemHrid: "/items/green_guild_credit", count: 4500 }] },
        { guildTokenCost: 1500, creditCosts: [{ itemHrid: "/items/brown_guild_credit", count: 1600 }] }
      ]
    },
    "/guild_buffs/spirit_life": {
      guildBuffHrid: "/guild_buffs/spirit_life",
      buffs: [{ typeHrid: "/buff_types/essence_find", flatBoost: 0.03, flatBoostLevelBonus: 0.03 }],
      shrineHrid: "/guild_shrines/spirit",
      isCombat: false,
      levelCosts: [
        null,
        { guildTokenCost: 700, creditCosts: [{ itemHrid: "/items/green_guild_credit", count: 3000 }] },
        { guildTokenCost: 1100, creditCosts: [{ itemHrid: "/items/purple_guild_credit", count: 1200 }] }
      ]
    },
    "/guild_buffs/spirit_combat": {
      guildBuffHrid: "/guild_buffs/spirit_combat",
      buffs: [
        { typeHrid: "/buff_types/max_hitpoints", ratioBoost: 0.01, ratioBoostLevelBonus: 0.01 },
        { typeHrid: "/buff_types/max_manapoints", ratioBoost: 0.01, ratioBoostLevelBonus: 0.01 }
      ],
      shrineHrid: "/guild_shrines/spirit",
      isCombat: true,
      levelCosts: [
        null,
        { guildTokenCost: 600, creditCosts: [{ itemHrid: "/items/green_guild_credit", count: 2500 }] },
        { guildTokenCost: 1000, creditCosts: [{ itemHrid: "/items/silver_guild_credit", count: 800 }] }
      ]
    }
  },
  characterGuildBuffMap: {
    "/guild_buffs/tempo_life": { guildBuffHrid: "/guild_buffs/tempo_life", level: surplusPlan ? 0 : 1 },
    "/guild_buffs/tempo_combat": { guildBuffHrid: "/guild_buffs/tempo_combat", level: 0 },
    "/guild_buffs/spirit_life": { guildBuffHrid: "/guild_buffs/spirit_life", level: 0 },
    "/guild_buffs/spirit_combat": { guildBuffHrid: "/guild_buffs/spirit_combat", level: 0 }
  },
  guildShrineMap: {
    "/guild_shrines/tempo": { guildShrineHrid: "/guild_shrines/tempo", level: 2 },
    "/guild_shrines/spirit": { guildShrineHrid: "/guild_shrines/spirit", level: 2 }
  },
  guildBuildingMap: {
    "/guild_buildings/guild_hall": { guildBuildingHrid: "/guild_buildings/guild_hall", level: 3 },
    "/guild_buildings/skilling_encampment": { guildBuildingHrid: "/guild_buildings/skilling_encampment", level: 2 },
    "/guild_buildings/gym": { guildBuildingHrid: "/guild_buildings/gym", level: 1 }
  },
  characterItems: surplusPlan
    ? [
        { itemHrid: "/items/guild_token", itemLocationHrid: "/item_locations/inventory", count: 125 },
        { itemHrid: "/items/beast_hide", itemLocationHrid: "/item_locations/inventory", count: 125 },
        { itemHrid: "/items/purple_guild_credit", itemLocationHrid: "/item_locations/inventory", count: 0 },
        { itemHrid: "/items/silver_guild_credit", itemLocationHrid: "/item_locations/inventory", count: 0 },
        { itemHrid: "/items/green_guild_credit", itemLocationHrid: "/item_locations/inventory", count: 0 }
      ]
    : [
        { itemHrid: "/items/guild_token", itemLocationHrid: "/item_locations/inventory", count: 4750 },
        { itemHrid: "/items/green_guild_credit", itemLocationHrid: "/item_locations/inventory", count: 6000 },
        { itemHrid: "/items/brown_guild_credit", itemLocationHrid: "/item_locations/inventory", count: 0 }
      ]
};
if (marketFilterAudit) {
  window.__mwiGuildCreditBridge.itemDetails["/items/unvisited_material"] = {
    itemHrid: "/items/unvisited_material",
    name: "Unvisited Material",
    guildCreditConversions: [{ creditItemHrid: "/items/green_guild_credit", itemCount: 1, creditCount: 100 }]
  };
  window.__mwiGuildCreditBridge.marketObserverActive = true;
  window.__mwiGuildCreditBridge.marketOrderBookRevision = 5;
  window.__mwiGuildCreditBridge.marketOrderBooks = {
    beast_hide: {
      revision: 1,
      receivedAt: Date.now(),
      update: {
        itemHrid: "/items/beast_hide",
        levels: { 0: { a: 55_000_000, b: 50_000_000, min: 40_000_000, max: 65_000_000 } }
      }
    },
    sage_market_charm: {
      revision: 2,
      receivedAt: Date.now(),
      update: {
        itemHrid: "/items/sage_market_charm",
        levels: { 0: { a: 75_000_000, b: 70_000_000, min: 40_000_000, max: 80_000_000 } }
      }
    },
    master_market_charm: {
      revision: 3,
      receivedAt: Date.now(),
      update: {
        itemHrid: "/items/master_market_charm",
        levels: { 0: { a: 60_000_000, b: 55_000_000, min: 40_000_000, max: 70_000_000 } }
      }
    },
    grandmaster_market_charm: {
      revision: 4,
      receivedAt: Date.now(),
      update: {
        itemHrid: "/items/grandmaster_market_charm",
        levels: { 0: { a: 65_000_000, b: 60_000_000, min: 40_000_000, max: 70_000_000 } }
      }
    },
    below_range_material: {
      revision: 5,
      receivedAt: Date.now(),
      update: {
        itemHrid: "/items/below_range_material",
        levels: { 0: { a: 20_000_000, b: 1_000_000, min: 10_000_000, max: 25_000_000 } }
      }
    }
  };
} else {
  delete window.__mwiGuildCreditBridge.itemDetails["/items/sage_market_charm"];
  delete window.__mwiGuildCreditBridge.itemDetails["/items/master_market_charm"];
  delete window.__mwiGuildCreditBridge.itemDetails["/items/grandmaster_market_charm"];
  delete window.__mwiGuildCreditBridge.itemDetails["/items/below_range_material"];
}
if (constructionSnapshotAudit) {
  const completeGuildBuildingSnapshot = {
    guildBuildingMap: window.__mwiGuildCreditBridge.guildBuildingMap
  };
  localStorage.setItem("initClientData", JSON.stringify(completeGuildBuildingSnapshot));
  delete window.__mwiGuildCreditBridge.guildBuildingMap;
}
if (sidebarStartupAudit) {
  const delayedSidebarWrappers = Array.from(document.querySelectorAll(".test-sidebar-wrapper"));
  delayedSidebarWrappers.forEach((wrapper) => wrapper.remove());
  const startupMutationNoise = document.createElement("span");
  startupMutationNoise.hidden = true;
  document.body.append(startupMutationNoise);
  let startupMutationCount = 0;
  const startupMutationTimer = window.setInterval(() => {
    startupMutationNoise.replaceChildren(document.createElement("i"));
    startupMutationCount += 1;
    document.body.dataset.sidebarStartupMutationCount = String(startupMutationCount);
  }, 10);
  window.setTimeout(() => window.clearInterval(startupMutationTimer), 900);
  document.body.dataset.sidebarStartupFixtureRemovedAt = String(performance.now());
  window.setTimeout(() => {
    document.body.dataset.sidebarStartupCreditTabBeforeInsert = String(
      Boolean(document.querySelector('[data-mwi-credit-tab="true"]'))
    );
    document.body.append(...delayedSidebarWrappers);
    document.body.dataset.sidebarStartupFixtureInsertedAt = String(performance.now());
  }, 160);
}

// Six valid choices make the five-row display limit observable, including after reload.
if (runtimeContractsAudit) {
  const bridge = window.__mwiGuildCreditBridge;
  for (let index = 1; index <= 6; index += 1) {
    const itemHrid = `/items/contract_material_${index}`;
    bridge.itemDetails[itemHrid] = {
      itemHrid,
      name: `Contract Material ${index}`,
      guildCreditConversions: [{ creditItemHrid: "/items/green_guild_credit", itemCount: 1, creditCount: 1 }]
    };
  }
}
