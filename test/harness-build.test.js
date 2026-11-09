"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const vm = require("node:vm");
const { renderHarness, harnessFiles } = require("../tools/harness-build.js");

test("夹具组装保留初始化、运行时、审计顺序，插值内容原样保留", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mwi-harness-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "tools/harness"), { recursive: true });
  const template =
    '<script>\n// HARNESS: setup.js\n</script>\n<script src="/runtime.js"></script>\n<script>\n// HARNESS: checks.js\n</script>';
  const save = (file, text) => fs.writeFileSync(path.join(root, "tools", file), text);
  save("test-harness.html", template);
  save("harness/setup.js", 'const fixture = `first\n    indented`; trace.push("setup");');
  save("harness/checks.js", 'trace.push("checks"); result = fixture;');
  assert.deepEqual(harnessFiles(root), ["tools/harness/setup.js", "tools/harness/checks.js"]);
  const context = vm.createContext({ trace: [], result: null });
  for (const match of renderHarness(root).matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    vm.runInContext(match[1] ? 'trace.push("runtime")' : match[2], context);
  }
  assert.deepEqual(context.trace, ["setup", "runtime", "checks"]);
  assert.equal(context.result, "first\n    indented");
  save("test-harness.html", template.replace("checks.js", "setup.js"));
  assert.throws(() => renderHarness(root), /Duplicate/);
  save("test-harness.html", template.replace("checks.js", "missing.js"));
  assert.throws(() => renderHarness(root), /ENOENT/);
  save("test-harness.html", template.replace("checks.js", "../checks.js"));
  assert.throws(() => renderHarness(root), /invalid marker/);
  save("test-harness.html", template);
  save("harness/forgotten.js", "void 0;");
  assert.throws(() => renderHarness(root), /omits a fragment/);
});

test("完整夹具可组装且所有内联脚本在共同作用域中语法有效", () => {
  const root = path.resolve(__dirname, "..");
  const output = renderHarness(root);
  const scripts = [...output.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
  assert.equal(scripts.length, 2, "setup and post-runtime audits keep their original script boundaries");
  assert.doesNotThrow(() => new vm.Script(scripts.join("\n")));
});
