"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function createHarness() {
  let observer;
  let marketReads = 0;
  const timers = [];
  const node = (text = "", children = [], market = false) => {
    const element = {
      nodeType: 1,
      isConnected: true,
      children,
      queries: 0,
      get textContent() {
        return text + children.map((child) => child.textContent).join("");
      },
      set textContent(value) {
        text = value;
      },
      matches: () => market,
      closest() {
        return market ? this : this.parentElement?.closest() || null;
      },
      querySelector() {
        return children.find((child) => child.matches() || child.querySelector()) || null;
      },
      querySelectorAll() {
        this.queries += 1;
        return children.flatMap((child) => [child, ...child.querySelectorAll()]);
      }
    };
    for (const child of children) child.parentElement = child.parentNode = element;
    return element;
  };
  const value = node("9,648");
  const points = node("本周公会点数: ", [value]);
  const counter = node("Counter 0");
  const body = node("", [points, counter]);
  const document = node("", [body]);
  document.body = body;
  document.documentElement = { setAttribute() {} };
  // A document does not itself have element textContent.
  Object.defineProperty(document, "textContent", { value: null });
  const window = {
    document,
    MutationObserver: class {
      constructor(callback) {
        observer = callback;
      }
      observe() {}
    },
    setTimeout(callback) {
      timers.push(callback);
      return timers.length;
    },
    MwiGuildCreditMarketDom: {
      readMarketDomSnapshot() {
        marketReads += 1;
        return null;
      }
    }
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../src/bridge.js"), "utf8"), { window });
  const flush = () => {
    for (const callback of timers.splice(0)) callback();
  };
  flush();
  return {
    window,
    document,
    body,
    points,
    value,
    counter,
    node,
    flush,
    mutate: (records) => observer(records),
    marketReads: () => marketReads
  };
}

test("无关文字变化不再扫描整页或读取市场，拆分标签的点数仍能更新", () => {
  const h = createHarness();
  const bridge = h.window.__mwiGuildCreditBridge;
  assert.equal(bridge.guildCurrentWeekPoints, 9648);
  const queries = h.document.queries;
  for (let index = 0; index < 20; index += 1) {
    h.counter.textContent = String(index);
    h.mutate([{ target: { nodeType: 3, parentElement: h.counter }, addedNodes: [] }]);
    h.flush();
  }
  assert.equal(h.document.queries, queries);
  assert.equal(h.marketReads(), 1);
  assert.equal(bridge.guildCurrentWeekPoints, 9648);
  h.value.textContent = "9,700";
  h.mutate([{ target: { nodeType: 3, parentElement: h.value }, addedNodes: [] }]);
  h.flush();
  assert.equal(bridge.guildCurrentWeekPoints, 9700);
});

test("新挂载的公会和市场子树会被读取，同一批行情 DOM 变化只扫描一次", () => {
  const h = createHarness();
  const subtree = h.node("", [h.node("Guild Points This Week: 10,000")]);
  subtree.parentNode = subtree.parentElement = h.body;
  h.mutate([{ target: h.body, addedNodes: [subtree] }]);
  h.flush();
  assert.equal(h.window.__mwiGuildCreditBridge.guildCurrentWeekPoints, 10000);
  assert.equal(h.marketReads(), 1);
  const market = h.node("", [], true);
  market.parentNode = market.parentElement = h.body;
  h.mutate([{ target: h.body, addedNodes: [market] }]);
  for (let index = 0; index < 10; index += 1) h.mutate([{ target: market, addedNodes: [] }]);
  h.flush();
  assert.equal(h.marketReads(), 2);
});
