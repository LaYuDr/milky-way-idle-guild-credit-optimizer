"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

test("发布脚本按补丁版本递增并拒绝非法版本", async () => {
  const release = await import("../tools/release-current-version.mjs");
  assert.equal(release.bumpPatchVersion("1.1.28"), "1.1.29");
  assert.equal(release.compareSemver("1.2.0", "1.1.99") > 0, true);
  assert.throws(() => release.parseSemver("v1.1.28"), /X\.Y\.Z/);
});

test("发布脚本只允许当前版本归档并排除未跟踪工具草稿", async () => {
  const release = await import("../tools/release-current-version.mjs");
  assert.equal(release.isAllowedReleasePath("src/userscript.js", "1.1.29"), true);
  assert.equal(release.isAllowedReleasePath("dist/milky-way-idle-guild-assistant.user.js", "1.1.29", false), true);
  assert.equal(
    release.isAllowedReleasePath("dist/milky-way-idle-guild-credit-optimizer.user.js", "1.1.29", false),
    true
  );
  assert.equal(release.isAllowedReleasePath("eslint.config.mjs", "1.1.29"), true);
  assert.equal(release.isAllowedReleasePath(".prettierignore", "1.1.29"), true);
  assert.equal(release.isAllowedReleasePath(".prettierrc.json", "1.1.29"), true);
  assert.equal(release.isAllowedReleasePath("docs/NEW_PLUGIN_PROJECT_HANDOFF.md", "1.1.29"), true);
  assert.equal(release.isAllowedReleasePath("docs/TRIAL_ANALYTICS_RESTORE.md", "1.2.17"), true);
  assert.equal(release.isAllowedReleasePath("docs/THIRD_PARTY_NOTICES.md", "1.2.66"), true);
  assert.equal(release.releaseArchivePath("1.1.29"), "releases/v1.1/银河奶牛公会信用点性价比-v1.1.29.user.js");
  assert.equal(release.isAllowedReleasePath("releases/v1.1/银河奶牛公会信用点性价比-v1.1.29.user.js", "1.1.29"), true);
  assert.equal(release.isAllowedReleasePath("releases/v1.1/银河奶牛公会信用点性价比-v1.1.28.user.js", "1.1.29"), false);
  assert.equal(release.isAllowedReleasePath("dist/银河奶牛公会信用点性价比-v1.1.29.user.js", "1.1.29"), false);
  assert.equal(release.isAllowedReleasePath("dist/银河奶牛公会信用点性价比-v1.1.28.user.js", "1.1.29"), false);
  assert.equal(release.isAllowedReleasePath("tools/plan-width-preview.html", "1.1.29", false), false);
  assert.equal(release.isAllowedReleasePath("src/userscript.js.rej", "1.1.29", false), false);
  assert.equal(release.isAllowedReleasePath("src/userscript.js.orig", "1.1.29", false), false);
  assert.equal(release.isAllowedReleasePath("tools/dev-server.js", "1.1.29", true), true);
  assert.equal(release.isAllowedReleasePath("tools/check.mjs", "1.1.29", false), true);
  assert.equal(release.isAllowedReleasePath("启动开发服务.command", "1.2.82", false), true);
  assert.equal(release.isAllowedReleasePath("tools/browser-audit.mjs", "1.1.29", false), true);
  for (const file of [
    "tools/harness-build.js",
    "tools/runtime-sources.js",
    "tools/browser-runtime-contracts.mjs",
    ...require("../tools/harness-build.js").harnessFiles(path.resolve(__dirname, ".."))
  ])
    assert.equal(release.isAllowedReleasePath(file, "1.2.77", false), true, file);
  assert.equal(release.isAllowedReleasePath("tools/harness/unregistered.js", "1.2.77", false), false);
  assert.equal(release.isAllowedReleasePath("tools/browser-labyrinth-prefill.mjs", "1.2.77", false), false);
  assert.equal(release.isAllowedReleasePath("tools/browser-trial-fullscreen.mjs", "1.2.62", false), true);
  assert.equal(release.isAllowedReleasePath("tools/persistence-audit.mjs", "1.2.59", false), true);
  assert.equal(release.isAllowedReleasePath("tools/test-trial-sprite.svg", "1.2.44", false), true);
  assert.equal(release.isAllowedReleasePath("docs/GUILD_POINT_FORECAST.md", "1.2.53", false), true);
  assert.equal(release.isAllowedReleasePath("tools/backtest-guild-points.mjs", "1.2.53", false), true);
});

test("版本同步只更新项目版本，拒绝损坏的锁文件且不改写依赖", async (t) => {
  const { writePackageVersion, verifyPackageVersion } = await import("../tools/package-version.mjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mwi-version-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const pkg = { name: "fixture", version: "1.0.0", devDependencies: { example: "2.0.0" } };
  const lock = {
    name: "fixture",
    version: "1.0.0",
    lockfileVersion: 3,
    packages: { "": { ...pkg }, "node_modules/example": { version: "2.0.0", integrity: "unchanged" } }
  };
  const save = (name, value) => fs.writeFileSync(path.join(root, name), JSON.stringify(value));
  save("package.json", pkg);
  save("package-lock.json", lock);
  writePackageVersion(root, "1.0.1");
  assert.equal(verifyPackageVersion(root), "1.0.1");
  const updated = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8"));
  assert.deepEqual(updated.packages["node_modules/example"], lock.packages["node_modules/example"]);
  assert.deepEqual(updated.packages[""].devDependencies, pkg.devDependencies);
  for (const corrupt of [
    { ...updated, version: "1.0.0" },
    { ...updated, packages: { ...updated.packages, "": { ...updated.packages[""], version: "1.0.0" } } }
  ]) {
    save("package-lock.json", corrupt);
    assert.throws(() => verifyPackageVersion(root), /版本不一致/);
  }
  save("package-lock.json", { packages: {} });
  const before = fs.readFileSync(path.join(root, "package.json"), "utf8");
  assert.throws(() => writePackageVersion(root, "1.0.2"), /根包/);
  assert.equal(fs.readFileSync(path.join(root, "package.json"), "utf8"), before);
  assert.throws(() => writePackageVersion(root, "invalid"), /无效/);
});

test("恢复发布拒绝普通提交、混合改动和旧归档，演练不调用执行步骤", async () => {
  const { recoverRelease, releaseArchivePath } = await import("../tools/release-current-version.mjs");
  const plan = {
    ahead: 1,
    version: "1.0.1",
    upstreamVersion: "1.0.0",
    paths: ["package.json", "package-lock.json", releaseArchivePath("1.0.1")],
    dirtyPaths: [],
    dryRun: true
  };
  assert.equal(await recoverRelease(plan, {}), "dry-run");
  for (const override of [
    { ahead: 2 },
    { version: "1.0.0" },
    { dirtyPaths: ["src/core.js"] },
    { requestedVersion: "1.0.2" },
    { paths: ["src/core.js"] },
    { paths: [...plan.paths, releaseArchivePath("1.0.0")] },
    { paths: [...plan.paths, "private-notes.txt"] }
  ]) {
    await assert.rejects(recoverRelease({ ...plan, ...override }, {}));
  }
});

test("恢复发布重新验证后才推送，任一验证失败都会阻止后续动作", async () => {
  const { recoverRelease, releaseArchivePath } = await import("../tools/release-current-version.mjs");
  const plan = {
    ahead: 1,
    version: "1.0.1",
    upstreamVersion: "1.0.0",
    paths: ["package.json", releaseArchivePath("1.0.1")],
    dirtyPaths: [],
    dryRun: false
  };
  const stages = ["check", "verifyArtifacts", "assertUnchanged", "push", "verifyRemote", "verifyPublished"];
  for (const failure of [null, ...stages]) {
    const visited = [];
    const actions = Object.fromEntries(
      stages.map((stage) => [
        stage,
        async () => {
          visited.push(stage);
          if (stage === failure) throw new Error(stage);
        }
      ])
    );
    if (failure) await assert.rejects(recoverRelease(plan, actions), { message: failure });
    else assert.equal(await recoverRelease(plan, actions), "published");
    assert.deepEqual(visited, stages.slice(0, failure ? stages.indexOf(failure) + 1 : stages.length));
  }
});
