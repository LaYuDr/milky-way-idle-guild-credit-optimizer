#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SUITES, auditPlan } from "./browser-audit.mjs";
import { runSteps } from "./check.mjs";

export const EXTRA_SUITES = {
  usage: "tools/browser-usage.mjs",
  persistence: "tools/persistence-audit.mjs"
};

export function browserPlan(argv) {
  const index = argv.indexOf("--suite");
  // Delegate argument validation to the existing matrix parser.
  const selected = argv[index + 1];
  const names =
    selected === "all" ? [...Object.keys(SUITES), ...Object.keys(EXTRA_SUITES)] : (selected || "").split(",");
  if (index < 0 || names.some((name) => !Object.hasOwn(SUITES, name) && !Object.hasOwn(EXTRA_SUITES, name))) {
    throw new Error("请指定有效的 --suite；用 --list 查看全部套件。");
  }
  const matrix = [...new Set(names.filter((name) => Object.hasOwn(SUITES, name)))];
  const extras = [...new Set(names.filter((name) => Object.hasOwn(EXTRA_SUITES, name)))];
  const matrixArgs = [...argv];
  matrixArgs[index + 1] = matrix.join(",") || "layout";
  const validated = auditPlan(matrixArgs);
  if (extras.length && validated.custom) {
    throw new Error("独立套件使用固定矩阵，不接受 --widths/--locales；请单独运行矩阵子集。");
  }
  const command = process.execPath;
  const steps = [];
  if (matrix.length) steps.push({ name: "matrix", command, args: ["tools/browser-audit.mjs", ...matrixArgs] });
  // The usage fixture reads the installable bundle, so always rebuild it first.
  if (extras.includes("usage") && !matrix.length) {
    steps.push({ name: "build", command, args: ["tools/build.js"], env: { MWI_ARCHIVE_RELEASE: "0" } });
  }
  for (const name of extras) {
    steps.push({ name, command, args: [EXTRA_SUITES[name]], env: { MWI_BROWSER_CHANNEL: validated.channel } });
  }
  return { steps, suites: [...matrix, ...extras] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const argv = process.argv.slice(2);
    if (argv.length === 1 && argv[0] === "--list") {
      console.log([...Object.keys(SUITES), ...Object.keys(EXTRA_SUITES)].join("\n"));
    } else {
      const plan = browserPlan(argv);
      console.log(`浏览器套件：${plan.suites.join(", ")}`);
      process.exitCode = runSteps(plan.steps, {
        label: "browser-run",
        githubOutput: process.env.GITHUB_OUTPUT
      }).exitCode;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
