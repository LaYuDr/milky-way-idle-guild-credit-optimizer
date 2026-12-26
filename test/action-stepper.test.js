"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const stepper = require("../src/action-stepper.js");

const CREDIT_ORDER = [
  "/items/green_guild_credit",
  "/items/brown_guild_credit",
  "/items/white_guild_credit",
  "/items/blue_guild_credit"
];

function createFakeClock() {
  let now = 10000;
  let nextId = 1;
  const timers = new Map();
  return {
    now: () => now,
    setTimeout(fn, delay) {
      const id = nextId++;
      timers.set(id, { fn, at: now + delay, interval: 0 });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    setInterval(fn, delay) {
      const id = nextId++;
      timers.set(id, { fn, at: now + delay, interval: delay });
      return id;
    },
    clearInterval(id) {
      timers.delete(id);
    },
    advance(ms) {
      const target = now + ms;
      while (true) {
        let earliest = null;
        for (const [id, entry] of timers) {
          if (entry.at <= target && (!earliest || entry.at < earliest.entry.at)) earliest = { id, entry };
        }
        if (!earliest) break;
        now = earliest.entry.at;
        if (earliest.entry.interval > 0) {
          earliest.entry.at += earliest.entry.interval;
        } else {
          timers.delete(earliest.id);
        }
        earliest.entry.fn();
      }
      now = target;
    }
  };
}

function createBridgeFixture({ state = {}, props = {}, methods = {} } = {}) {
  const calls = [];
  const node = {
    state,
    props,
    handleExchangeGuildCredits:
      methods.handleExchangeGuildCredits === null ? undefined : (...args) => calls.push(["exchange", ...args]),
    handleBuyGuildBuff: methods.handleBuyGuildBuff === null ? undefined : (...args) => calls.push(["buyBuff", ...args]),
    handleGoToMarketplace:
      methods.handleGoToMarketplace === null ? undefined : (...args) => calls.push(["goMarket", ...args])
  };
  let socketListener = null;
  class FakeWebSocket {
    constructor(url) {
      this.url = url;
    }
    addEventListener(type, listener) {
      if (type === "message") socketListener = listener;
    }
  }
  const root = { __reactContainer$test: { current: { child: { stateNode: node } } } };
  const page = {
    WebSocket: FakeWebSocket,
    document: { getElementById: () => root },
    setTimeout: () => 1,
    clearTimeout: () => {}
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../src/bridge.js"), "utf8"), { window: page, URL });
  new page.WebSocket("wss://api.milkywayidlecn.com/ws");
  return {
    bridge: page.__mwiGuildCreditBridge,
    node,
    calls,
    receive(payload) {
      socketListener({ data: JSON.stringify(payload) });
    }
  };
}

test("库存计数严格过滤 +0、背包位置与锁定标记，非 0 锁定区间不误伤 +0", () => {
  const items = [
    { itemHrid: "/items/beast_hide", itemLocationHrid: "/item_locations/inventory", enhancementLevel: 0, count: 10 },
    { itemHrid: "/items/beast_hide", itemLocationHrid: "/item_locations/inventory", enhancementLevel: 1, count: 50 },
    { itemHrid: "/items/beast_hide", itemLocationHrid: "/item_locations/equipment", enhancementLevel: 0, count: 99 },
    { itemHrid: "/items/beast_hide", itemLocationHrid: "/item_locations/inventory", count: 5 }
  ];
  assert.equal(stepper.unlockedUnenhancedCount(items, "/items/beast_hide", null), 15);
  assert.equal(
    stepper.unlockedUnenhancedCount(items, "/items/beast_hide", {
      "/items/beast_hide": { lock: [{ min: 1, max: 20 }] }
    }),
    15
  );
  assert.equal(
    stepper.unlockedUnenhancedCount(items, "/items/beast_hide", {
      "/items/beast_hide": { lock: [{ min: 0, max: 0 }] }
    }),
    0
  );
  assert.equal(
    stepper.unlockedUnenhancedCount(items, "/items/beast_hide", {
      "/items/beast_hide": { lock: [{ min: 0, max: 10 }] }
    }),
    0
  );
});

test("神龛两阶段步进器：严格逐色兑换→等待确认→逐级升级（绝不自动连发）", () => {
  const clock = createFakeClock();
  const listeners = new Set();
  const calls = [];
  const state = {
    guildStatus: "member",
    plans: [
      {
        guildBuffHrid: "/guild_buffs/tempo_skilling",
        shrineHrid: "/guild_shrines/tempo",
        domain: "life",
        label: "节奏神龛（生活）",
        currentLevel: 10,
        targetLevel: 12,
        cap: 15
      }
    ],
    estimate: {
      rows: [
        { itemHrid: "/items/blue_guild_credit", required: 20, owned: 0, missing: 20, remainingMissing: 20 },
        { itemHrid: "/items/green_guild_credit", required: 120, owned: 0, missing: 120, remainingMissing: 120 },
        { itemHrid: "/items/guild_token", required: 50, owned: 50, missing: 0, shrineRequired: 50 }
      ]
    },
    creditMaterialPlans: {
      "/items/green_guild_credit": {
        itemHrid: "/items/beast_hide",
        itemCount: 2,
        creditCount: 1,
        batches: 120,
        requiredItems: 240,
        actualCredits: 120
      },
      "/items/blue_guild_credit": {
        itemHrid: "/items/eye_essence",
        itemCount: 5,
        creditCount: 1,
        batches: 20,
        requiredItems: 100,
        actualCredits: 20
      }
    },
    creditOrder: CREDIT_ORDER,
    characterItems: [
      { itemHrid: "/items/beast_hide", itemLocationHrid: "/item_locations/inventory", enhancementLevel: 0, count: 300 },
      {
        itemHrid: "/items/eye_essence",
        itemLocationHrid: "/item_locations/inventory",
        enhancementLevel: 0,
        count: 200
      },
      { itemHrid: "/items/guild_token", itemLocationHrid: "/item_locations/inventory", enhancementLevel: 0, count: 50 }
    ],
    characterItemMarks: {},
    guildBuffLevels: { "/guild_buffs/tempo_skilling": { level: 10 } },
    guildBuffLevelsKnown: true,
    capabilities: { canExchangeGuildCredits: true, canBuyGuildBuff: true, canGoToMarketplace: true }
  };

  const controller = stepper.createShrineStepperController({
    getSnapshot: () => ({
      ...state,
      plans: state.plans.map((p) => ({
        ...p,
        currentLevel: stepper.readBuffLevel(state.guildBuffLevels, p.guildBuffHrid)
      })),
      estimate: stepper.reconcileShrineEstimateWithLiveInventory(
        state.estimate,
        state.characterItems,
        state.characterItemMarks
      )
    }),
    exchangeGuildCredits: (itemHrid, creditHrid, batches) => {
      calls.push(["exchange", itemHrid, creditHrid, batches]);
      return true;
    },
    buyGuildBuff: (buffHrid, currentLevel) => {
      calls.push(["buyBuff", buffHrid, currentLevel]);
      return true;
    },
    openMarketplace: (itemHrid, qty) => {
      calls.push(["market", itemHrid, qty]);
      return true;
    },
    subscribePacket: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    ...clock
  });

  // Step 1: Must pick green credit before blue credit (CREDIT_TYPES order).
  let view = controller.getView();
  assert.equal(view.phase, "exchange_credit");
  assert.equal(view.nextStep.creditItemHrid, "/items/green_guild_credit");
  assert.equal(view.nextStep.batchCount, 120);
  assert.equal(view.nextStep.spendItems, 240);

  assert.equal(controller.trigger(), true);
  assert.deepEqual(calls, [["exchange", "/items/beast_hide", "/items/green_guild_credit", 120]]);
  assert.equal(controller.isInFlight(), true);
  // Clicking while inFlight must be ignored.
  assert.equal(controller.trigger(), false);
  assert.equal(calls.length, 1);

  // Confirm green credit exchange via inventory update.
  state.characterItems[0].count = 60;
  state.characterItems.push({
    itemHrid: "/items/green_guild_credit",
    itemLocationHrid: "/item_locations/inventory",
    enhancementLevel: 0,
    count: 120
  });
  for (const fn of listeners) fn("items_updated", {});
  assert.equal(controller.isInFlight(), false);
  // Must NOT auto-fire blue credit exchange!
  assert.equal(calls.length, 1);

  // Step 2: Advances to blue credit.
  view = controller.getView();
  assert.equal(view.phase, "exchange_credit");
  assert.equal(view.nextStep.creditItemHrid, "/items/blue_guild_credit");
  assert.equal(view.nextStep.batchCount, 20);
  assert.equal(controller.trigger(), true);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], ["exchange", "/items/eye_essence", "/items/blue_guild_credit", 20]);

  // Confirm blue credit exchange.
  state.characterItems[1].count = 100;
  state.characterItems.push({
    itemHrid: "/items/blue_guild_credit",
    itemLocationHrid: "/item_locations/inventory",
    enhancementLevel: 0,
    count: 20
  });
  for (const fn of listeners) fn("items_updated", {});
  assert.equal(controller.isInFlight(), false);
  assert.equal(calls.length, 2);

  // Step 3 (Phase B): Credits ready -> buy buff Lv 10 -> 11, passing currentLevel = 10!
  view = controller.getView();
  assert.equal(view.phase, "buy_buff");
  assert.equal(view.nextStep.guildBuffHrid, "/guild_buffs/tempo_skilling");
  assert.equal(view.nextStep.currentLevel, 10);
  assert.equal(view.nextStep.nextLevel, 11);
  assert.equal(view.nextStep.remainingSteps, 2);

  assert.equal(controller.trigger(), true);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[2], ["buyBuff", "/guild_buffs/tempo_skilling", 10]);
  assert.equal(controller.isInFlight(), true);

  // Confirm level 11 -> must NOT auto-fire level 11 -> 12!
  state.guildBuffLevels["/guild_buffs/tempo_skilling"].level = 11;
  for (const fn of listeners) fn("character_guild_buffs_updated", {});
  assert.equal(controller.isInFlight(), false);
  assert.equal(calls.length, 3);

  // Step 4: Buy buff Lv 11 -> 12, passing currentLevel = 11.
  view = controller.getView();
  assert.equal(view.phase, "buy_buff");
  assert.equal(view.nextStep.currentLevel, 11);
  assert.equal(view.nextStep.remainingSteps, 1);
  assert.equal(controller.trigger(), true);
  assert.deepEqual(calls[3], ["buyBuff", "/guild_buffs/tempo_skilling", 11]);

  state.guildBuffLevels["/guild_buffs/tempo_skilling"].level = 12;
  for (const fn of listeners) fn("character_guild_buffs_updated", {});
  assert.equal(controller.getView().phase, "complete");
  controller.dispose();
});

test("神龛步进器保护锁定物品、+1 强化装备、代币底仓，材料不足降级跳转市场", () => {
  const base = {
    guildStatus: "member",
    plans: [
      {
        guildBuffHrid: "/guild_buffs/tempo_skilling",
        shrineHrid: "/guild_shrines/tempo",
        domain: "life",
        label: "节奏神龛（生活）",
        currentLevel: 0,
        targetLevel: 1,
        cap: 5
      }
    ],
    creditOrder: CREDIT_ORDER,
    guildBuffLevelsKnown: true,
    capabilities: { canExchangeGuildCredits: true, canBuyGuildBuff: true, canGoToMarketplace: true }
  };

  // Locked +0 recommended item must block exchange and never send to market blindly.
  const locked = stepper.planShrineStep({
    ...base,
    estimate: {
      rows: [{ itemHrid: "/items/green_guild_credit", required: 10, owned: 0, missing: 10, remainingMissing: 10 }]
    },
    creditMaterialPlans: {
      "/items/green_guild_credit": {
        itemHrid: "/items/beast_hide",
        itemCount: 2,
        creditCount: 1,
        batches: 10,
        requiredItems: 20,
        actualCredits: 10
      }
    },
    characterItems: [
      { itemHrid: "/items/beast_hide", itemLocationHrid: "/item_locations/inventory", enhancementLevel: 0, count: 100 }
    ],
    characterItemMarks: { "/items/beast_hide": { lock: [{ min: 0, max: 0 }] } }
  });
  assert.equal(locked.phase, "blocked");
  assert.equal(locked.blockReason, "item_locked");
  assert.equal(locked.canExecute, false);

  // Inventory has only +1 enhanced items -> degrade to open_market with hasEnhancedOnly flag.
  const enhancedOnly = stepper.planShrineStep({
    ...base,
    estimate: {
      rows: [{ itemHrid: "/items/green_guild_credit", required: 10, owned: 0, missing: 10, remainingMissing: 10 }]
    },
    creditMaterialPlans: {
      "/items/green_guild_credit": {
        itemHrid: "/items/beast_hide",
        itemCount: 2,
        creditCount: 1,
        batches: 10,
        requiredItems: 20,
        actualCredits: 10
      }
    },
    characterItems: [
      { itemHrid: "/items/beast_hide", itemLocationHrid: "/item_locations/inventory", enhancementLevel: 1, count: 500 }
    ],
    characterItemMarks: {}
  });
  assert.equal(enhancedOnly.phase, "open_market");
  assert.equal(enhancedOnly.canExecute, true);
  assert.equal(enhancedOnly.nextStep.kind, "open_market");
  assert.equal(enhancedOnly.nextStep.itemHrid, "/items/beast_hide");
  assert.equal(enhancedOnly.nextStep.buyQuantity, 20);
  assert.equal(enhancedOnly.nextStep.hasEnhancedOnly, true);

  // Guild token reserve protection: shrineRequired = 100, owned = 105 -> only 5 spendable (NOT 20!).
  const tokenPartial = stepper.planShrineStep({
    ...base,
    estimate: {
      rows: [
        {
          itemHrid: "/items/green_guild_credit",
          required: 200,
          owned: 0,
          missing: 200,
          guildTokenExchange: {
            batches: 20,
            guildTokenCount: 1,
            creditCount: 10,
            requiredGuildTokens: 20,
            actualCredits: 200
          }
        },
        {
          itemHrid: "/items/guild_token",
          required: 120,
          owned: 105,
          missing: 15,
          shrineRequired: 100
        }
      ]
    },
    creditMaterialPlans: {},
    characterItems: [
      { itemHrid: "/items/guild_token", itemLocationHrid: "/item_locations/inventory", enhancementLevel: 0, count: 105 }
    ],
    characterItemMarks: {}
  });
  assert.equal(tokenPartial.phase, "exchange_credit");
  assert.equal(tokenPartial.nextStep.itemHrid, "/items/guild_token");
  assert.equal(tokenPartial.nextStep.batchCount, 5);
  assert.equal(tokenPartial.nextStep.spendItems, 5);

  // Owned == shrineRequired (100) -> 0 spendable tokens -> blocked with token_reserve!
  const tokenProtected = stepper.planShrineStep({
    ...base,
    estimate: {
      rows: [
        {
          itemHrid: "/items/green_guild_credit",
          required: 200,
          owned: 0,
          missing: 200,
          guildTokenExchange: {
            batches: 20,
            guildTokenCount: 1,
            creditCount: 10,
            requiredGuildTokens: 20,
            actualCredits: 200
          }
        },
        {
          itemHrid: "/items/guild_token",
          required: 120,
          owned: 100,
          missing: 20,
          shrineRequired: 100
        }
      ]
    },
    creditMaterialPlans: {},
    characterItems: [
      { itemHrid: "/items/guild_token", itemLocationHrid: "/item_locations/inventory", enhancementLevel: 0, count: 100 }
    ],
    characterItemMarks: {}
  });
  assert.equal(tokenProtected.phase, "blocked");
  assert.equal(tokenProtected.blockReason, "token_reserve");
  assert.equal(tokenProtected.canExecute, false);

  // Batch count clamped to 1e6 max.
  const clamped = stepper.planShrineStep({
    ...base,
    estimate: {
      rows: [
        {
          itemHrid: "/items/green_guild_credit",
          required: 2_500_000,
          owned: 0,
          missing: 2_500_000,
          remainingMissing: 2_500_000
        }
      ]
    },
    creditMaterialPlans: {
      "/items/green_guild_credit": {
        itemHrid: "/items/beast_hide",
        itemCount: 1,
        creditCount: 1,
        batches: 2_500_000,
        requiredItems: 2_500_000,
        actualCredits: 2_500_000
      }
    },
    characterItems: [
      {
        itemHrid: "/items/beast_hide",
        itemLocationHrid: "/item_locations/inventory",
        enhancementLevel: 0,
        count: 5_000_000
      }
    ]
  });
  assert.equal(clamped.phase, "exchange_credit");
  assert.equal(clamped.nextStep.batchCount, 1_000_000);
});

test("神龛步进器在服务端 error 包与 3s 超时后立即解锁并报错，不自动重试", () => {
  const clock = createFakeClock();
  const listeners = new Set();
  let calls = 0;
  const snap = {
    guildStatus: "member",
    plans: [
      {
        guildBuffHrid: "/guild_buffs/tempo_skilling",
        shrineHrid: "/guild_shrines/tempo",
        domain: "life",
        label: "节奏神龛（生活）",
        currentLevel: 3,
        targetLevel: 4,
        cap: 10
      }
    ],
    estimate: { rows: [] },
    creditMaterialPlans: {},
    creditOrder: CREDIT_ORDER,
    characterItems: [],
    guildBuffLevels: { "/guild_buffs/tempo_skilling": { level: 3 } },
    guildBuffLevelsKnown: true,
    capabilities: { canBuyGuildBuff: true }
  };

  const controller = stepper.createShrineStepperController({
    getSnapshot: () => snap,
    buyGuildBuff: () => {
      calls += 1;
      return true;
    },
    subscribePacket: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    ...clock
  });

  // Error packet unlocks immediately.
  assert.equal(controller.trigger(), true);
  assert.equal(controller.isInFlight(), true);
  for (const fn of listeners) fn("error", { type: "error", message: "Insufficient credits" });
  assert.equal(controller.isInFlight(), false);
  assert.equal(controller.getView().notice.key, "shrineStepServerError");
  assert.equal(controller.getView().notice.values.message, "Insufficient credits");
  assert.equal(calls, 1);

  // Timeout unlocks after 3000ms.
  assert.equal(controller.trigger(), true);
  assert.equal(controller.isInFlight(), true);
  clock.advance(2999);
  assert.equal(controller.isInFlight(), true);
  clock.advance(1);
  assert.equal(controller.isInFlight(), false);
  assert.equal(controller.getView().notice.key, "shrineStepTimeout");
  assert.equal(calls, 2);

  // Reset clears notice cleanly.
  assert.equal(controller.reset(), true);
  assert.equal(controller.getView().notice, null);
  controller.dispose();
});

test("bridge 严格校验单次神龛动作参数边界、锁标记、乐观等级与 error 包订阅", () => {
  const f = createBridgeFixture({
    state: {
      character: { id: 7 },
      guild: { id: 99, guildPoints: 3000 },
      characterItemMap: new Map([
        [
          "1",
          {
            itemHrid: "/items/beast_hide",
            itemLocationHrid: "/item_locations/inventory",
            enhancementLevel: 0,
            count: 20
          }
        ],
        [
          "2",
          {
            itemHrid: "/items/locked_item",
            itemLocationHrid: "/item_locations/inventory",
            enhancementLevel: 0,
            count: 20
          }
        ],
        [
          "3",
          {
            itemHrid: "/items/enhanced_only",
            itemLocationHrid: "/item_locations/inventory",
            enhancementLevel: 2,
            count: 20
          }
        ]
      ]),
      characterItemMarkDict: {
        "/items/locked_item": { lock: [{ min: 0, max: 0 }] }
      },
      characterGuildBuffDict: {
        "/guild_buffs/tempo_skilling": { level: 5 }
      }
    }
  });

  // Capabilities & live snapshot.
  const live = f.bridge.readLiveGuildState();
  assert.equal(live.guildStatus, "member");
  assert.equal(live.guildId, "99");
  assert.equal(live.capabilities.canExchangeGuildCredits, true);
  assert.equal(live.capabilities.canBuyGuildBuff, true);
  assert.equal(live.capabilities.canGoToMarketplace, true);

  // exchangeGuildCredits boundary checks.
  assert.equal(f.bridge.exchangeGuildCredits("/items/beast_hide", "/items/green_guild_credit", 0), false);
  assert.equal(f.bridge.exchangeGuildCredits("/items/beast_hide", "/items/green_guild_credit", 1_000_001), false);
  assert.equal(f.bridge.exchangeGuildCredits("/items/beast_hide", "/items/green_guild_credit", 1.5), false);
  assert.equal(f.bridge.exchangeGuildCredits("/items/beast_hide", "/items/guild_token", 1), false);
  assert.equal(f.bridge.exchangeGuildCredits("/items/locked_item", "/items/green_guild_credit", 1), false);
  assert.equal(f.bridge.exchangeGuildCredits("/items/enhanced_only", "/items/green_guild_credit", 1), false);
  assert.equal(f.bridge.exchangeGuildCredits("/items/beast_hide", "/items/green_guild_credit", 5), true);
  assert.deepEqual(f.calls.at(-1), ["exchange", "/items/beast_hide", 0, "/items/green_guild_credit", 5]);

  // buyGuildBuff optimistic concurrency check (strictly currentLevel).
  assert.equal(f.bridge.buyGuildBuff("/guild_buffs/tempo_skilling", 6), false); // stale/wrong level!
  assert.equal(f.bridge.buyGuildBuff("/guild_buffs/tempo_skilling", 5), true);
  assert.deepEqual(f.calls.at(-1), ["buyBuff", "/guild_buffs/tempo_skilling", 5]);

  // Server error packet captured and broadcast to subscribePacket + onServerError.
  const packets = [];
  let serverError = null;
  f.bridge.onServerError = (err) => {
    serverError = err;
  };
  const unsub = f.bridge.subscribePacket((type, msg) => packets.push([type, msg.message || ""]));
  f.receive({ type: "error", message: "Action failed" });
  assert.equal(serverError.message, "Action failed");
  assert.equal(f.bridge.serverErrorRevision, 1);
  assert.deepEqual(packets, [["error", "Action failed"]]);
  unsub();
});
