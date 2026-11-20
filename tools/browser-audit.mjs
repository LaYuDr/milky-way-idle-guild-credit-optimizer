#!/usr/bin/env node

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createDevServer } from "./dev-server.js";
import { runSteps } from "./check.mjs";
import { auditRuntimeContracts } from "./browser-runtime-contracts.mjs";
import { auditTrialFullscreen } from "./browser-trial-fullscreen.mjs";
import { auditStorageTransfer } from "./browser-storage-transfer.mjs";
import { auditConstructionTrials } from "./browser-construction-trials.mjs";

const WIDTHS = [320, 360, 420, 460, 480, 520, 560, 610, 720, 900, 1200];
const SMALL = [320, 420, 610, 900];
const FAST_ENGLISH = [320, 900];
const DEFAULT_CONCURRENCY = Math.min(4, Math.max(2, (os.cpus()?.length || 2) - 1));
const suite = (flag, widths = WIDTHS, english = [320, 610, 900]) => ({ flag, widths, english });
export const SUITES = {
  layout: suite("layoutAudit", WIDTHS, []),
  "plan-stability": suite("stabilityAudit", [320, 900], [320, 900]),
  "runtime-contracts": suite("runtimeContractsAudit", [320, 900], [320, 900]),
  credit: suite("creditAudit", WIDTHS, [1200]),
  construction: suite("constructionAudit"),
  settings: suite("settingsAudit"),
  "storage-transfer": suite("storageTransferAudit"),
  trials: suite("trialHistoryAudit"),
  "shrine-upgrade": suite("shrineUpgradeAudit"),
  "upgrade-empty": suite("upgradeEmptyAudit", SMALL, [320, 610]),
  "market-filter": suite("marketFilterAudit", SMALL, [320, 610]),
  "locale-race": suite("localeRaceAudit", SMALL, []),
  "sidebar-resize": suite("sidebarResizeAudit", SMALL, []),
  "sidebar-integration": suite("sidebarIntegrationAudit", SMALL, [320, 610]),
  "sidebar-startup": suite("sidebarStartupAudit", [420], []),
  "construction-snapshot": suite("constructionSnapshotAudit", [420], []),
  "token-guide": suite("tokenGuideAudit", [420], [420])
};

export function auditPlan(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (key === "--fast") {
      if (options["--fast"] !== undefined) throw new Error(`未知或重复参数：${key}`);
      options["--fast"] = true;
      continue;
    }
    if (
      !["--suite", "--widths", "--locales", "--channel", "--concurrency"].includes(key) ||
      options[key] !== undefined
    ) {
      throw new Error(`未知或重复参数：${key}`);
    }
    const value = argv[++index];
    if (!value || value.startsWith("--")) throw new Error(`参数缺少值：${key}`);
    options[key] = value;
  }
  if (!options["--suite"]) throw new Error("请指定 --suite；可选：" + Object.keys(SUITES).join(", ") + ", all");
  const names = options["--suite"] === "all" ? Object.keys(SUITES) : options["--suite"].split(",");
  if (names.some((name) => !Object.hasOwn(SUITES, name))) throw new Error("未知浏览器审计项目。");
  const widths = options["--widths"]?.split(",").map(Number);
  if (widths?.some((width) => !Number.isInteger(width) || width < 280 || width > 2400)) {
    throw new Error("宽度必须是 280～2400 的整数，用逗号分隔。");
  }
  const locales = options["--locales"]?.split(",");
  if (locales?.some((locale) => !["zh", "en"].includes(locale))) throw new Error("语言仅支持 zh,en。");
  const channel = options["--channel"] || "chromium";
  if (!["chromium", "chrome", "msedge"].includes(channel)) throw new Error("浏览器仅支持 chromium、chrome、msedge。");
  const concurrency = options["--concurrency"] ? Number(options["--concurrency"]) : DEFAULT_CONCURRENCY;
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) {
    throw new Error("并发数必须是 1～8 的整数。");
  }
  const fast = Boolean(options["--fast"]);
  const cases = [];
  for (const name of new Set(names)) {
    const spec = SUITES[name];
    for (const locale of new Set(locales || ["zh", "en"])) {
      let suiteWidths = locale === "en" ? spec.english : spec.widths;
      if (!widths && fast) {
        if (locale === "zh" && suiteWidths.length > SMALL.length) suiteWidths = SMALL;
        else if (locale === "en" && suiteWidths.length > FAST_ENGLISH.length) suiteWidths = FAST_ENGLISH;
      }
      for (const width of new Set(widths || suiteWidths)) {
        cases.push({ name, flag: spec.flag, locale, width });
      }
    }
  }
  if (!cases.length) throw new Error("所选条件没有审计案例；请明确指定宽度。");
  return { cases, channel, concurrency, fast, custom: Boolean(widths || locales) };
}

export function reportFailures(name, report) {
  const failures = [];
  const requireValue = (condition, label) => {
    if (!condition) failures.push(label);
  };
  const checkGroup = (group, label) => {
    requireValue(
      group && typeof group === "object" && !Array.isArray(group) && Object.keys(group).length > 0,
      `${label}: missing/empty`
    );
    for (const [key, value] of Object.entries(group || {})) requireValue(value === true, `${label}.${key}`);
  };
  const empty = (value, label) => requireValue(Array.isArray(value) && value.length === 0, label);
  if (!report || typeof report !== "object" || Array.isArray(report)) return ["missing report"];
  if (report.error) failures.push(`error: ${JSON.stringify(report.error)}`);
  if (name === "layout" || name === "construction") {
    requireValue(
      Number.isFinite(report.panel?.clientWidth) &&
        report.panel.clientWidth > 0 &&
        Number.isFinite(report.panel?.scrollWidth) &&
        report.panel.scrollWidth <= report.panel.clientWidth,
      "panel overflow/missing"
    );
    empty(report.controlOverlaps, "controlOverlaps");
    if (name === "layout") {
      empty(report.overflow, "overflow");
      empty(report.boundaryOverflow, "boundaryOverflow");
      requireValue(report.shrine?.count === 4, "shrine.count");
    } else {
      empty(report.horizontalOverflow, "horizontalOverflow");
      checkGroup(report.interactions?.checks, "interactions.checks");
      checkGroup(report.readability, "readability");
      for (const key of ["readableNames", "visibleLevels", "readableNextLevelCosts", "defaultZeroLabels"]) {
        requireValue(report.cards?.[key] === true, `cards.${key}`);
      }
      requireValue(report.catalog?.gameIconCount === 28, "catalog.gameIconCount");
      requireValue(
        report.catalog?.knownLevelCount === 3 && report.catalog?.unknownLevelCount === 25,
        "catalog.levelCounts"
      );
      requireValue(report.queue?.visibleStepCount === 0, "queue.visibleStepCount");
    }
  } else {
    checkGroup(report.checks, "checks");
    if (name === "shrine-upgrade") {
      empty(report.layout?.overflow, "layout.overflow");
      empty(report.layout?.boundaryOverflow, "layout.boundaryOverflow");
      empty(report.layout?.controlOverlaps, "layout.controlOverlaps");
      requireValue(report.layout?.panel?.scrollWidth <= report.layout?.panel?.clientWidth, "layout.panel overflow");
    }
    if (name === "settings") {
      empty(report.layout?.horizontalOverflow, "layout.horizontalOverflow");
      empty(report.layout?.boundaryOverflow, "layout.boundaryOverflow");
      empty(report.layout?.controlOverlaps, "layout.controlOverlaps");
      requireValue(report.layout?.rootOverflow === 0, "layout.rootOverflow");
    }
  }
  return failures;
}

export async function runAuditCase(browser, baseURL, entry, directory, timeout = 30000) {
  const id = `${entry.name}-${entry.locale}-${entry.width}`;
  const context = await browser.newContext({ viewport: { width: Math.max(1440, entry.width + 240), height: 1000 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const result = { ...entry, failures: [], report: null };
  try {
    // Fixture data stays in an ephemeral context; do not contact live game services.
    await context.route("**/*", (route) =>
      new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort()
    );
    const url = new URL("/test-harness.html", baseURL);
    url.search = new URLSearchParams({
      [entry.flag]: "1",
      resetState: entry.name === "storage-transfer" ? "0" : "1",
      sidebarWidth: String(entry.width),
      locale: entry.locale,
      auditPlans: "4"
    }).toString();
    if (entry.name === "plan-stability") url.searchParams.set("layoutAudit", "1");
    await page.goto(url.href, { timeout, waitUntil: "domcontentloaded" });
    if (entry.name === "runtime-contracts") {
      result.report = await auditRuntimeContracts(page);
      result.failures = reportFailures(entry.name, result.report);
      return result;
    }
    if (entry.name === "plan-stability") {
      await page.waitForFunction(() => globalThis.document.body.dataset.planStabilityReady === "true", null, {
        timeout
      });
    }
    if (entry.name === "storage-transfer") {
      result.report = await auditStorageTransfer(page, path.join(directory, `${id}-verify.png`));
      return result;
    }
    await page.waitForFunction(
      () => Boolean(globalThis.document.querySelector("#layout-audit-output")?.textContent),
      null,
      {
        timeout
      }
    );
    result.report = JSON.parse(await page.locator("#layout-audit-output").textContent());
    result.failures = reportFailures(entry.name, result.report);
    // Open nested disclosures only for measurement, then restore their original states.
    result.disclosures = await page.evaluate(() => {
      const details = [...globalThis.document.querySelectorAll("#mwi-credit-optimizer details")];
      const states = details.map((element) => element.open);
      try {
        details.forEach((element) => {
          element.open = true;
        });
        return details.flatMap((element) => {
          const summary = element.querySelector(":scope > summary");
          if (!summary || !summary.checkVisibility()) return [];
          const rect = summary.getBoundingClientRect();
          const sectionBounds = element.getBoundingClientRect();
          const style = globalThis.getComputedStyle(summary);
          const parentStyle = globalThis.getComputedStyle(element);
          const availableWidth =
            element.clientWidth - parseFloat(parentStyle.paddingLeft) - parseFloat(parentStyle.paddingRight);
          const isHelp = element.classList.contains("mwi-context-help");
          let helpReadable = true;
          if (isHelp) {
            const preview = element.querySelector(".mwi-help-intro");
            const paragraphs = [...element.querySelectorAll(".mwi-help-sections dd p")];
            helpReadable =
              Boolean(preview?.textContent.trim()) &&
              paragraphs.length > 0 &&
              paragraphs.every((paragraph) => {
                const textStyle = globalThis.getComputedStyle(paragraph);
                const bounds = paragraph.getBoundingClientRect();
                return (
                  parseFloat(textStyle.fontSize) >= 13 &&
                  parseFloat(textStyle.lineHeight) >= 21 &&
                  paragraph.scrollWidth <= paragraph.clientWidth &&
                  bounds.left >= sectionBounds.left &&
                  bounds.right <= sectionBounds.right
                );
              });
            element.open = false;
            helpReadable = helpReadable && !preview.checkVisibility() && !paragraphs[0]?.checkVisibility();
            element.open = true;
          }
          return [
            {
              label: summary.textContent.trim(),
              height: rect.height,
              width: rect.width,
              passed:
                helpReadable &&
                rect.height >= (isHelp ? 36 : 16) &&
                rect.width <= availableWidth + 1 &&
                parseFloat(style.fontSize) >= (isHelp ? 13 : 12) &&
                ((style.display === "list-item" && style.listStyleType !== "none") ||
                  Boolean(summary.querySelector("svg"))) &&
                summary.scrollWidth <= summary.clientWidth
            }
          ];
        });
      } finally {
        details.forEach((element, index) => {
          element.open = states[index];
        });
      }
    });
    for (const disclosure of result.disclosures) {
      if (!disclosure.passed) result.failures.push(`disclosure size/overflow: ${disclosure.label}`);
    }
    const help = page.locator("#mwi-credit-optimizer .mwi-context-help:visible").first();
    if (await help.count()) {
      const toggle = help.locator(":scope > summary");
      const wasOpen = await help.evaluate((element) => element.open);
      await toggle.press("Enter");
      if ((await help.evaluate((element) => element.open)) === wasOpen)
        result.failures.push("contextual help: Enter did not toggle");
      await toggle.press("Space");
      if ((await help.evaluate((element) => element.open)) !== wasOpen)
        result.failures.push("contextual help: Space did not restore state");
    }
    if (entry.name === "construction" && !result.failures.length) {
      const disclosure = page.locator(".mwi-guild-point-history");
      const toggle = disclosure.locator(":scope > summary");
      const wasOpen = await disclosure.evaluate((element) => element.open);
      await toggle.press("Enter");
      if ((await disclosure.evaluate((element) => element.open)) === wasOpen)
        result.failures.push("history toggle: Enter did not change open state");
      await toggle.press("Space");
      if ((await disclosure.evaluate((element) => element.open)) !== wasOpen)
        result.failures.push("history toggle: Space did not restore open state");
    }
    if (entry.name === "construction" && !result.failures.length) {
      result.currentTrials = await auditConstructionTrials(page, path.join(directory, `${id}-current-trials.png`));
    }
    if (entry.name === "trials" && !result.failures.length) {
      result.fullscreen = await auditTrialFullscreen(page, path.join(directory, `${id}-fullscreen.png`));
      for (const [name, passed] of Object.entries(result.fullscreen))
        if (!passed) result.failures.push(`fullscreen: ${name}`);
    }
  } catch (error) {
    result.failures.push(error.message);
  } finally {
    result.failures.push(...pageErrors.map((message) => `pageerror: ${message}`));
    if (result.failures.length) {
      try {
        await page.screenshot({ path: path.join(directory, `${id}.png`), timeout: 5000 });
      } catch (error) {
        result.screenshotError = error.message;
      }
    }
    fs.writeFileSync(path.join(directory, `${id}.json`), JSON.stringify(result, null, 2) + "\n");
    await context.close();
  }
  return result;
}

async function main() {
  const plan = auditPlan(process.argv.slice(2));
  const build = runSteps(
    [{ name: "build", command: process.execPath, args: ["tools/build.js"], env: { MWI_ARCHIVE_RELEASE: "0" } }],
    { label: "browser" }
  );
  if (build.exitCode) return build.exitCode;
  const directory = build.directory;
  // This run already built its artifacts. Rebuilding on every page/runtime request
  // wastes work and can mix different source revisions within the same matrix.
  const server = createDevServer({ build() {} });
  let browser;
  const results = [];
  let runError = null;
  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const baseURL = `http://127.0.0.1:${server.address().port}`;
    const { chromium } = await import("playwright");
    browser = await chromium.launch({
      headless: true,
      ...(plan.channel === "chromium" ? {} : { channel: plan.channel })
    });
    const modeLabel = plan.custom
      ? "自定义子集（不代表完整矩阵）"
      : plan.fast
        ? "快速代表宽度矩阵（--fast）"
        : "所选项目的文档矩阵";
    const total = plan.cases.length;
    const parallelTasks = [];
    const serialTasks = [];
    for (let index = 0; index < total; index += 1) {
      const item = { index, entry: plan.cases[index] };
      // Fullscreen tests share browser window state and must run serially.
      if (item.entry.name === "trials") serialTasks.push(item);
      else parallelTasks.push(item);
    }
    const effectiveConcurrency = parallelTasks.length > 1 ? Math.min(plan.concurrency, parallelTasks.length) : 1;
    console.log(`${modeLabel}：${total} 项（并发 ${effectiveConcurrency}）`);
    results.length = total;
    let completed = 0;
    const runOne = async ({ index, entry }) => {
      const started = Date.now();
      const result = await runAuditCase(browser, baseURL, entry, directory);
      results[index] = result;
      completed += 1;
      const elapsed = ((Date.now() - started) / 1000).toFixed(1);
      console.log(
        `[${completed}/${total}] ${result.failures.length ? "FAIL" : "PASS"} ${entry.name}/${entry.locale}/${entry.width} (${elapsed}s)${result.failures.length ? ": " + result.failures.join("; ").slice(0, 1200) : ""}`
      );
    };
    if (parallelTasks.length) {
      let cursor = 0;
      const worker = async () => {
        while (cursor < parallelTasks.length) {
          const next = parallelTasks[cursor++];
          await runOne(next);
        }
      };
      await Promise.all(Array.from({ length: effectiveConcurrency }, () => worker()));
    }
    for (const item of serialTasks) {
      await runOne(item);
    }
    const failed = results.filter((result) => result.failures.length).length;
    console.log(`浏览器审计：${results.length - failed}/${results.length} 通过；报告／失败截图：${directory}`);
    return failed ? 1 : 0;
  } catch (error) {
    runError = error.stack || error.message;
    throw error;
  } finally {
    fs.writeFileSync(
      path.join(directory, "matrix.json"),
      JSON.stringify(
        {
          status:
            !runError && results.length === plan.cases.length && results.every((result) => !result.failures.length)
              ? "passed"
              : "failed",
          error: runError,
          plan,
          completed: results.length,
          results
        },
        null,
        2
      ) + "\n"
    );
    try {
      await browser?.close();
    } finally {
      await new Promise((resolve) => {
        server.close(resolve);
      });
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
