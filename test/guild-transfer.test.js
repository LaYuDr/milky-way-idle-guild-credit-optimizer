"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const core = require("../src/core.js");
const config = require("../src/runtime/config.js");
const buildingDataApi = require("../src/guild-building-data.js");
const marketDataApi = require("../src/market-data.js");
const gameStateApi = require("../src/runtime/game-state.js");
const gameDataApi = require("../src/runtime/game-data.js");
const storageApi = require("../src/runtime/storage.js");
const storageTransferApi = require("../src/runtime/storage-transfer.js");
const trialHistoryApi = require("../src/trial-history.js");
const shrineGuideApi = require("../src/shrine-guide.js");
const upgradePlanningApi = require("../src/runtime/upgrade-planning.js");
const constructionViewApi = require("../src/ui/construction-view.js");

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    has: (key) => map.has(key)
  };
}

function createBridgeHarness() {
  class FakeWebSocket {
    constructor(url) {
      this.url = url;
      this.listeners = new Map();
    }
    addEventListener(type, listener) {
      this.listeners.set(type, listener);
    }
    receive(payload) {
      this.listeners.get("message")({ data: JSON.stringify(payload) });
    }
  }
  const page = { WebSocket: FakeWebSocket, MwiGuildTrialHistory: trialHistoryApi };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../src/bridge.js"), "utf8"), { window: page, URL });
  const socket = new page.WebSocket("wss://api.milkywayidlecn.com/ws");
  return { bridge: page.__mwiGuildCreditBridge, receive: (payload) => socket.receive(payload) };
}

test("桥接与状态层在换公会与退会时清空旧建筑、神龛与点数，且不被 initClientData 回灌", (t) => {
  const { bridge, receive } = createBridgeHarness();
  const previousWindow = global.window;
  global.window = { __mwiGuildCreditBridge: bridge };
  t.after(() => {
    if (previousWindow === undefined) delete global.window;
    else global.window = previousWindow;
  });

  const state = {
    itemDetails: null,
    conversionCache: new Map(),
    guildBuffDetails: null,
    guildBuffLevels: null,
    guildShrineLevels: null,
    guildShrineDetails: null,
    guildBuildingLevels: null,
    guildBuildingLevelsComplete: false,
    guildBuildingDetails: null,
    guildPointSummary: null,
    guildWeekStartAt: null,
    guildPointSummaryObservedAt: null,
    guildPointSummaryCached: false,
    guildStatus: "unknown",
    guildId: "",
    guildName: "",
    guildContextBridgeRevision: 0,
    characterItems: null
  };
  const changes = [];
  const adapter = gameStateApi.createGameStateAdapter(state);
  const oldInitClientData = JSON.stringify({
    itemDetailMap: { "/items/milk": { name: "Milk" } },
    guild: { id: "guild-A", name: "Old Guild", lifetimeGuildPoints: 50000, guildPoints: 9000 },
    guildBuildingMap: {
      "/guild_buildings/guild_hall": { level: 10 },
      "/guild_shrines/tempo": { level: 8 }
    }
  });
  const gameData = gameDataApi.createGameData({
    state,
    ...adapter,
    onGuildContextChanged: (change) => changes.push(change),
    pageWindow: {
      localStorage: { getItem: (key) => (key === "initClientData" ? oldInitClientData : null) }
    },
    document: {},
    marketDataApi: {},
    core,
    persistLiveMarketData() {},
    scheduleMarketDataRefresh() {},
    scheduleInventoryDataRefresh() {},
    scheduleGuildDataRefresh() {},
    resolveItemName: () => "",
    CREDIT_TYPES: []
  });

  gameData.hydrateBridgeData();
  receive({
    type: "init_character_data",
    guild: {
      id: "guild-A",
      name: "Old Guild",
      lifetimeGuildPoints: 50000,
      guildPoints: 9000,
      currentWeekStartAt: "2026-09-18T00:00:00Z",
      currentWeekGuildPoints: 4000
    },
    guildBuildingMap: {
      "/guild_buildings/guild_hall": { level: 10 },
      "/guild_shrines/tempo": { level: 8 },
      "/guild_shrines/force": { level: 6 }
    }
  });

  assert.equal(state.guildStatus, "member");
  assert.equal(state.guildId, "guild-A");
  assert.equal(state.guildBuildingLevels["/guild_shrines/force"].level, 6);
  assert.equal(state.guildShrineLevels["/guild_shrines/force"].level, 6);
  assert.equal(state.guildPointSummary.availablePoints, 9000);

  // 退会：guild: null 立即清空全部公会实例状态，且旧 initClientData 不能回灌。
  receive({ type: "guild_updated", guild: null });
  assert.equal(bridge.guildStatus, "none");
  assert.equal(bridge.guildBuildingLevels, null);
  assert.equal(bridge.guildShrineLevels, null);
  assert.equal(bridge.guildPointSummary, null);
  assert.equal(state.guildStatus, "none");
  assert.equal(state.guildBuildingLevels, null);
  assert.equal(state.guildShrineLevels, null);
  assert.equal(state.guildPointSummary, null);

  gameData.hydrateLocalInitData();
  assert.ok(state.itemDetails, "无公会时仍可读取静态物品目录");
  assert.equal(state.guildBuildingLevels, null, "无公会时不得从 initClientData 回灌旧公会建筑");
  assert.equal(state.guildPointSummary, null, "无公会时不得从 initClientData 回灌旧公会点数");

  // 加入新公会 B：新公会没有 force 神龛（稀疏表省略），旧公会的 6 级不得残留。
  receive({
    type: "guild_updated",
    guild: {
      id: "guild-B",
      name: "New Guild",
      lifetimeGuildPoints: 12000,
      guildPoints: 1500,
      currentWeekStartAt: "2026-09-18T00:00:00Z"
    },
    guildBuildingMap: {
      "/guild_buildings/guild_hall": { level: 3 },
      "/guild_shrines/tempo": { level: 2 }
    }
  });
  assert.equal(state.guildStatus, "member");
  assert.equal(state.guildId, "guild-B");
  assert.equal(state.guildBuildingLevels["/guild_buildings/guild_hall"].level, 3);
  assert.equal(state.guildBuildingLevels["/guild_shrines/force"], undefined);
  assert.equal(state.guildShrineLevels["/guild_shrines/force"], undefined);
  assert.equal(state.guildPointSummary.guildId, "guild-B");
  assert.equal(state.guildPointSummary.availablePoints, 1500);
  assert.equal(state.guildPointSummary.currentWeekPoints, undefined);

  // 新公会下再次 hydrateLocalInitData，仍拒绝旧公会 A 的 initClientData 建筑数据。
  gameData.hydrateLocalInitData();
  assert.equal(state.guildBuildingLevels["/guild_shrines/force"], undefined);
  assert.equal(state.guildBuildingLevels["/guild_buildings/guild_hall"].level, 3);
  assert.deepEqual(
    changes.map((c) => `${c.status}:${c.guildId}`),
    ["member:guild-A", "none:", "member:guild-B"]
  );
});

test("React 纤维读取检测到退会和跨公会切换时清空旧公会状态", () => {
  const state = {
    itemDetails: null,
    conversionCache: new Map(),
    guildBuffDetails: null,
    guildBuffLevels: null,
    guildShrineLevels: { "/guild_shrines/force": { level: 9 } },
    guildShrineDetails: null,
    guildBuildingLevels: { "/guild_buildings/guild_hall": { level: 9 } },
    guildBuildingLevelsComplete: true,
    guildBuildingDetails: null,
    guildPointSummary: { guildId: "guild-A", lifetimePoints: 50000, availablePoints: 8000 },
    guildWeekStartAt: Date.parse("2026-09-18T00:00:00Z"),
    guildStatus: "member",
    guildId: "guild-A",
    guildName: "Old Guild",
    planningCharacterId: 42,
    characterItems: []
  };
  const payload = { character: { id: 42 }, guild: null };
  const rootNode = { __reactContainer$fixture: { current: { stateNode: { state: payload } } } };
  const gameData = gameDataApi.createGameData({
    state,
    ...gameStateApi.createGameStateAdapter(state),
    pageWindow: { localStorage: { getItem: () => null } },
    document: { getElementById: () => rootNode, body: null },
    marketDataApi: {},
    core,
    persistLiveMarketData() {},
    scheduleMarketDataRefresh() {},
    scheduleInventoryDataRefresh() {},
    scheduleGuildDataRefresh() {},
    resolveItemName: () => "",
    CREDIT_TYPES: []
  });

  gameData.extractItemDetailsFromReact(true);
  assert.equal(state.guildStatus, "none");
  assert.equal(state.guildBuildingLevels, null);
  assert.equal(state.guildShrineLevels, null);
  assert.equal(state.guildPointSummary, null);
});

test("仅含旧公会手填历史且无观测记录时，切到新公会也会重置手填周避免跨会冲突", () => {
  const week = config.GUILD_TRIAL_FIRST_START_AT;
  const result = core.recordGuildPointObservation(
    {
      guildId: "guild-A",
      lastObservation: null,
      weeks: [],
      manualWeeks: [{ weekStartAt: week, earnedPoints: 99999, observedAt: week + 1000 }]
    },
    {
      guildId: "guild-B",
      lifetimePoints: 5000,
      availablePoints: 1000,
      weekStartAt: week + 7 * 86400000,
      observedAt: week + 8 * 86400000
    }
  );
  assert.equal(result.changed, true);
  assert.equal(result.history.guildId, "guild-B");
  assert.deepEqual(result.history.manualWeeks, []);
});

test("建设规划按公会分桶存储、无损迁移旧单槽并支持往返切换与备份覆盖", () => {
  const rawStorage = memoryStorage();
  const pluginStorage = storageApi.createPluginStorage({
    storage: rawStorage,
    location: { href: "https://www.milkywayidlecn.com/?characterId=42", hostname: "www.milkywayidlecn.com" },
    config,
    buildingDataApi,
    marketDataApi,
    trialHistoryApi
  });

  // 模拟升级前的旧单槽数据（属于 guild-A）。
  const legacyKey = pluginStorage.guildBuildingPlannerStorageKey();
  rawStorage.setItem(
    legacyKey,
    JSON.stringify({
      schemaVersion: 9,
      manualGuildPoints: 12345,
      guildPointForecastStartAt: config.GUILD_TRIAL_FIRST_START_AT,
      guildPointPlanningWeeks: 2,
      category: "core",
      plans: [{ buildingHrid: "/guild_buildings/guild_hall", startLevel: 2, targetLevel: 5 }],
      guildPointHistory: {
        guildId: "guild-A",
        lastObservation: null,
        weeks: [],
        manualWeeks: [{ weekStartAt: config.GUILD_TRIAL_FIRST_START_AT, earnedPoints: 8000, observedAt: 1 }]
      }
    })
  );

  // 玩家换到新公会 guild-B：返回干净空计划，且自动把旧数据归档到 guild-A 桶。
  const guildB = pluginStorage.loadSavedGuildBuildingPlannerState("guild-B");
  assert.deepEqual(guildB.plans, []);
  assert.equal(guildB.manualGuildPoints, null);
  assert.equal(guildB.guildPointHistory.guildId, "guild-B");
  assert.deepEqual(guildB.guildPointHistory.manualWeeks, []);
  assert.equal(rawStorage.has(pluginStorage.guildBuildingPlannerGuildKey("guild-A")), true);

  // 在 guild-B 保存新计划。
  pluginStorage.persistGuildBuildingPlannerState({
    guildStatus: "member",
    guildId: "guild-B",
    buildingPlans: [{ buildingHrid: "/guild_buildings/treasury", startLevel: 0, targetLevel: 2 }],
    manualGuildPoints: 500,
    guildPointForecastStartAt: config.GUILD_TRIAL_FIRST_START_AT,
    guildPointPlanningWeeks: 1,
    buildingCategory: "life",
    buildingSearch: "",
    constructionUi: { pickerOpen: false, guildPointHistoryOpen: false, expandedBuildingHrids: [] },
    guildPointHistory: { guildId: "guild-B", lastObservation: null, weeks: [], manualWeeks: [] },
    guildPointSummary: { guildId: "guild-B", lifetimePoints: 2000, availablePoints: 500 },
    guildWeekStartAt: config.GUILD_TRIAL_FIRST_START_AT,
    guildPointSummaryObservedAt: Date.now()
  });

  // 退会（guildStatus === "none"）时持久化不会破坏任何公会桶。
  pluginStorage.persistGuildBuildingPlannerState({
    guildStatus: "none",
    guildId: "",
    buildingPlans: []
  });

  // 回到 guild-A：原计划、手填预算与历史完整恢复！
  const restoredA = pluginStorage.loadSavedGuildBuildingPlannerState("guild-A");
  assert.deepEqual(restoredA.plans, [{ buildingHrid: "/guild_buildings/guild_hall", startLevel: 2, targetLevel: 5 }]);
  assert.equal(restoredA.manualGuildPoints, 12345);
  assert.equal(restoredA.guildPointHistory.manualWeeks[0].earnedPoints, 8000);

  // 再切回 guild-B：guild-B 计划也完整保留。
  const restoredB = pluginStorage.loadSavedGuildBuildingPlannerState("guild-B");
  assert.deepEqual(restoredB.plans, [{ buildingHrid: "/guild_buildings/treasury", startLevel: 0, targetLevel: 2 }]);
  assert.equal(restoredB.manualGuildPoints, 500);

  // 备份转移白名单覆盖新公会桶，仍拒绝未知后缀。
  assert.equal(storageTransferApi.ownsKey(pluginStorage.guildBuildingPlannerGuildKey("guild-A")), true);
  assert.equal(storageTransferApi.ownsKey(pluginStorage.guildBuildingPlannerGuildKey("guild-B")), true);
  assert.equal(storageTransferApi.ownsKey(`${legacyKey}:other`), false);
});

test("无公会时建设视图展示空态，不校准计划也不写入存储", () => {
  let persisted = 0;
  let rendered = "";
  const statusNode = { hidden: false, textContent: "", querySelector: () => null };
  const resultsNode = { innerHTML: "" };
  const panel = {
    querySelector: (selector) =>
      selector === '[data-role="construction-status"]'
        ? statusNode
        : selector === '[data-role="construction-results"]'
          ? resultsNode
          : null
  };
  const state = {
    guildStatus: "none",
    guildId: "",
    buildingPlans: [{ id: "p1", buildingHrid: "/guild_buildings/guild_hall", startLevel: 1, targetLevel: 3 }],
    manualGuildPoints: null,
    guildPointHistory: { guildId: "", lastObservation: null, weeks: [], manualWeeks: [] },
    guildPointSummary: null,
    guildWeekStartAt: null,
    buildingCategory: "all",
    buildingSearch: "",
    buildingPlanNotice: "stale",
    guildBuildingLevels: null,
    guildBuildingLevelsComplete: false,
    guildBuildingDetails: null,
    guildShrineDetails: null,
    guildPointForecastStartAt: config.GUILD_TRIAL_FIRST_START_AT,
    guildPointPlanningWeeks: 0
  };
  const view = constructionViewApi.createConstructionView({
    state,
    buildingDataApi,
    t: (key) => key,
    ui: () => ({ locale: "zh-CN" }),
    core,
    escapeHtml: (v) => String(v),
    formatNumber: (v) => String(v),
    titleCase: (v) => String(v),
    simpleItemName: (v) => String(v),
    shrineIdentityValues: () => [],
    shrineLevelValue: () => null,
    guildBuildingSpriteBaseHref: () => "",
    guildBuildingIconMarkup: () => "",
    updateRenderedMarkup: (_el, markup) => {
      rendered = markup;
    },
    persistGuildBuildingPlannerState: () => {
      persisted += 1;
      return true;
    },
    hydrateBridgeData() {},
    extractItemDetailsFromReact() {},
    hydrateLocalInitData() {},
    pageWindow: { setTimeout, clearTimeout },
    document: {},
    URL,
    Blob,
    guildTrialFirstStartAt: config.GUILD_TRIAL_FIRST_START_AT
  });

  view.refreshGuildConstruction(panel);
  assert.match(rendered, /data-role="construction-no-guild"/);
  assert.match(rendered, /constructionNoGuild/);
  assert.equal(statusNode.hidden, true);
  assert.equal(persisted, 0);
  assert.equal(state.buildingPlans.length, 1);
});

test("试炼历史按公会生成作用域并隔离筛选，避免跨公会混算排行", () => {
  const week = config.GUILD_TRIAL_FIRST_START_AT + 7 * 86400000;
  const makeRecord = (guildId, guildName, characterId, memberName, workDone) => ({
    schemaVersion: 1,
    key: JSON.stringify([guildId, week, "/guild_skilling/milking"]),
    guildId,
    guildName,
    weekStartAt: week,
    trialHrid: "/guild_skilling/milking",
    kind: "skilling",
    capturedAt: week + 1000,
    party: { done: true, highestTier: 5 },
    rows: [{ trialHrid: "/guild_skilling/milking", characterId, workDone }],
    members: { [characterId]: { name: memberName } }
  });
  const oldRec = makeRecord("guild-A", "Old Guild", 1, "Alice", 100);
  const manualRec = {
    schemaVersion: 2,
    source: "manual",
    recordId: "m-1",
    key: JSON.stringify(["manual", "m-1"]),
    guildId: null,
    guildName: "Sheet Guild",
    trialDate: "2026-07-17",
    weekStartAt: week,
    capturedAt: null,
    trialHrid: "/guild_skilling/milking",
    kind: "skilling",
    party: { done: true, highestTier: 4 },
    rows: [{ trialHrid: "/guild_skilling/milking", characterId: null, memberKey: "r1", workDone: 80 }],
    members: { r1: { name: "Bob" } }
  };

  // 当前已跳槽到尚无记录的 guild-B：scopes 首位应是 guild-B（count: 0, current: true）。
  const scopes = trialHistoryApi.guildScopes([oldRec, manualRec], { guild: { id: "guild-B", name: "New Guild" } });
  assert.equal(scopes.length, 3);
  assert.equal(scopes[0].guildId, "guild-B");
  assert.equal(scopes[0].current, true);
  assert.equal(scopes[0].count, 0);
  assert.equal(scopes[1].guildId, "guild-A");
  assert.equal(scopes[1].count, 1);
  assert.equal(scopes[2].kind, "manual");

  // 按当前新公会筛选为空，不混入旧公会成员；切到旧公会只看旧公会成员。
  assert.deepEqual(trialHistoryApi.filterRecordsByGuildScope([oldRec, manualRec], scopes[0].key), []);
  const onlyOld = trialHistoryApi.filterRecordsByGuildScope([oldRec, manualRec], scopes[1].key);
  assert.equal(onlyOld.length, 1);
  assert.deepEqual(
    trialHistoryApi.playerRankings(onlyOld).map((p) => p.name),
    ["Alice"]
  );
});

test("神龛指引在无公会或全部计划超过新公会上限时停止误导", () => {
  const noGuild = shrineGuideApi.deriveShrineGuide({
    enabled: true,
    guildStatus: "none",
    plans: [
      {
        guildBuffHrid: "/guild_buffs/tempo_skilling",
        shrineHrid: "/guild_shrines/tempo",
        domain: "life",
        label: "Tempo",
        currentLevel: 3,
        targetLevel: 5,
        cap: null
      }
    ],
    estimate: { rows: [{ itemHrid: "/items/green_guild_credit", missing: 100 }] },
    creditOrder: ["/items/green_guild_credit"]
  });
  assert.equal(noGuild.status, "no_guild");

  const aboveCap = shrineGuideApi.deriveShrineGuide({
    enabled: true,
    guildStatus: "member",
    plans: [
      {
        guildBuffHrid: "/guild_buffs/tempo_skilling",
        shrineHrid: "/guild_shrines/tempo",
        domain: "life",
        label: "Tempo",
        currentLevel: 5,
        targetLevel: 8,
        cap: 4
      }
    ],
    estimate: { rows: [{ itemHrid: "/items/green_guild_credit", missing: 100 }] },
    creditOrder: ["/items/green_guild_credit"]
  });
  assert.equal(aboveCap.status, "above_cap");
});

test("外部神龛升级规划器在换公会或退会后拒绝旧公会快照", async () => {
  const hrid = "/guild_buffs/tempo_skilling";
  let activeGuildId = "guild-A";
  const provider = upgradePlanningApi.create({
    core,
    capture: async () => ({
      shrines: [
        {
          hrid,
          level: 3,
          maxLevel: 8,
          detail: {
            buffs: [{ typeHrid: "/buff_types/action_speed", flatBoost: 0.005, flatBoostLevelBonus: 0.005 }],
            levelCosts: {
              4: { guildTokenCost: 1000, creditCosts: [{ itemHrid: "/items/green_guild_credit", count: 10 }] }
            }
          }
        }
      ],
      unitCosts: { "/items/green_guild_credit": 100000 },
      exchangeRules: [],
      policy: { tokenCreditHrids: [] }
    }),
    owner: () => 42,
    guildId: () => activeGuildId,
    hostname: "game.example",
    now: () => 100,
    version: "test"
  });

  const snapshot = await provider.take(42);
  assert.equal(snapshot.guildId, "guild-A");
  assert.equal(
    provider.quote({ snapshotId: snapshot.id, characterId: 42, plans: [{ hrid, start: 3, target: 4 }] }).status,
    "ok"
  );

  activeGuildId = "guild-B";
  assert.throws(
    () => provider.quote({ snapshotId: snapshot.id, characterId: 42, plans: [{ hrid, start: 3, target: 4 }] }),
    /snapshot_unavailable/
  );
});
