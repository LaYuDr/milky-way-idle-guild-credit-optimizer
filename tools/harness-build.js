"use strict";

const fs = require("node:fs");
const path = require("node:path");
const MARKER = /^[ \t]*\/\/ HARNESS: ([a-z-]+\.js)$/gm;

function harnessFiles(root) {
  const template = fs.readFileSync(path.join(root, "tools/test-harness.html"), "utf8");
  return [...template.matchAll(MARKER)].map((match) => `tools/harness/${match[1]}`);
}

function renderHarness(root) {
  const template = fs.readFileSync(path.join(root, "tools/test-harness.html"), "utf8");
  const seen = new Set();
  const output = template.replace(MARKER, (_marker, file) => {
    if (seen.has(file)) throw new Error(`Duplicate harness fragment: ${file}`);
    seen.add(file);
    const code = fs.readFileSync(path.join(root, "tools/harness", file), "utf8");
    return code.trimEnd();
  });
  const files = fs.readdirSync(path.join(root, "tools/harness")).filter((file) => file.endsWith(".js"));
  if (!seen.size || output.includes("// HARNESS:") || files.some((file) => !seen.has(file))) {
    throw new Error("Harness template contains an invalid marker or omits a fragment.");
  }
  return output;
}

module.exports = { harnessFiles, renderHarness };
