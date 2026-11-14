"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const marketData = require("../src/market-data.js");

function harness() {
  const timers = new Map();
  const writes = [];
  let clock = 0;
  let serial = 0;
  let traversals = 0;
  let trialMessages = 0;
  class Socket {
    constructor(url) {
      this.url = url;
    }
    addEventListener(_type, callback) {
      this.receive = (data) => callback({ data });
    }
  }
  const window = {
    WebSocket: Socket,
    document: {
      documentElement: {
        setAttribute(_name, value) {
          writes.push(JSON.parse(value));
        }
      }
    },
    setTimeout(callback, delay) {
      const id = ++serial;
      timers.set(id, { callback, at: clock + delay });
      return id;
    },
    MwiGuildCreditMarketData: marketData,
    MwiGuildTrialHistory: {
      updateContext(previous) {
        trialMessages++;
        return previous;
      },
      completedSnapshots() {
        return [];
      }
    }
  };
  const instrumentedObject = new Proxy(Object, {
    get(target, key) {
      if (key === "values")
        return (value) => {
          traversals++;
          return Object.values(value);
        };
      return Reflect.get(target, key);
    }
  });
  vm.runInNewContext(fs.readFileSync(require.resolve("../src/bridge.js"), "utf8"), {
    window,
    URL,
    Object: instrumentedObject
  });
  const socket = new window.WebSocket("wss://api.milkywayidle.com/ws");
  const tick = (ms) => {
    clock += ms;
    for (const [id, timer] of timers) {
      if (timer.at <= clock) {
        timers.delete(id);
        timer.callback();
      }
    }
  };
  return {
    bridge: window.__mwiGuildCreditBridge,
    receive: (value) => socket.receive(typeof value === "string" ? value : JSON.stringify(value)),
    writes,
    timers,
    tick,
    traversals: () => traversals,
    trialMessages: () => trialMessages
  };
}

test("unrelated socket bursts skip guild traversal and coalesce diagnostic DOM writes without delaying messages", () => {
  const h = harness();
  const before = h.writes.length;
  const message = { type: "combat_updated", entries: Array.from({ length: 500 }, (_, id) => ({ id, damage: 123 })) };
  for (let i = 0; i < 200; i++) h.receive(message);
  assert.equal(h.traversals(), 0);
  assert.equal(h.bridge.diagnostics.messageCount, 200);
  assert.equal(h.bridge.messages.length, 80);
  assert.equal(h.trialMessages(), 200, "trial processing is not filtered by the guild-data gate");
  assert.equal(h.writes.length, before);
  assert.equal(h.timers.size, 1);
  h.tick(249);
  assert.equal(h.writes.length, before);
  h.tick(1);
  assert.equal(h.writes.length, before + 1);
  assert.equal(h.writes.at(-1).messageCount, 200);
  h.receive("heartbeat");
  h.tick(250);
  assert.equal(h.writes.at(-1).lastMessageType, "non_json");
  assert.equal(h.writes.at(-1).messageCount, 201);
});

test("market and inventory subscribers run immediately while diagnostic attributes wait", () => {
  const h = harness();
  let marketUpdates = 0;
  let inventoryUpdates = 0;
  h.bridge.onMarketOrderBooksUpdated = () => marketUpdates++;
  h.bridge.onCharacterItemsUpdated = () => inventoryUpdates++;
  const before = h.writes.length;
  h.receive({
    type: "market_item_order_books_updated",
    marketItemOrderBooks: {
      itemHrid: "/items/apple",
      orderBooks: { 0: { asks: [{ price: 8, quantity: 2 }], bids: [{ price: 7, quantity: 3 }] } }
    }
  });
  assert.equal(marketUpdates, 1);
  assert.equal(h.bridge.marketOrderBookRevision, 1);
  h.receive({
    type: "future_message_type",
    wrapper: {
      deeper: {
        characterItems: [{ itemHrid: "/items/apple", itemLocationHrid: "/item_locations/inventory", count: 4 }]
      }
    }
  });
  assert.equal(inventoryUpdates, 1);
  assert.equal(h.bridge.characterItems[0].count, 4);
  assert.equal(h.writes.length, before);
  h.tick(250);
  assert.equal(h.writes.length, before + 1);
  assert.equal(h.writes.at(-1).marketOrderBookRevision, 1);
  assert.equal(h.writes.at(-1).characterItemsRevision, 1);
});

test("escaped property names and zero-valued week updates retain the full guild-data path", () => {
  const h = harness();
  h.receive('{"unknown":{"\\u0067uildPoints":0,"lifetimeGuildPoints":12,"guildID":"7"}}');
  assert.equal(h.bridge.guildPointSummary.availablePoints, 0);
  h.receive('{"wrapper":{"\\u0063urrentWeekPoints":0}}');
  assert.equal(h.bridge.guildCurrentWeekPoints, 0);
  h.receive({ unknown: { currentWeekStartAt: "2026-11-16T00:00:00Z" } });
  assert.equal(h.bridge.guildWeekStartAt, Date.parse("2026-11-16T00:00:00Z"));
  assert.equal(h.bridge.guildCurrentWeekPoints, null);
});

for (const [keys, field] of [
  [["itemDetailMap", "itemDetailDict"], "itemDetails"],
  [["guildBuffDetailMap", "guildBuffDetailDict"], "guildBuffDetails"],
  [
    [
      "characterGuildBuffMap",
      "characterGuildBuffDict",
      "characterGuildBuffs",
      "characterGuildBuffLevelMap",
      "characterGuildBuffLevelDict"
    ],
    "guildBuffLevels"
  ],
  [
    [
      "guildShrineMap",
      "guildShrineDict",
      "guildShrines",
      "guildShrineLevelMap",
      "guildShrineLevelDict",
      "guildShrineLevels"
    ],
    "guildShrineLevels"
  ],
  [
    [
      "guildBuildingMap",
      "guildBuildingDict",
      "guildBuildings",
      "guildBuildingLevelMap",
      "guildBuildingLevelDict",
      "guildBuildingLevels"
    ],
    "guildBuildingLevels"
  ],
  [["guildShrineDetailMap", "guildShrineDetailDict", "guildShrineDetails"], "guildShrineDetails"],
  [["guildBuildingDetailMap", "guildBuildingDetailDict", "guildBuildingDetails"], "guildBuildingDetails"]
]) {
  test(`unknown message envelopes preserve ${field} aliases`, () => {
    for (const key of keys) {
      const h = harness();
      h.receive({ type: "new_server_shape", nested: { [key]: { example: { level: 2 } } } });
      assert.equal(h.bridge[field].example.level, 2, key);
    }
  });
}
