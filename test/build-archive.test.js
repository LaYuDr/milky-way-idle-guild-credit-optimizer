"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const projectRoot = path.resolve(__dirname, "..");

function runBuild(root, archive) {
  return spawnSync(process.execPath, ["tools/build.js"], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      MWI_VERSION: "9.9.9",
      MWI_ARCHIVE_RELEASE: archive ? "1" : "0"
    }
  });
}

test("构建只在正式发布时创建不可变历史归档", (context) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mwi-build-archive-"));
  context.after(() => fs.rmSync(root, { recursive: true, force: true }));

  fs.mkdirSync(path.join(root, "src"), { recursive: true });
  fs.mkdirSync(path.join(root, "tools"), { recursive: true });
  fs.copyFileSync(path.join(projectRoot, "package.json"), path.join(root, "package.json"));
  fs.cpSync(path.join(projectRoot, "src"), path.join(root, "src"), { recursive: true });
  fs.copyFileSync(path.join(projectRoot, "tools", "build.js"), path.join(root, "tools", "build.js"));
  for (const file of ["runtime-sources.js", "harness-build.js"]) {
    fs.copyFileSync(path.join(projectRoot, "tools", file), path.join(root, "tools", file));
  }
  fs.cpSync(path.join(projectRoot, "tools/harness"), path.join(root, "tools/harness"), { recursive: true });
  fs.copyFileSync(path.join(projectRoot, "tools", "test-harness.html"), path.join(root, "tools", "test-harness.html"));

  const normalBuild = runBuild(root, false);
  assert.equal(normalBuild.status, 0, normalBuild.stderr);
  assert.equal(fs.existsSync(path.join(root, "releases")), false);
  const currentBundle = fs.readFileSync(path.join(root, "dist", "milky-way-idle-guild-assistant.user.js"), "utf8");
  const legacyPath = path.join(root, "dist", "milky-way-idle-guild-credit-optimizer.user.js");
  assert.equal(fs.readFileSync(legacyPath, "utf8"), currentBundle);
  assert.match(currentBundle, /^\/\/ @name\s+公会助手$/m);
  assert.match(currentBundle, /^\/\/ @namespace\s+https:\/\/www\.milkywayidle\.com\/$/m);
  // A subsequent build must refresh the legacy entry rather than leave a stale copy.
  fs.writeFileSync(legacyPath, "stale compatibility script");
  const refreshedBuild = runBuild(root, false);
  assert.equal(refreshedBuild.status, 0, refreshedBuild.stderr);
  assert.equal(fs.readFileSync(legacyPath, "utf8"), currentBundle);
  assert.match(currentBundle, /^\/\/ @name:en\s+Milky Way Idle Guild Assistant$/m);
  const metadata = currentBundle.split("// ==/UserScript==", 1)[0];
  const field = (name) => [...metadata.matchAll(new RegExp(`^// @${name}\\s+(.+)$`, "gm"))].map((match) => match[1]);
  assert.deepEqual(field("author"), ["柆雨"]);
  assert.deepEqual(field("license"), ["MIT"]);
  assert.deepEqual(field("sandbox"), ["raw"]);
  assert.deepEqual(field("match"), [
    "https://www.milkywayidle.com/*",
    "https://milkywayidle.com/*",
    "https://www.milkywayidlecn.com/*",
    "https://milkywayidlecn.com/*"
  ]);
  assert.deepEqual(field("grant"), ["GM_addElement", "unsafeWindow"]);
  assert.deepEqual(field("connect"), []);
  assert.deepEqual(field("antifeature"), []);
  assert.doesNotMatch(currentBundle, /LAYU_USAGE|layu_usage_|data-layu-usage-settings|ukpyedhl\.cn-hk1\.rainapp\.top/);
  assert.deepEqual(field("homepageURL"), ["https://github.com/LaYuDr/milky-way-idle-guild-credit-optimizer"]);
  const runtime = fs.readFileSync(path.join(root, "dist/runtime.js"), "utf8");
  const bundledModules = [...runtime.matchAll(/^\/\/ SOURCE: (.+)$/gm)].map((match) => match[1]);
  assert.deepEqual(bundledModules, require("../tools/runtime-sources.js"));
  assert.equal(
    fs.readFileSync(path.join(root, "dist/test-harness.html"), "utf8"),
    require("../tools/harness-build.js").renderHarness(root)
  );
  const releaseUrl = "https://update.greasyfork.org/scripts/586873/%E5%85%AC%E4%BC%9A%E5%8A%A9%E6%89%8B.user.js";
  assert.match(metadata, /^\/\/ @version\s+9\.9\.9$/m);
  assert.deepEqual(
    [...metadata.matchAll(/^\/\/ @updateURL\s+(\S+)$/gm)].map((match) => match[1]),
    [releaseUrl.replace(/\.user\.js$/, ".meta.js")]
  );
  assert.deepEqual(
    [...metadata.matchAll(/^\/\/ @downloadURL\s+(\S+)$/gm)].map((match) => match[1]),
    [releaseUrl]
  );
  const loader = fs.readFileSync(path.join(root, "dist", "milky-way-idle-guild-credit-dev-loader.user.js"), "utf8");
  assert.doesNotMatch(loader, /^\/\/ @(?:updateURL|downloadURL)\s+/m);
  assert.match(
    currentBundle,
    /^\/\/ @description:en\s+Milky Way Idle Guild Assistant: compare credit exchange costs, plan shrine upgrades and guild construction, and save trial statistics\.$/m
  );

  const firstReleaseBuild = runBuild(root, true);
  assert.equal(firstReleaseBuild.status, 0, firstReleaseBuild.stderr);
  const archive = path.join(root, "releases", "v9.9", "银河奶牛公会信用点性价比-v9.9.9.user.js");
  assert.equal(fs.existsSync(archive), true);
  assert.equal(fs.readFileSync(archive, "utf8"), currentBundle);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "releases", "manifest.json"), "utf8"));
  assert.equal(manifest.policy, "append-only");
  assert.deepEqual(
    manifest.releases.map((release) => release.version),
    ["9.9.9"]
  );
  assert.match(manifest.releases[0].sha256, /^[a-f0-9]{64}$/);

  const identicalReleaseBuild = runBuild(root, true);
  assert.equal(identicalReleaseBuild.status, 0, identicalReleaseBuild.stderr);

  fs.appendFileSync(path.join(root, "src", "core.js"), "\n// Immutable archive negative test.\n");
  const conflictingReleaseBuild = runBuild(root, true);
  assert.notEqual(conflictingReleaseBuild.status, 0);
  assert.match(conflictingReleaseBuild.stderr, /Historical release archive is immutable/);
});
