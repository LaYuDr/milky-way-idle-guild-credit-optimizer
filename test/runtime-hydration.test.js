"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const config = require("../src/runtime/config.js");
const marketDataApi = require("../src/market-data.js");
const gameStateApi = require("../src/runtime/game-state.js");
const storageApi = require("../src/runtime/storage.js");

function createHarness(bridge) {
  const sandbox = { window: { __mwiGuildCreditBridge: bridge } };
  vm.runInNewContext(fs.readFileSync(require.resolve("../src/runtime/game-data.js"), "utf8"), sandbox);
  const state = {
    characterItems: null,
    characterItemsBridgeRevision: -1,
    guildBuffLevelsBridgeRevision: -1,
    guildPointSummaryBridgeRevision: -1,
    marketBridgeRevision: -1,
    marketLiveRevision: 0,
    marketLiveData: Object.create(null),
    marketUpdateSignatures: Object.create(null),
    snapshotTimestamp: 0,
    conversionCache: new Map()
  };
  const calls = [];
  const values = new Map();
  const pluginStorage = storageApi.createPluginStorage({
    config,
    marketDataApi,
    storage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key)
    }
  });
  const gameData = sandbox.MwiGuildCreditGameData.createGameData({
    state,
    ...gameStateApi.createGameStateAdapter(state),
    marketDataApi,
    config,
    pluginStorage,
    persistLiveMarketData() {
      calls.push("persist");
      pluginStorage.persistLiveMarketData(state.marketLiveData, state.marketLiveRevision);
    },
    scheduleMarketDataRefresh: () => calls.push("market"),
    scheduleInventoryDataRefresh: () => calls.push("inventory"),
    scheduleGuildDataRefresh: () => calls.push("guild")
  });
  return { state, calls, gameData, pluginStorage, values };
}

const inventory = (count) => [{ itemHrid: "/items/guild_token", itemLocationHrid: "/item_locations/inventory", count }];

test("桥接库存按新修订刷新有效数组，旧初始化帧不覆盖新库存", () => {
  const bridge = {
    characterItemsRevision: 1,
    characterItems: inventory(125),
    messages: [JSON.stringify({ characterItems: inventory(10) })]
  };
  const { state, calls, gameData } = createHarness(bridge);
  gameData.hydrateBridgeData();
  assert.equal(typeof bridge.onCharacterItemsUpdated, "function");
  assert.equal(state.characterItems[0].count, 125);
  assert.deepEqual(calls, ["inventory"]);
  bridge.characterItems = inventory(250);
  bridge.onCharacterItemsUpdated();
  assert.equal(state.characterItems[0].count, 125);
  bridge.characterItemsRevision = 0;
  bridge.onCharacterItemsUpdated();
  assert.equal(state.characterItems[0].count, 125);
  bridge.characterItemsRevision = 2;
  bridge.onCharacterItemsUpdated();
  assert.equal(state.characterItems[0].count, 250);
  assert.deepEqual(calls, ["inventory", "inventory"]);
  bridge.characterItemsRevision = 3;
  bridge.onCharacterItemsUpdated();
  assert.equal(state.characterItemsBridgeRevision, 3);
  assert.equal(calls.length, 3);
  bridge.characterItemsRevision = 4;
  bridge.characterItems = null;
  bridge.onCharacterItemsUpdated();
  assert.equal(calls.length, 3);
  assert.equal(state.characterItems[0].count, 250);
});

test("没有修订字段的旧桥接仍可读取消息中的库存", () => {
  const bridge = { messages: ["not-json", JSON.stringify({ characterItems: inventory(45) })] };
  const { state, gameData } = createHarness(bridge);
  gameData.hydrateBridgeData();
  assert.equal(state.characterItems[0].count, 45);
});

test("公会等级和点数回调各自按修订刷新，重复回调不会重复安排刷新", () => {
  const bridge = { guildBuffLevelsRevision: 1, guildPointSummaryRevision: 2 };
  const { state, calls, gameData } = createHarness(bridge);
  gameData.hydrateBridgeData();
  assert.deepEqual(calls, ["guild", "guild"]);
  bridge.onGuildBuffLevelsUpdated();
  bridge.onGuildPointSummaryUpdated();
  assert.equal(calls.length, 2);
  bridge.guildBuffLevelsRevision = 3;
  bridge.onGuildBuffLevelsUpdated();
  bridge.guildPointSummaryRevision = 4;
  bridge.onGuildPointSummaryUpdated();
  assert.equal(state.guildBuffLevelsBridgeRevision, 3);
  assert.equal(state.guildPointSummaryBridgeRevision, 4);
  assert.deepEqual(calls, ["guild", "guild", "guild", "guild"]);
});

test("市场回调先保存价格再刷新，重复修订不重写缓存且新存储实例能恢复", () => {
  const bridge = {
    marketObserverActive: true,
    marketOrderBookRevision: 1,
    marketOrderBooks: {
      hide: {
        revision: 1,
        receivedAt: Date.now(),
        update: { itemHrid: "/items/beast_hide", levels: { 0: { a: 51, b: 49 } } }
      }
    }
  };
  const { calls, gameData, values } = createHarness(bridge);
  assert.equal(gameData.hydrateBridgeData(), true);
  assert.deepEqual(calls, ["persist", "market"]);
  const saved = values.get("mwi-guild-credit-live-market-v1");
  bridge.onMarketOrderBooksUpdated();
  assert.equal(values.get("mwi-guild-credit-live-market-v1"), saved);
  assert.equal(calls.length, 2);
  const freshStorage = storageApi.createPluginStorage({
    config,
    marketDataApi,
    storage: { getItem: (key) => values.get(key) }
  });
  const restored = freshStorage.loadSavedLiveMarketData();
  assert.equal(restored.valid, true);
  assert.equal(restored.revision, 1);
  assert.equal(restored.liveData["/items/beast_hide"].levels["0"].a, 51);
});

test("旧桥接相同市场消息去重，但新到达时间允许相同报价更新", () => {
  const bridge = {
    messages: [
      JSON.stringify({
        type: "market_item_order_books_updated",
        marketItemOrderBooks: {
          itemHrid: "/items/beast_hide",
          orderBooks: { 0: { asks: [{ price: 51, quantity: 10 }], bids: [{ price: 49, quantity: 10 }] } }
        }
      })
    ]
  };
  const { calls, gameData } = createHarness(bridge);
  assert.equal(gameData.hydrateBridgeData(), true);
  assert.equal(gameData.hydrateBridgeData(), false);
  bridge.marketObserverActive = true;
  bridge.marketOrderBookRevision = 1;
  bridge.marketOrderBooks = {
    hide: {
      revision: 1,
      receivedAt: Date.now() + 1,
      update: {
        itemHrid: "/items/beast_hide",
        levels: { 0: { a: 51, b: 49 } }
      }
    }
  };
  assert.equal(gameData.hydrateBridgeData(), true);
  assert.deepEqual(calls, ["persist", "market", "persist", "market"]);
});

test("一次补处理多条行情只保存和刷新一次，所有报价和最新修订都保留", () => {
  const bridge = {
    marketObserverActive: true,
    marketOrderBookRevision: 10,
    marketOrderBooks: Object.fromEntries(
      Array.from({ length: 10 }, (_, index) => [
        `item-${index}`,
        {
          revision: index + 1,
          receivedAt: Date.now(),
          update: { itemHrid: `/items/material_${index}`, levels: { 0: { a: index + 100 } } }
        }
      ])
    )
  };
  const { state, calls, gameData, pluginStorage } = createHarness(bridge);
  assert.equal(gameData.hydrateBridgeData(), true);
  assert.deepEqual(calls, ["persist", "market"]);
  assert.equal(state.marketBridgeRevision, 10);
  const restored = pluginStorage.loadSavedLiveMarketData();
  assert.equal(Object.keys(restored.liveData).length, 10);
  assert.equal(restored.revision, 10);
  for (let index = 0; index < 10; index += 1)
    assert.equal(restored.liveData[`/items/material_${index}`].levels[0].a, index + 100);
});

test("缺少可选初始化字段时复用解压结果，内容变化和损坏后恢复仍重新读取", () => {
  const lz = require("../src/vendor/lz-string.js");
  let parses = 0;
  let raw = lz.compressToUTF16(JSON.stringify({ itemDetailMap: { "/items/beast_hide": { name: "Hide" } } }));
  const sandbox = {
    window: {},
    MwiGuildStorageLZ: lz,
    JSON: {
      parse(text) {
        parses += 1;
        return JSON.parse(text);
      }
    }
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../src/runtime/game-data.js"), "utf8"), sandbox);
  const state = { conversionCache: new Map() };
  const gameData = sandbox.MwiGuildCreditGameData.createGameData({
    state,
    pageWindow: { localStorage: { getItem: () => raw } },
    ...gameStateApi.createGameStateAdapter(state)
  });
  assert.equal(gameData.hydrateLocalInitData(), true);
  const initialParses = parses;
  for (let index = 0; index < 10; index += 1) gameData.hydrateLocalInitData();
  assert.equal(parses, initialParses);
  state.itemDetails = null;
  assert.equal(gameData.hydrateLocalInitData(), true, "状态需要再次补齐时仍应用已解析数据");
  assert.equal(state.itemDetails["/items/beast_hide"].name, "Hide");
  assert.equal(parses, initialParses);
  raw = "broken";
  assert.equal(gameData.hydrateLocalInitData(), false);
  const brokenParses = parses;
  assert.equal(gameData.hydrateLocalInitData(), false);
  assert.equal(parses, brokenParses);
  raw = JSON.stringify({ guildBuildingMap: {} });
  assert.equal(gameData.hydrateLocalInitData(), true);
  assert.equal(state.guildBuildingLevelsComplete, true);
  assert.ok(parses > brokenParses);
});
