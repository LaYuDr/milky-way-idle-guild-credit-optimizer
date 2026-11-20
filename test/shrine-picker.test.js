"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const shrinePickerApi = require("../src/ui/shrine-picker.js");

function createFakeNode(tag = "div") {
  const attributes = new Map();
  const listeners = new Map();
  const children = [];
  const node = {
    tagName: tag.toUpperCase(),
    id: "",
    className: "",
    innerHTML: "",
    textContent: "",
    hidden: false,
    disabled: false,
    tabIndex: 0,
    dataset: {},
    style: {},
    isConnected: true,
    parentElement: null,
    previousElementSibling: null,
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
    append(...items) {
      for (const item of items) {
        item.parentElement = node;
        item.isConnected = true;
        children.push(item);
      }
    },
    after(sibling) {
      sibling.previousElementSibling = node;
      sibling.parentElement = node.parentElement;
      if (node.parentElement) node.parentElement.children.push(sibling);
    },
    remove() {
      node.isConnected = false;
    },
    focus() {
      node.focused = true;
    },
    contains(other) {
      return other === node || children.some((child) => child.contains?.(other));
    },
    closest(selector) {
      if (selector === "[data-plan-id]" && node.dataset.planId) return node;
      return node.parentElement ? node.parentElement.closest(selector) : null;
    },
    querySelectorAll(selector) {
      const results = [];
      const visit = (current) => {
        for (const child of current.children) {
          if (
            (selector.includes("select[data-role") && child.tagName === "SELECT" && child.dataset.role) ||
            (selector === "[data-plan-id]" && child.dataset.planId)
          ) {
            results.push(child);
          }
          visit(child);
        }
      };
      visit(node);
      return results;
    }
  };
  return node;
}

test("shrine-picker sync creates accessible combobox trigger, escapes labels, and captures focus", () => {
  const doc = {
    activeElement: null,
    body: createFakeNode("body"),
    defaultView: {
      AbortController,
      MutationObserver: class {
        observe() {}
        disconnect() {}
      },
      addEventListener() {},
      innerWidth: 1024,
      innerHeight: 768
    },
    createElement: (tag) => createFakeNode(tag)
  };
  const host = createFakeNode("div");
  host.ownerDocument = doc;
  const row = createFakeNode("div");
  row.dataset.planId = "plan-1";
  const select = createFakeNode("select");
  select.dataset.role = "plan-buff";
  select.setAttribute("aria-label", "神龛");
  select.options = [{ value: "/guild_buffs/milk", textContent: "挤奶 <1>", selected: true, disabled: false }];
  select.selectedOptions = [select.options[0]];
  row.append(select);
  host.append(row);

  const escapeHtml = (value) => String(value).replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const manager = shrinePickerApi.createManager(host, escapeHtml);
  manager.sync(() => ({}), null, false);

  assert.equal(select.hidden, true);
  assert.equal(select.tabIndex, -1);
  const trigger = row.children[1];
  assert.equal(trigger.getAttribute("role"), "combobox");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(trigger.getAttribute("aria-label"), "神龛: 挤奶 <1>");
  assert.match(trigger.innerHTML, /挤奶 &lt;1&gt;/);

  doc.activeElement = trigger;
  assert.deepEqual(manager.capture(), { plan: "plan-1", role: "plan-buff", open: false });

  manager.sync(() => ({}), { plan: "plan-1", role: "plan-buff", open: false }, true);
  assert.equal(trigger.focused, true);
});
