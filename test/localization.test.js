"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const localization = require("../src/localization.js");

const PLURAL_PLACEHOLDER_ALLOWLIST = new Set(["itemQuantity", "creditQuantity"]);

function placeholders(template) {
  return [...String(template).matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((match) => match[1]).sort();
}

test("中英文文案键集合完全一致且无空值", () => {
  const zhKeys = Object.keys(localization.STRINGS["zh-CN"]).sort();
  const enKeys = Object.keys(localization.STRINGS.en).sort();
  assert.deepEqual(zhKeys, enKeys);
  assert.ok(zhKeys.length > 0);
  for (const locale of ["zh-CN", "en"]) {
    for (const key of zhKeys) {
      const value = localization.STRINGS[locale][key];
      assert.equal(typeof value, "string", `${locale}.${key} 应为字符串`);
      assert.ok(value.trim().length > 0, `${locale}.${key} 不能为空字符串`);
    }
  }
});

test("中英文插值占位符除单复数白名单外完全一致", () => {
  for (const key of Object.keys(localization.STRINGS["zh-CN"])) {
    if (PLURAL_PLACEHOLDER_ALLOWLIST.has(key)) continue;
    assert.deepEqual(
      placeholders(localization.STRINGS["zh-CN"][key]),
      placeholders(localization.STRINGS.en[key]),
      `占位符不一致：${key}`
    );
  }
});

test("createLocalizer 按语言缓存实例并正确格式化数字与数量", () => {
  const zhA = localization.createLocalizer("zh-CN");
  const zhB = localization.createLocalizer("zh_Hans");
  const en = localization.createLocalizer("en-US");
  assert.equal(zhA, zhB);
  assert.notEqual(zhA, en);
  assert.equal(zhA.number(12345), "12,345");
  assert.equal(zhA.number(1.234, 2), "1.23");
  assert.equal(zhA.number(null), "-");
  assert.equal(en.quantity("itemQuantity", 1), "1 item");
  assert.equal(en.quantity("itemQuantity", 2), "2 items");
  assert.equal(en.quantity("creditQuantity", 1), "1 credit");
  assert.equal(en.quantity("creditQuantity", 3), "3 credits");
});
