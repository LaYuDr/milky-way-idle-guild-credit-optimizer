#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { writePackageVersion } from "./package-version.mjs";
import harnessBuild from "./harness-build.js";

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(SCRIPT_PATH), "..");
const EXPECTED_BRANCH = "main";
const EXPECTED_ORIGIN =
  /^(?:git@github\.com:|https:\/\/github\.com\/)LaYuDr\/milky-way-idle-guild-credit-optimizer(?:\.git)?$/;
const GREASY_FORK_URL = "https://update.greasyfork.org/scripts/586873/%E5%85%AC%E4%BC%9A%E5%8A%A9%E6%89%8B.user.js";
const FIXED_RELEASE_PATHS = new Set([
  ".editorconfig",
  ".gitattributes",
  ".github/workflows/ci.yml",
  ".gitignore",
  ".prettierignore",
  ".prettierrc.json",
  "AGENTS.md",
  "CHANGELOG.md",
  "LICENSE",
  "README.md",
  "docs/ARCHITECTURE.md",
  "docs/DEVELOPMENT.md",
  "docs/TESTING.md",
  "docs/BROWSER_CHECKS.md",
  "docs/PLANNING_CHECKS.md",
  "docs/TRIAL_CHECKS.md",
  "docs/INTEGRATION_CHECKS.md",
  "docs/GUILD_POINT_FORECAST.md",
  "docs/NEW_PLUGIN_PROJECT_HANDOFF.md",
  "docs/RELEASING.md",
  "docs/USAGE_STATISTICS.md",
  "docs/GREASY_FORK_DESCRIPTION.md",
  "docs/TRIAL_ANALYTICS_RESTORE.md",
  "docs/THIRD_PARTY_NOTICES.md",
  "docs/TRIAL_MEMBER_NAME_REPAIR.md",
  "eslint.config.mjs",
  "package.json",
  "package-lock.json",
  "references/README.md",
  "references/mwi-guild-donation-value-v0.7.6.user.js",
  "releases/README.md",
  "releases/manifest.json",
  "tools/verify-repository.mjs",
  "tools/check.mjs",
  "tools/package-version.mjs",
  "tools/test-browser.mjs",
  "tools/browser-options.mjs",
  "tools/harness-build.js",
  "tools/runtime-sources.js",
  "tools/test-harness.html",
  ...harnessBuild.harnessFiles(ROOT),
  "tools/browser-audit.mjs",
  "tools/browser-runtime-contracts.mjs",
  "tools/browser-trial-fullscreen.mjs",
  "tools/browser-storage-transfer.mjs",
  "tools/browser-construction-trials.mjs",
  "tools/check-assistants-sidebar.mjs",
  "tools/persistence-audit.mjs",
  "tools/backtest-guild-points.mjs",
  "tools/test-trial-sprite.svg",
  "发布当前版本.command",
  "启动开发服务.command",
  "dist/milky-way-idle-guild-credit-dev-loader.user.js",
  "dist/milky-way-idle-guild-assistant.user.js",
  "dist/milky-way-idle-guild-credit-optimizer.user.js",
  "dist/runtime.js",
  "dist/test-harness.html"
]);

export function parseSemver(value) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(value || "").trim());
  if (!match) throw new Error(`版本号必须是 X.Y.Z 格式，当前值：${value}`);
  return match.slice(1).map(Number);
}

export function compareSemver(left, right) {
  const a = parseSemver(left);
  const b = parseSemver(right);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

export function bumpPatchVersion(value) {
  const [major, minor, patch] = parseSemver(value);
  return `${major}.${minor}.${patch + 1}`;
}

export function releaseArchivePath(version) {
  const [major, minor] = parseSemver(version);
  return `releases/v${major}.${minor}/银河奶牛公会信用点性价比-v${version}.user.js`;
}

export function isAllowedReleasePath(file, version, tracked = false) {
  if (!tracked && /\.(?:orig|rej)$/.test(file)) return false;
  if (FIXED_RELEASE_PATHS.has(file)) return true;
  if (file.startsWith("src/") || file.startsWith("test/")) return true;
  if (file === "tools/release-current-version.mjs") return true;
  if (file.startsWith("tools/") && tracked) return true;
  return file === releaseArchivePath(version);
}

function parseArguments(argv) {
  const options = {
    dryRun: false,
    waitGreasyFork: true,
    version: null,
    message: null,
    notes: null
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--dry-run") options.dryRun = true;
    else if (argument === "--no-wait-greasyfork") options.waitGreasyFork = false;
    else if (argument === "--version") options.version = argv[++index];
    else if (argument.startsWith("--version=")) options.version = argument.slice(10);
    else if (argument === "--message") options.message = argv[++index];
    else if (argument.startsWith("--message=")) options.message = argument.slice(10);
    else if (argument === "--notes") options.notes = argv[++index];
    else if (argument.startsWith("--notes=")) options.notes = argument.slice(8);
    else if (argument === "--help" || argument === "-h") options.help = true;
    else throw new Error(`未知参数：${argument}`);
  }
  for (const key of ["version", "message", "notes"]) {
    if (options[key] === undefined) throw new Error(`参数 --${key} 缺少值`);
  }
  return options;
}

function printHelp() {
  console.log(`用法：npm run release [-- 参数]

默认行为：
  - 有可发布改动时自动递增补丁版本，例如 1.1.28 -> 1.1.29
  - 若 package.json 已手动设置为更高版本，则沿用该版本
  - 测试、构建、显式暂存、提交并推送 main
  - 验证 GitHub 远端提交和 Greasy Fork 公开版本

参数：
  --dry-run             只展示计划，不修改文件、不提交、不联网
  --no-wait-greasyfork  推送 GitHub 后立即结束，不轮询等待 Greasy Fork 同步
  --version X.Y.Z       指定本次版本号
  --message TEXT        指定提交说明，默认 Release vX.Y.Z
  --notes TEXT          指定 CHANGELOG 条目
  --help                显示帮助`);
}

function run(command, args, { capture = false, allowFailure = false, env = {} } = {}) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, ...env },
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit"
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFailure) {
    const details = capture ? `${result.stdout || ""}${result.stderr || ""}`.trim() : "";
    throw new Error(`${command} ${args.join(" ")} 执行失败${details ? `：\n${details}` : ""}`);
  }
  return capture ? String(result.stdout || "") : result.status;
}

function git(args, options) {
  return run("git", args, options);
}

function splitZeroTerminated(value) {
  return value.split("\0").filter(Boolean);
}

function changedPaths() {
  const trackedChanges = splitZeroTerminated(git(["diff", "--name-only", "-z", "HEAD"], { capture: true }));
  const untrackedChanges = splitZeroTerminated(
    git(["ls-files", "--others", "--exclude-standard", "-z"], { capture: true })
  );
  return [...new Set([...trackedChanges, ...untrackedChanges])].sort();
}

function trackedPaths() {
  return new Set(splitZeroTerminated(git(["ls-files", "-z"], { capture: true })));
}

function stagedPaths() {
  return splitZeroTerminated(git(["diff", "--cached", "--name-only", "-z"], { capture: true }));
}

function readPackageFromDisk() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
}

function readPackageFromHead() {
  return JSON.parse(git(["show", "HEAD:package.json"], { capture: true }));
}

function shanghaiDate() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function ensureChangelogEntry(version, notes) {
  const changelogPath = path.join(ROOT, "CHANGELOG.md");
  const changelog = fs.readFileSync(changelogPath, "utf8");
  if (changelog.includes(`## [${version}]`)) return;
  const marker = "All notable changes to this project are documented in this file.\n\n";
  if (!changelog.includes(marker)) throw new Error("CHANGELOG.md 缺少预期的顶部说明，已停止自动写入");
  const entry = `## [${version}] - ${shanghaiDate()}\n\n### Changed\n\n- ${notes || "Released the current verified source changes and regenerated userscript bundles."}\n\n`;
  fs.writeFileSync(changelogPath, changelog.replace(marker, marker + entry));
}

function readReleaseManifestHashes(targetVersion) {
  const manifestPath = path.join(ROOT, "releases", "manifest.json");
  const target = releaseArchivePath(targetVersion);
  const snapshots = new Map();
  if (!fs.existsSync(manifestPath)) return snapshots;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  for (const record of Array.isArray(manifest.releases) ? manifest.releases : []) {
    if (record.path && record.path !== target) snapshots.set(record.path, record.sha256);
  }
  return snapshots;
}

function snapshotHistoricalBundles(targetVersion) {
  return readReleaseManifestHashes(targetVersion);
}

// verify:repo already verifies every archive file's SHA-256 against releases/manifest.json,
// so comparing the pre-build manifest map against the post-build manifest proves no historical
// archive changed without reading ~180 MB of archives from disk two extra times.
function assertHistoricalBundlesUnchanged(snapshots, targetVersion) {
  const current = readReleaseManifestHashes(targetVersion);
  const changed = [];
  for (const [file, hash] of snapshots) {
    if (!fs.existsSync(path.join(ROOT, file)) || current.get(file) !== hash) changed.push(file);
  }
  if (changed.length) {
    throw new Error(`构建过程改写了历史版本，已停止发布：\n${changed.map((file) => `  - ${file}`).join("\n")}`);
  }
}

function extractUserscriptVersion(contents) {
  return /^\/\/ @version\s+(\d+\.\d+\.\d+)$/m.exec(contents)?.[1] || null;
}

function verifyBuild(version) {
  const currentFile = "dist/milky-way-idle-guild-assistant.user.js";
  const legacyFile = "dist/milky-way-idle-guild-credit-optimizer.user.js";
  const archiveFile = releaseArchivePath(version);
  const loaderFile = "dist/milky-way-idle-guild-credit-dev-loader.user.js";
  const runtimeFile = "dist/runtime.js";
  for (const file of [currentFile, legacyFile, archiveFile, loaderFile, runtimeFile]) {
    if (!fs.existsSync(path.join(ROOT, file))) throw new Error(`构建缺少文件：${file}`);
  }
  for (const file of [currentFile, legacyFile, archiveFile, loaderFile]) {
    const actual = extractUserscriptVersion(fs.readFileSync(path.join(ROOT, file), "utf8"));
    if (actual !== version) throw new Error(`${file} 的版本是 ${actual || "未知"}，预期 ${version}`);
  }
  const runtime = fs.readFileSync(path.join(ROOT, runtimeFile), "utf8");
  if (!runtime.includes(`window.MwiGuildCreditVersion = ${JSON.stringify(version)};`)) {
    throw new Error(`${runtimeFile} 未写入版本 ${version}`);
  }
  for (const file of [legacyFile, archiveFile]) {
    if (!fs.readFileSync(path.join(ROOT, currentFile)).equals(fs.readFileSync(path.join(ROOT, file)))) {
      throw new Error(`当前安装脚本与 ${file} 内容不一致`);
    }
  }
}

function upstreamState() {
  const head = git(["rev-parse", "HEAD"], { capture: true }).trim();
  const upstreamResult = spawnSync("git", ["rev-parse", "@{u}"], { cwd: ROOT, encoding: "utf8" });
  if (upstreamResult.status !== 0) throw new Error("当前分支没有上游分支，无法安全自动发布");
  const upstream = upstreamResult.stdout.trim();
  const counts = git(["rev-list", "--left-right", "--count", "@{u}...HEAD"], { capture: true })
    .trim()
    .split(/\s+/)
    .map(Number);
  return { head, upstream, behind: counts[0], ahead: counts[1] };
}

function classifyChanges(paths, version, tracked) {
  const publishable = [];
  const ignored = [];
  for (const file of paths) {
    (isAllowedReleasePath(file, version, tracked.has(file)) ? publishable : ignored).push(file);
  }
  return { publishable, ignored };
}

// Only a single, self-contained release commit can be resumed automatically.
// Recheck it every time: an unpushed commit alone is not evidence of validation.
export async function recoverRelease(plan, actions) {
  const { ahead, version, upstreamVersion, paths, dirtyPaths, requestedVersion, dryRun } = plan;
  if (ahead !== 1) throw new Error("恢复发布只接受一个待推送的发布提交，请先核对提交范围。");
  if (dirtyPaths.length) throw new Error("恢复发布前工作区必须没有受跟踪改动或新的可发布文件。");
  if (compareSemver(version, upstreamVersion) <= 0) throw new Error("待恢复版本必须高于上游版本。");
  if (requestedVersion && requestedVersion !== version) throw new Error("恢复发布不能更换版本号。");
  if (!paths.includes("package.json") || !paths.includes(releaseArchivePath(version))) {
    throw new Error("待恢复提交必须包含版本更新和对应的历史归档。");
  }
  const unexpected = paths.filter((file) => !isAllowedReleasePath(file, version, true));
  if (unexpected.length) throw new Error(`待恢复提交包含发布范围外的文件：${unexpected.join(", ")}`);
  if (dryRun) return "dry-run";
  await actions.check();
  await actions.verifyArtifacts();
  await actions.assertUnchanged();
  await actions.push();
  await actions.verifyRemote();
  await actions.verifyPublished();
  return "published";
}

function printList(title, paths) {
  console.log(`\n${title}（${paths.length}）：`);
  if (!paths.length) console.log("  - 无");
  else for (const file of paths) console.log(`  - ${file}`);
}

async function verifyGreasyFork(version, attempts = 12) {
  let lastVersion = null;
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(`${GREASY_FORK_URL}?releaseCheck=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      lastVersion = extractUserscriptVersion(await response.text());
      console.log(`Greasy Fork 检查 ${attempt}/${attempts}：${lastVersion || "未读取到版本"}`);
      if (lastVersion === version) return;
    } catch (error) {
      lastError = error;
      console.log(`Greasy Fork 检查 ${attempt}/${attempts}：${error.message}`);
    }
    if (attempt < attempts) {
      await new Promise((resolve) => {
        setTimeout(resolve, 2500);
      });
    }
  }
  throw new Error(
    `GitHub 已推送，但 Greasy Fork 尚未显示 ${version}；最后读取到 ${lastVersion || lastError?.message || "未知状态"}`
  );
}

function verifyRemoteHead(expectedHead) {
  const output = git(["ls-remote", "origin", "refs/heads/main"], { capture: true }).trim();
  const remoteHead = output.split(/\s+/)[0];
  if (remoteHead !== expectedHead) throw new Error(`远端 main 为 ${remoteHead || "未知"}，本地提交为 ${expectedHead}`);
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }
  process.chdir(ROOT);

  const branch = git(["branch", "--show-current"], { capture: true }).trim();
  if (branch !== EXPECTED_BRANCH) throw new Error(`只能从 ${EXPECTED_BRANCH} 发布，当前分支：${branch || "游离 HEAD"}`);
  const origin = git(["remote", "get-url", "origin"], { capture: true }).trim();
  if (!EXPECTED_ORIGIN.test(origin)) throw new Error(`origin 不是预期仓库：${origin}`);
  const staged = stagedPaths();
  if (staged.length) throw new Error(`开始发布前暂存区必须为空：\n${staged.map((file) => `  - ${file}`).join("\n")}`);

  const sync = upstreamState();
  if (sync.behind > 0) throw new Error(`本地落后 origin/main ${sync.behind} 个提交，请先同步后再发布`);
  const tracked = trackedPaths();
  const headVersion = readPackageFromHead().version;
  const workingVersion = readPackageFromDisk().version;
  parseSemver(headVersion);
  parseSemver(workingVersion);

  if (sync.ahead > 0) {
    const recoveryChanges = () =>
      changedPaths().filter((file) => tracked.has(file) || isAllowedReleasePath(file, workingVersion, false));
    const upstreamVersion = JSON.parse(git(["show", `${sync.upstream}:package.json`], { capture: true })).version;
    const paths = splitZeroTerminated(git(["diff", "--name-only", "-z", sync.upstream, sync.head], { capture: true }));
    const result = await recoverRelease(
      {
        ahead: sync.ahead,
        version: workingVersion,
        upstreamVersion,
        paths,
        dirtyPaths: recoveryChanges(),
        requestedVersion: options.version,
        dryRun: options.dryRun
      },
      {
        check: () => run("npm", ["run", "check:ci"], { env: { MWI_ARCHIVE_RELEASE: "0" } }),
        verifyArtifacts: () => verifyBuild(workingVersion),
        assertUnchanged: () => {
          if (git(["rev-parse", "HEAD"], { capture: true }).trim() !== sync.head || recoveryChanges().length) {
            throw new Error("验证期间提交或工作区发生变化，已停止恢复发布。");
          }
        },
        push: () => git(["push", "origin", EXPECTED_BRANCH]),
        verifyRemote: () => verifyRemoteHead(sync.head),
        verifyPublished: () =>
          options.waitGreasyFork
            ? verifyGreasyFork(workingVersion)
            : console.log("已按 --no-wait-greasyfork 跳过 Greasy Fork 轮询等待。")
      }
    );
    console.log(
      result === "dry-run"
        ? `恢复计划：重新检查 v${workingVersion} 的代码和产物后推送。演练未执行检查、修改或联网。`
        : `\n发布完成：v${workingVersion} ${sync.head.slice(0, 7)}`
    );
    return;
  }

  const requestedVersion = options.version ? String(options.version).trim() : null;
  if (requestedVersion) parseSemver(requestedVersion);
  let releaseVersion;
  if (requestedVersion) releaseVersion = requestedVersion;
  else if (compareSemver(workingVersion, headVersion) > 0) releaseVersion = workingVersion;
  else if (workingVersion === headVersion) releaseVersion = bumpPatchVersion(headVersion);
  else throw new Error(`package.json 版本 ${workingVersion} 不能低于 HEAD 版本 ${headVersion}`);
  if (compareSemver(releaseVersion, headVersion) <= 0) {
    throw new Error(`发布版本 ${releaseVersion} 必须高于当前 HEAD 版本 ${headVersion}`);
  }

  const before = classifyChanges(changedPaths(), releaseVersion, tracked);
  if (!before.publishable.length) {
    console.log(`没有新的可发布改动。当前 HEAD 为 v${headVersion}，将只验证远端与 Greasy Fork。`);
    printList("保留但不发布的文件", before.ignored);
    if (options.dryRun) return;
    verifyRemoteHead(sync.head);
    if (options.waitGreasyFork) await verifyGreasyFork(headVersion);
    return;
  }

  console.log(`发布计划：v${headVersion} -> v${releaseVersion}`);
  console.log(`提交说明：${options.message || `Release v${releaseVersion}`}`);
  printList("当前可发布改动", before.publishable);
  printList("保留但不发布的文件", before.ignored);
  if (options.dryRun) {
    console.log("\n演练完成：没有修改文件、提交或联网。");
    return;
  }

  const historicalBundles = snapshotHistoricalBundles(releaseVersion);
  writePackageVersion(ROOT, releaseVersion);
  ensureChangelogEntry(releaseVersion, options.notes);

  console.log("\n[1/6] 运行测试并构建");
  run("npm", ["run", "check"], { env: { MWI_ARCHIVE_RELEASE: "1" } });
  assertHistoricalBundlesUnchanged(historicalBundles, releaseVersion);
  verifyBuild(releaseVersion);

  console.log("\n[2/6] 计算并显式暂存发布文件");
  const trackedBeforeStaging = trackedPaths();
  const after = classifyChanges(changedPaths(), releaseVersion, trackedBeforeStaging);
  if (!after.publishable.length) throw new Error("测试构建完成后没有可提交文件");
  run("git", ["diff", "--check", "--", ...after.publishable]);
  printList("将提交的文件", after.publishable);
  printList("继续保留的文件", after.ignored);
  git(["add", "--", ...after.publishable]);
  const stagedAfter = stagedPaths();
  const unexpected = stagedAfter.filter(
    (file) => !isAllowedReleasePath(file, releaseVersion, trackedBeforeStaging.has(file))
  );
  if (unexpected.length)
    throw new Error(`暂存区出现白名单外文件：\n${unexpected.map((file) => `  - ${file}`).join("\n")}`);

  console.log("\n[3/6] 创建提交");
  git(["commit", "-m", options.message || `Release v${releaseVersion}`]);
  const head = git(["rev-parse", "HEAD"], { capture: true }).trim();

  console.log("\n[4/6] 推送 origin/main");
  git(["push", "origin", EXPECTED_BRANCH]);

  console.log("\n[5/6] 核对 GitHub 远端提交");
  verifyRemoteHead(head);

  if (options.waitGreasyFork) {
    console.log("\n[6/6] 等待 Greasy Fork 自动同步（GitHub 已推送成功，如不想等待可随时按 Ctrl+C）");
    await verifyGreasyFork(releaseVersion);
  } else {
    console.log("\n[6/6] 已跳过 Greasy Fork 同步轮询（--no-wait-greasyfork）");
  }
  console.log(`\n发布完成：v${releaseVersion} ${head.slice(0, 7)}`);
  console.log(`公开安装地址：${GREASY_FORK_URL}`);
}

if (path.resolve(process.argv[1] || "") === SCRIPT_PATH) {
  main().catch((error) => {
    console.error(`\n发布失败：${error.message}`);
    process.exitCode = 1;
  });
}
