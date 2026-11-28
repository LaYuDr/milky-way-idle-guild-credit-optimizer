"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const config = require("../src/runtime/config.js");
const marketDataApi = require("../src/market-data.js");
const gameDataApi = require("../src/runtime/game-data.js");

function createSnapshotState() {
  return {
    snapshot: null,
    snapshotTimestamp: 0,
    marketSnapshotCandidateSignature: "",
    marketSnapshotCandidateTimestamp: 0,
    marketSnapshotCandidateConfirmations: 0,
    marketLiveData: Object.create(null),
    marketLiveRevision: 0,
    marketUpdateSignatures: Object.create(null),
    snapshotFetchedAt: 0,
    marketSnapshotForbiddenUntilByOrigin: Object.create(null),
    marketSnapshotFallbackActive: false,
    marketSnapshotFallbackError: ""
  };
}

function createSnapshotLoader(origin, fetchImpl, options = {}) {
  const state = Object.assign(createSnapshotState(), options.state);
  const gameData = gameDataApi.createGameData({
    state,
    pageWindow: { location: { origin, href: `${origin}/` }, localStorage: options.localStorage },
    document: {},
    marketDataApi,
    core: {},
    persistLiveMarketData() {},
    scheduleMarketDataRefresh() {},
    scheduleInventoryDataRefresh() {},
    scheduleGuildDataRefresh() {},
    persistMarketSnapshot: options.persistMarketSnapshot || (() => {}),
    persistMarketplaceRequestState: options.persistMarketplaceRequestState || (() => {}),
    resolveItemName: () => "",
    CREDIT_TYPES: [],
    fetchImpl: (url, init) =>
      url === "/game_data/market_values.json"
        ? (options.fetchValues || (() => ({ ok: false, status: 404 })))(url, init)
        : fetchImpl(url, init),
    MARKETPLACE_SNAPSHOT_PATH: config.MARKETPLACE_SNAPSHOT_PATH,
    MARKETPLACE_SNAPSHOT_ORIGINS: config.MARKETPLACE_SNAPSHOT_ORIGINS,
    MARKETPLACE_SNAPSHOT_MAX_AGE_MS: config.MARKETPLACE_SNAPSHOT_MAX_AGE_MS,
    MARKETPLACE_SNAPSHOT_REFRESH_COOLDOWN_MS: config.MARKETPLACE_SNAPSHOT_REFRESH_COOLDOWN_MS,
    MARKETPLACE_SNAPSHOT_FORBIDDEN_BACKOFF_MS: config.MARKETPLACE_SNAPSHOT_FORBIDDEN_BACKOFF_MS,
    now: options.now
  });
  return { state, gameData };
}

test("市场快照按当前域名、另一官方域名和备用接口顺序回退", async () => {
  const requests = [];
  const { state, gameData } = createSnapshotLoader("https://www.milkywayidlecn.com", async (url) => {
    requests.push(url);
    if (requests.length < 3) return { ok: false, status: 403 };
    return {
      ok: true,
      status: 200,
      json: async () => ({
        timestamp: "2026-08-19T14:06:01Z",
        marketData: { "/items/beast_hide": { 0: { a: 51, b: 49 } } }
      })
    };
  });

  const snapshot = await gameData.loadSnapshot(true);

  assert.deepEqual(requests, [
    "https://www.milkywayidlecn.com/game_data/marketplace.json",
    "https://www.milkywayidle.com/game_data/marketplace.json",
    "https://q7.nainai.eu.org/game_data/marketplace.json"
  ]);
  assert.equal(snapshot.marketData["/items/beast_hide"]["0"].a, 51);
  assert.equal(state.snapshot, snapshot);
});

test("非官方本地开发站点不会回退到生产域名", () => {
  assert.deepEqual(
    gameDataApi.marketplaceSnapshotUrls(
      { origin: "http://127.0.0.1:4173" },
      config.MARKETPLACE_SNAPSHOT_ORIGINS,
      config.MARKETPLACE_SNAPSHOT_PATH
    ),
    ["http://127.0.0.1:4173/game_data/marketplace.json"]
  );
});

test("所有快照源失败时保留各域名的 HTTP 状态", async () => {
  const { gameData } = createSnapshotLoader("https://www.milkywayidle.com", async () => ({
    ok: false,
    status: 403
  }));

  await assert.rejects(
    gameData.loadSnapshot(true),
    /www\.milkywayidle\.com: HTTP 403; www\.milkywayidlecn\.com: HTTP 403; q7\.nainai\.eu\.org: HTTP 403/
  );
});

test("新快照被 403 拒绝时返回已保存的旧快照", async () => {
  const requestedAt = Date.parse("2026-08-19T15:00:00Z");
  const oldSnapshot = {
    timestamp: Date.parse("2026-08-19T14:00:00Z"),
    marketData: marketDataApi.sanitizeMarketData({
      "/items/beast_hide": { 0: { a: 48, b: 46 } }
    })
  };
  let requests = 0;
  const { state, gameData } = createSnapshotLoader(
    "https://www.milkywayidle.com",
    async () => {
      requests += 1;
      return { ok: false, status: 403 };
    },
    {
      now: () => requestedAt,
      state: {
        snapshot: oldSnapshot,
        snapshotTimestamp: oldSnapshot.timestamp,
        snapshotFetchedAt: requestedAt - config.MARKETPLACE_SNAPSHOT_MAX_AGE_MS - 1
      }
    }
  );

  assert.equal(await gameData.loadSnapshot(false), oldSnapshot);
  assert.equal(requests, 3);
  assert.equal(state.marketSnapshotFallbackActive, true);
  assert.match(state.marketSnapshotFallbackError, /HTTP 403/);
});

test("有效本地快照在有效期内不发起网络请求", async () => {
  const requestedAt = Date.parse("2026-08-19T15:00:00Z");
  const cachedSnapshot = {
    timestamp: Date.parse("2026-08-19T14:55:00Z"),
    marketData: marketDataApi.sanitizeMarketData({
      "/items/beast_hide": { 0: { a: 50, b: 48 } }
    })
  };
  let requests = 0;
  const { gameData } = createSnapshotLoader(
    "https://www.milkywayidle.com",
    async () => {
      requests += 1;
      throw new Error("should not request");
    },
    {
      now: () => requestedAt,
      state: {
        snapshot: cachedSnapshot,
        snapshotTimestamp: cachedSnapshot.timestamp,
        snapshotFetchedAt: requestedAt - 1
      }
    }
  );

  assert.equal(await gameData.loadSnapshot(false), cachedSnapshot);
  assert.equal(requests, 0);
});

test("并发的市场快照读取合并为一次请求", async () => {
  let resolveResponse;
  let requests = 0;
  const responsePromise = new Promise((resolve) => {
    resolveResponse = resolve;
  });
  const { gameData } = createSnapshotLoader("https://www.milkywayidle.com", async () => {
    requests += 1;
    return responsePromise;
  });

  const first = gameData.loadSnapshot(false);
  const second = gameData.loadSnapshot(false);
  resolveResponse({
    ok: true,
    status: 200,
    json: async () => ({
      timestamp: "2026-08-19T14:06:01Z",
      marketData: { "/items/beast_hide": { 0: { a: 51, b: 49 } } }
    })
  });

  const [firstSnapshot, secondSnapshot] = await Promise.all([first, second]);
  assert.equal(firstSnapshot, secondSnapshot);
  assert.equal(requests, 1);
});

test("手动刷新在冷却期内复用刚取得的快照", async () => {
  let requestedAt = Date.parse("2026-08-19T15:00:00Z");
  const cacheModes = [];
  const { gameData } = createSnapshotLoader(
    "https://www.milkywayidle.com",
    async (_url, requestOptions) => {
      cacheModes.push(requestOptions.cache);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          timestamp: requestedAt,
          marketData: { "/items/beast_hide": { 0: { a: 51, b: 49 } } }
        })
      };
    },
    { now: () => requestedAt }
  );

  await gameData.loadSnapshot(false);
  await gameData.loadSnapshot(true);
  assert.deepEqual(cacheModes, ["default"]);

  requestedAt += config.MARKETPLACE_SNAPSHOT_REFRESH_COOLDOWN_MS + 1;
  await gameData.loadSnapshot(true);
  assert.deepEqual(cacheModes, ["default", "reload"]);
});

test("403 退避期内不重复请求已被拒绝的快照源", async () => {
  const requestedAt = Date.parse("2026-08-19T15:00:00Z");
  let requests = 0;
  const persisted = [];
  const { gameData } = createSnapshotLoader(
    "https://www.milkywayidle.com",
    async () => {
      requests += 1;
      return { ok: false, status: 403 };
    },
    {
      now: () => requestedAt,
      persistMarketplaceRequestState: (value) => persisted.push(JSON.parse(JSON.stringify(value)))
    }
  );

  await assert.rejects(gameData.loadSnapshot(false), /HTTP 403/);
  await assert.rejects(gameData.loadSnapshot(false), /HTTP 403 backoff/);
  assert.equal(requests, 3);
  assert.equal(persisted.length >= 2, true);
});

test("未打开的物品可按官方同级估值过滤，服务器下限与无区间状态优先", async () => {
  const time = Date.now();
  const item = "/items/beast_hide";
  const quotes = { 0: { a: 17, b: 39 }, 1: { a: 145, b: 88 }, 2: { b: 1 } };
  let requests = 0;
  const { gameData, state } = createSnapshotLoader(
    "https://www.milkywayidle.com",
    async () => ({
      ok: true,
      json: async () => ({ timestamp: time, marketData: { [item]: quotes } })
    }),
    {
      now: () => time,
      fetchValues: async () => {
        requests++;
        return {
          ok: true,
          json: async () => ({ marketValuesVersion: time, marketItemValues: { beast_hide: [46, 100] } })
        };
      }
    }
  );
  await Promise.all([gameData.loadSnapshot(false), gameData.loadSnapshot(false)]);
  assert.equal(requests, 1);
  assert.equal(gameData.snapshotOrderBook(item, "b"), null);
  assert.equal(gameData.snapshotPrice(item, "a"), 17);
  assert.equal(gameData.snapshotPrice(item, "b", 1), null);
  assert.equal(gameData.snapshotPrice(item, "b", 2), 1);
  state.snapshot.marketData[item][0].b = 40;
  assert.equal(gameData.snapshotPrice(item, "b"), 40);
  for (const min of [20, 0]) {
    const update = marketDataApi.normalizeMarketOrderBooksUpdate({
      itemHrid: item,
      bids: [{ price: 22, quantity: 1 }],
      priceBandMin: min
    });
    marketDataApi.applyLiveMarketUpdate(state.marketLiveData, update, { revision: 1, receivedAt: time });
    state.marketLiveData = marketDataApi.restoreLiveMarketData(
      marketDataApi.serializeLiveMarketData(state.marketLiveData, { revision: 1 })
    ).liveData;
    assert.equal(gameData.snapshotPrice(item, "b"), 22);
  }
});

test("游戏更新估值缓存后，已缓存的行情也会使用新估值", async () => {
  const lz = require("../src/vendor/lz-string.js");
  const time = Date.now();
  let version = time - 1000;
  let value = 46;
  let requests = 0;
  const item = "/items/beast_hide";
  const { gameData } = createSnapshotLoader(
    "https://www.milkywayidle.com",
    async () => ({
      ok: true,
      json: async () => ({ timestamp: time, marketData: { [item]: { 0: { b: 40 } } } })
    }),
    {
      now: () => time,
      localStorage: {
        getItem: () =>
          lz.compressToUTF16(
            JSON.stringify({ marketValuesVersion: version, marketItemValues: { [item]: { 0: value } } })
          )
      },
      fetchValues: () => {
        requests++;
        throw new Error("unavailable");
      }
    }
  );
  await gameData.loadSnapshot(false);
  assert.equal(gameData.snapshotPrice(item, "b"), 40);
  version++;
  value = 100;
  await gameData.loadSnapshot(false);
  assert.equal(gameData.snapshotPrice(item, "b"), null);
  assert.equal(requests, 0);
});
