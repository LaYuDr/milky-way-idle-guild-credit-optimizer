#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

export function checkPlan(argv, root = ROOT) {
  const [mode = "full", ...files] = argv;
  if (!["full", "quick", "ci", "handoff"].includes(mode)) throw new Error(`未知检查模式：${mode}`);
  if (mode !== "quick" && files.length) throw new Error("只有 quick 模式接受测试文件参数。");
  if (mode === "quick" && !files.length)
    throw new Error("请明确指定测试文件，例如：npm run check:quick -- test/core.test.js");
  for (const file of files) {
    if (!/^test\/[\w-]+\.test\.js$/.test(file) || !fs.statSync(path.join(root, file)).isFile()) {
      throw new Error(`不是有效的项目测试文件：${file}`);
    }
  }
  const script = (name) => ({ name, command: npm, args: ["run", "--silent", name] });
  const steps = [script("format:check"), script("lint")];
  steps.push(
    mode === "quick"
      ? { name: "test", command: process.execPath, args: ["--test", "--test-reporter=tap", ...new Set(files)] }
      : script("test")
  );
  if (mode !== "quick") steps.push(script("build"), script("verify:repo"));
  if (mode === "ci") steps.push({ name: "clean-diff", command: "git", args: ["diff", "--exit-code"] });
  if (mode === "handoff") {
    steps.push({ name: "diff-check", command: "git", args: ["diff", "--check"] });
  }
  return { mode, steps };
}

function logTail(file, maxBytes = 6000) {
  const size = fs.statSync(file).size;
  const buffer = Buffer.alloc(Math.min(size, maxBytes));
  const fd = fs.openSync(file, "r");
  try {
    fs.readSync(fd, buffer, 0, buffer.length, size - buffer.length);
  } finally {
    fs.closeSync(fd);
  }
  return (size > maxBytes ? "…日志已截短，完整内容见日志文件。\n" : "") + buffer.toString("utf8");
}

function pruneWorkbenchRuns(workbench, label, keep = 20) {
  if (!/^[a-z0-9-]+$/i.test(label) || keep < 1) return;
  const prefix = `${label}-`;
  let entries;
  try {
    entries = fs
      .readdirSync(workbench, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name.startsWith(prefix))
      .map((entry) => {
        const fullPath = path.join(workbench, entry.name);
        try {
          return { fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs };
        } catch (_) {
          return null;
        }
      })
      .filter(Boolean)
      .sort((left, right) => right.mtimeMs - left.mtimeMs);
  } catch (_) {
    return;
  }
  for (const stale of entries.slice(keep)) {
    try {
      fs.rmSync(stale.fullPath, { recursive: true, force: true });
    } catch (_) {
      // Best-effort cleanup of old temporary run logs.
    }
  }
}

// Redirect directly to disk: verbose output cannot exhaust a pipe buffer or flood the model context.
export function runSteps(steps, { root = ROOT, label = "check", print = console.log, githubOutput } = {}) {
  const workbench = path.join(root, ".workbench");
  fs.mkdirSync(workbench, { recursive: true });
  pruneWorkbenchRuns(workbench, label);
  const directory = fs.mkdtempSync(path.join(workbench, `${label}-`));
  if (githubOutput) {
    fs.appendFileSync(githubOutput, `report-directory=${path.relative(root, directory).split(path.sep).join("/")}\n`);
  }
  const results = [];
  let exitCode = 0;
  print(`日志：${directory}`);
  for (const [index, step] of steps.entries()) {
    const log = path.join(directory, `${index + 1}-${step.name}.log`);
    const fd = fs.openSync(log, "w");
    const started = Date.now();
    print(`[${index + 1}/${steps.length}] ${step.name}…`);
    let result;
    try {
      result = spawnSync(step.command, step.args, {
        cwd: root,
        env: { ...process.env, ...step.env },
        stdio: ["ignore", fd, fd],
        timeout: step.timeout ?? 10 * 60 * 1000,
        windowsHide: true
      });
    } finally {
      fs.closeSync(fd);
    }
    exitCode = result.error || result.signal ? 1 : (result.status ?? 1);
    const record = {
      name: step.name,
      exitCode,
      signal: result.signal,
      error: result.error?.message,
      durationMs: Date.now() - started,
      log
    };
    results.push(record);
    const tail = logTail(log);
    const counts = step.name === "test" ? tail.match(/^# (?:tests|pass|fail|skipped|cancelled) \d+$/gm) : null;
    print(
      `${exitCode ? "FAIL" : "PASS"} ${step.name} (${record.durationMs}ms)${counts ? " · " + counts.join("; ") : ""}`
    );
    if (exitCode) {
      print([record.error, record.signal && `signal: ${record.signal}`, tail].filter(Boolean).join("\n"));
      break;
    }
  }
  fs.writeFileSync(
    path.join(directory, "summary.json"),
    JSON.stringify({ exitCode, planned: steps.length, completed: results.length, results }, null, 2) + "\n"
  );
  print(
    `${exitCode ? "检查失败，后续步骤未执行" : "检查通过"}：${results.length}/${steps.length}；完整日志：${directory}`
  );
  return { exitCode, directory, results };
}

export async function runStepsAsync(
  steps,
  { root = ROOT, label = "check", print = console.log, githubOutput, streamProgress = false } = {}
) {
  const workbench = path.join(root, ".workbench");
  fs.mkdirSync(workbench, { recursive: true });
  pruneWorkbenchRuns(workbench, label);
  const directory = fs.mkdtempSync(path.join(workbench, `${label}-`));
  if (githubOutput) {
    fs.appendFileSync(githubOutput, `report-directory=${path.relative(root, directory).split(path.sep).join("/")}\n`);
  }
  const results = [];
  let exitCode = 0;
  print(`日志：${directory}`);
  for (const [index, step] of steps.entries()) {
    const log = path.join(directory, `${index + 1}-${step.name}.log`);
    const logStream = fs.createWriteStream(log);
    const started = Date.now();
    print(`[${index + 1}/${steps.length}] ${step.name}…`);
    const result = await new Promise((resolve) => {
      let settled = false;
      let buffer = "";
      const finish = (outcome) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (streamProgress && buffer.trim()) print(`  ${buffer.trimEnd()}`);
        logStream.end(() => resolve(outcome));
      };
      const child = spawn(step.command, step.args, {
        cwd: root,
        env: { ...process.env, ...step.env },
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true
      });
      const timeoutMs = step.timeout ?? 10 * 60 * 1000;
      const timer = setTimeout(() => {
        child.kill("SIGTERM");
        finish({ status: null, signal: "SIGTERM", error: new Error(`Step timed out after ${timeoutMs}ms`) });
      }, timeoutMs);
      const handleChunk = (chunk) => {
        logStream.write(chunk);
        if (!streamProgress) return;
        buffer += chunk.toString("utf8");
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (line.trim()) print(`  ${line}`);
        }
      };
      child.stdout?.on("data", handleChunk);
      child.stderr?.on("data", handleChunk);
      child.on("error", (error) => finish({ status: null, signal: null, error }));
      child.on("close", (status, signal) => finish({ status, signal, error: null }));
    });
    exitCode = result.error || result.signal ? 1 : (result.status ?? 1);
    const record = {
      name: step.name,
      exitCode,
      signal: result.signal,
      error: result.error?.message,
      durationMs: Date.now() - started,
      log
    };
    results.push(record);
    const tail = logTail(log);
    const counts = step.name === "test" ? tail.match(/^# (?:tests|pass|fail|skipped|cancelled) \d+$/gm) : null;
    print(
      `${exitCode ? "FAIL" : "PASS"} ${step.name} (${record.durationMs}ms)${counts ? " · " + counts.join("; ") : ""}`
    );
    if (exitCode) {
      if (!streamProgress) {
        print([record.error, record.signal && `signal: ${record.signal}`, tail].filter(Boolean).join("\n"));
      } else if (record.error || record.signal) {
        print([record.error, record.signal && `signal: ${record.signal}`].filter(Boolean).join("\n"));
      }
      break;
    }
  }
  fs.writeFileSync(
    path.join(directory, "summary.json"),
    JSON.stringify({ exitCode, planned: steps.length, completed: results.length, results }, null, 2) + "\n"
  );
  print(
    `${exitCode ? "检查失败，后续步骤未执行" : "检查通过"}：${results.length}/${steps.length}；完整日志：${directory}`
  );
  return { exitCode, directory, results };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { mode, steps } = checkPlan(process.argv.slice(2));
    if (mode === "quick") console.log("快速检查：只覆盖指定测试；不替代交付／发布前完整检查。");
    process.exitCode = runSteps(steps, {
      githubOutput: mode === "ci" ? process.env.GITHUB_OUTPUT : undefined
    }).exitCode;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
