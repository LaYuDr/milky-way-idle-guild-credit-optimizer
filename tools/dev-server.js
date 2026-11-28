"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");
const port = Number(process.env.PORT || 4174);

// Files that feed the build. When none of them changed, reuse the last build.
const SOURCE_ROOTS = ["src", "tools", "package.json"];

function rebuild() {
  execFileSync(process.execPath, [path.join(root, "tools/build.js")], {
    cwd: root,
    env: { ...process.env, MWI_ARCHIVE_RELEASE: "0" },
    stdio: "pipe",
    timeout: 30000
  });
}

function fingerprintTree(base, roots) {
  const hash = crypto.createHash("sha1");
  const visit = (rel) => {
    const abs = path.join(base, rel);
    let stat;
    try {
      stat = fs.statSync(abs);
    } catch (_) {
      return;
    }
    if (stat.isDirectory()) {
      let entries;
      try {
        entries = fs.readdirSync(abs);
      } catch (_) {
        return;
      }
      entries.sort();
      for (const name of entries) {
        if (name === ".DS_Store" || name === "node_modules" || name === ".git") continue;
        visit(path.join(rel, name));
      }
      return;
    }
    hash.update(`${rel}\u0000${stat.size}\u0000${stat.mtimeMs}\n`);
  };
  for (const rel of roots) visit(rel);
  return hash.digest("hex");
}

function etagOf(buffer) {
  return `"${crypto.createHash("sha1").update(buffer).digest("hex").slice(0, 20)}"`;
}

function matchesEtag(request, etag) {
  const raw = String((request.headers && request.headers["if-none-match"]) || "");
  const bare = etag.replace(/^W\//, "");
  return raw.split(",").some((value) => value.trim().replace(/^W\//, "") === bare);
}

function sendBuffer(request, response, body, contentType, extraHeaders = {}) {
  const etag = etagOf(body);
  const headers = {
    "Content-Type": contentType,
    ETag: etag,
    "Cache-Control": "no-cache",
    ...extraHeaders
  };
  if (matchesEtag(request, etag)) {
    response.writeHead(304, headers);
    return response.end();
  }
  headers["Content-Length"] = body.length;
  response.writeHead(200, headers);
  response.end(body);
}

function createDevServer({ build = rebuild, fingerprint = () => fingerprintTree(root, SOURCE_ROOTS) } = {}) {
  let builtFingerprint = null;

  // Rebuild only when a watched source file changed since the last successful build.
  function ensureBuild() {
    const current = fingerprint();
    if (current === builtFingerprint) return;
    build();
    builtFingerprint = current;
  }

  return http.createServer((request, response) => {
    const pathname = new URL(request.url, "http://127.0.0.1").pathname;
    if (pathname === "/game_data/market_values.json") {
      const values = { marketValuesVersion: Date.now(), marketItemValues: { unvisited_material: [20000000] } };
      return sendBuffer(request, response, Buffer.from(JSON.stringify(values)), "application/json; charset=utf-8");
    }
    const files = {
      "/milky-way-idle-guild-assistant.user.js": "milky-way-idle-guild-assistant.user.js",
      "/milky-way-idle-guild-credit-optimizer.user.js": "milky-way-idle-guild-credit-optimizer.user.js",
      "/milky-way-idle-guild-credit-dev-loader.user.js": "milky-way-idle-guild-credit-dev-loader.user.js",
      "/runtime.js": "runtime.js",
      "/test-harness.html": "test-harness.html",
      "/game_data/marketplace.json": "test-marketplace.json",
      "/asset-manifest.json": "test-asset-manifest.json",
      "/assets/misc_sprite.svg": "test-misc-sprite.svg",
      "/assets/skills_sprite.svg": "test-trial-sprite.svg",
      "/assets/combat_monsters_sprite.svg": "test-trial-sprite.svg",
      "/assets/abilities_sprite.svg": "test-trial-sprite.svg",
      "/assets/items_sprite.svg": "test-trial-sprite.svg",
      "/assets/chat_icons_sprite.svg": "test-trial-sprite.svg"
    };
    const filename = files[pathname];
    if (!filename) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return response.end("Not found");
    }
    // Only generated entry points need a fresh build, not fixture assets.
    if (["/runtime.js", "/test-harness.html"].includes(pathname) || pathname.endsWith(".user.js")) {
      try {
        ensureBuild();
      } catch (error) {
        console.error("Development build failed:", error.message);
        response.writeHead(503, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
        return response.end("Build failed; see development server log");
      }
    }
    const file =
      pathname.startsWith("/assets/") || ["/game_data/marketplace.json", "/asset-manifest.json"].includes(pathname)
        ? path.join(root, "tools", filename)
        : path.join(dist, filename);
    if (!fs.existsSync(file)) {
      response.writeHead(503, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      return response.end("Run npm run build first");
    }
    const contentType = filename.endsWith(".html")
      ? "text/html; charset=utf-8"
      : filename.endsWith(".json")
        ? "application/json; charset=utf-8"
        : filename.endsWith(".svg")
          ? "image/svg+xml; charset=utf-8"
          : "application/javascript; charset=utf-8";
    sendBuffer(request, response, fs.readFileSync(file), contentType, { "Access-Control-Allow-Origin": "*" });
  });
}

module.exports = { createDevServer, rebuild, fingerprintTree, etagOf };

if (require.main === module) {
  createDevServer().listen(port, "127.0.0.1", () => {
    console.log(`Tampermonkey loader URL: http://127.0.0.1:${port}/milky-way-idle-guild-credit-dev-loader.user.js`);
  });
}
