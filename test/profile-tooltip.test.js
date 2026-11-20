"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const profileTooltipApi = require("../src/ui/profile-tooltip.js");

function createFakeElement(tag = "div") {
  const attributes = new Map();
  const listeners = new Map();
  const children = [];
  const el = {
    tagName: tag.toUpperCase(),
    id: "",
    className: "",
    textContent: "",
    dataset: {},
    style: {},
    isConnected: true,
    parentElement: null,
    children,
    setAttribute(name, value) {
      attributes.set(name, String(value));
    },
    getAttribute(name) {
      return attributes.has(name) ? attributes.get(name) : null;
    },
    removeAttribute(name) {
      attributes.delete(name);
    },
    addEventListener(type, handler) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(handler);
    },
    removeEventListener(type, handler) {
      listeners.get(type)?.delete(handler);
    },
    dispatch(type, event = {}) {
      for (const handler of [...(listeners.get(type) || [])]) handler(event);
    },
    appendChild(child) {
      child.parentElement = el;
      child.isConnected = true;
      children.push(child);
      return child;
    },
    remove() {
      el.isConnected = false;
      if (el.parentElement) {
        const index = el.parentElement.children.indexOf(el);
        if (index >= 0) el.parentElement.children.splice(index, 1);
        el.parentElement = null;
      }
    },
    contains(other) {
      return other === el || children.includes(other);
    },
    closest(selector) {
      if (selector === "[data-trial-profile-tooltip]" && el.dataset.trialProfileTooltip) return el;
      return null;
    },
    getBoundingClientRect() {
      return { left: 100, top: 200, width: 40, height: 24, bottom: 224, right: 140 };
    },
    checkVisibility() {
      return el.isConnected;
    }
  };
  return el;
}

test("profile tooltip renders shrine summary, fallback notice, and cleans up on Escape/dispose", () => {
  const body = createFakeElement("body");
  const document = createFakeElement("document");
  document.body = body;
  document.documentElement = { clientWidth: 1024 };
  document.createElement = (tag) => createFakeElement(tag);

  let disconnected = false;
  const pageWindow = createFakeElement("window");
  pageWindow.innerHeight = 768;
  pageWindow.setTimeout = (fn) => {
    fn();
    return 1;
  };
  pageWindow.clearTimeout = () => {};
  pageWindow.MutationObserver = class {
    observe() {}
    disconnect() {
      disconnected = true;
    }
  };

  const host = createFakeElement("section");
  const anchor = createFakeElement("button");
  anchor.dataset.trialProfileTooltip = "shrine-1";
  anchor.setAttribute("aria-label", "神龛 A");
  anchor.setAttribute("title", "原始提示");
  host.appendChild(anchor);

  let cleared = 0;
  const controller = profileTooltipApi.createTooltip({
    document,
    pageWindow,
    host,
    getData: (id) =>
      id === "shrine-1"
        ? { kind: "shrine", record: { guildBuffHrid: "/guild_buffs/a", level: 5 } }
        : { kind: "item", record: { itemHrid: "/items/milk" } },
    getProfile: () => ({ character: { name: "Hero" } }),
    getBridge: () => ({
      renderProfileTooltip: () => false,
      clearProfileTooltip: () => {
        cleared += 1;
      }
    }),
    t: (key) => key,
    shrineEffects: { profileSummary: () => "效果 +5%" },
    guildBuffEntries: () => []
  });

  host.dispatch("mouseover", { target: anchor });
  assert.equal(body.children.length, 1);
  assert.equal(body.children[0].textContent, "神龛 A\n效果 +5%");
  assert.equal(anchor.getAttribute("title"), null);
  assert.equal(anchor.getAttribute("aria-describedby"), "mwi-trial-profile-tooltip");

  document.dispatch("keydown", { key: "Escape" });
  assert.equal(body.children.length, 0);
  assert.equal(anchor.getAttribute("title"), "原始提示");
  assert.equal(anchor.getAttribute("aria-describedby"), null);
  assert.equal(cleared, 1);

  anchor.dataset.trialProfileTooltip = "item-1";
  host.dispatch("focusin", { target: anchor });
  assert.equal(body.children.length, 1);
  assert.equal(body.children[0].textContent, "神龛 A\ntrialProfileTooltipUnavailable");

  controller.dispose();
  assert.equal(body.children.length, 0);
  assert.equal(disconnected, true);
});
