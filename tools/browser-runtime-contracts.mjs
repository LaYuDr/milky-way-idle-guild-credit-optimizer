// Cross-module behavior formerly checked by matching userscript source text.
export async function auditRuntimeContracts(page) {
  await page.locator('[data-mwi-credit-tab="true"]').click();
  await page.waitForFunction(() =>
    globalThis.document.querySelector('.mwi-material-row[data-item-hrid="/items/green_guild_credit"]')
  );
  const inventory = await page.evaluate(async () => {
    const row = () =>
      globalThis.document.querySelector('.mwi-material-row[data-item-hrid="/items/green_guild_credit"]');
    const before = row().dataset.guideMissing;
    const bridge = globalThis.window.__mwiGuildCreditBridge;
    bridge.characterItems = bridge.characterItems.map((item) =>
      item.itemHrid === "/items/green_guild_credit" ? { ...item, count: 1000 } : item
    );
    bridge.characterItemsRevision = Number(bridge.characterItemsRevision || 0) + 1;
    bridge.onCharacterItemsUpdated();
    return { before };
  });
  await page.waitForFunction(
    () =>
      globalThis.document.querySelector('.mwi-material-row[data-item-hrid="/items/green_guild_credit"]')?.dataset
        .guideMissing === "2000"
  );
  const checks = { inventoryRevisionRefreshesPlan: inventory.before === "3000" };
  // Keep the native modal for the inventory check; remove it before clicking the credit view.
  await page.evaluate(() => globalThis.document.getElementById("test-exchange-modal").remove());
  await page.locator('[data-role="view-credit"]').click();
  await page.waitForFunction(() => globalThis.document.querySelectorAll(".mwi-credit-section").length === 8);
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    globalThis.window.__mwiMarketSaveAudit = { writes: 0, synchronousWrites: null };
    Storage.prototype.setItem = function (key, value) {
      if (key === "mwi-guild-credit-live-market-v1") globalThis.window.__mwiMarketSaveAudit.writes += 1;
      return setItem.call(this, key, value);
    };
    const bridge = globalThis.window.__mwiGuildCreditBridge;
    bridge.marketObserverActive = true;
    bridge.marketOrderBooks = Object.fromEntries(
      Array.from({ length: 6 }, (_, index) => {
        const itemHrid = `/items/contract_material_${index + 1}`;
        return [
          itemHrid,
          {
            revision: index + 1,
            receivedAt: Date.now(),
            update: { itemHrid, levels: { 0: { a: index + 1, b: index + 1 } } }
          }
        ];
      })
    );
    bridge.marketOrderBookRevision = 6;
    bridge.onMarketOrderBooksUpdated();
    globalThis.window.__mwiMarketSaveAudit.synchronousWrites = globalThis.window.__mwiMarketSaveAudit.writes;
  });
  const readRows = () =>
    page.locator('[data-credit-item-hrid="/items/green_guild_credit"] tbody tr .mwi-item-name').allTextContents();
  await page.waitForFunction(() => {
    const names = [
      ...globalThis.document.querySelectorAll(
        '[data-credit-item-hrid="/items/green_guild_credit"] tbody tr .mwi-item-name'
      )
    ].map((node) => node.textContent);
    return names.join("|") === [1, 2, 3, 4, 5].map((index) => `Contract Material ${index}`).join("|");
  });
  const firstRows = await readRows();
  await page.waitForFunction(() => {
    const raw = localStorage.getItem("mwi-guild-credit-live-market-v1");
    if (!raw) return false;
    const cache = JSON.parse(globalThis.window.MwiGuildStorageCodec.decode(raw));
    return Object.keys(cache.items || {}).length === 6;
  });
  Object.assign(
    checks,
    await page.evaluate(() => {
      const cache = JSON.parse(
        globalThis.window.MwiGuildStorageCodec.decode(localStorage.getItem("mwi-guild-credit-live-market-v1"))
      );
      const restored = globalThis.window.MwiGuildCreditMarketData.restoreLiveMarketData(JSON.stringify(cache));
      const items = [
        ...globalThis.document.querySelectorAll(
          '[data-credit-item-hrid="/items/green_guild_credit"] tbody tr [data-role="market-item-link"]'
        )
      ];
      const english = globalThis.document.documentElement.lang.startsWith("en");
      return {
        marketUpdatesDoNotSaveSynchronously: globalThis.window.__mwiMarketSaveAudit.synchronousWrites === 0,
        marketBurstSavesOnce: globalThis.window.__mwiMarketSaveAudit.writes === 1,
        eightCreditSections: globalThis.document.querySelectorAll(".mwi-credit-section").length === 8,
        fiveBestRowsHaveItemIcons:
          items.length === 5 &&
          items.every((link) =>
            link
              .querySelector("svg use")
              ?.getAttribute("href")
              ?.endsWith(`#${link.dataset.itemHrid.split("/").pop()}`)
          ),
        livePricesSaved: restored.valid && Object.keys(restored.liveData).length === 6,
        viewSaved: JSON.parse(localStorage.getItem("mwi-guild-credit-ui-state-v1")).activeView === "credit",
        englishPanelHasNoChineseCopy:
          !english ||
          !/[\u4e00-\u9fff]/.test(
            globalThis.document.getElementById("mwi-credit-optimizer").innerText.replaceAll("柆雨", "")
          )
      };
    })
  );
  // This update changes ranking, so a stale conversion cache cannot pass.
  await page.evaluate(() => {
    const bridge = globalThis.window.__mwiGuildCreditBridge;
    const itemHrid = "/items/contract_material_6";
    bridge.marketOrderBooks[itemHrid] = {
      revision: 7,
      receivedAt: Date.now(),
      update: { itemHrid, levels: { 0: { a: 0.5, b: 0.5 } } }
    };
    bridge.marketOrderBookRevision = 7;
    bridge.onMarketOrderBooksUpdated();
  });
  await page.waitForFunction(
    () =>
      globalThis.document.querySelector('[data-credit-item-hrid="/items/green_guild_credit"] tbody tr .mwi-item-name')
        ?.textContent === "Contract Material 6"
  );
  const updatedRows = await readRows();
  checks.priceRevisionUpdatesRanking =
    updatedRows.join("|") === [6, 1, 2, 3, 4].map((index) => `Contract Material ${index}`).join("|");
  const reload = new URL(page.url());
  reload.searchParams.set("resetState", "0");
  await page.goto(reload.href, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => globalThis.document.getElementById("test-exchange-modal").remove());
  await page.locator('[data-mwi-credit-tab="true"]').click();
  await page.waitForFunction(
    () =>
      globalThis.document.querySelector('[data-credit-item-hrid="/items/green_guild_credit"] tbody tr .mwi-item-name')
        ?.textContent === "Contract Material 6"
  );
  checks.savedViewRestored =
    (await page.locator("#mwi-credit-optimizer").getAttribute("data-active-view")) === "credit";
  checks.cachedPricesRestoreRanking = JSON.stringify(await readRows()) === JSON.stringify(updatedRows);
  checks.reloadHasNoLiveBridgePrices = await page.evaluate(
    () => Object.keys(globalThis.window.__mwiGuildCreditBridge.marketOrderBooks).length === 0
  );
  Object.assign(
    checks,
    await page.evaluate(async () => {
      // Let the one-time startup discovery finish before measuring mutations.
      await new Promise((resolve) => {
        setTimeout(resolve, 100);
      });
      const document = globalThis.document;
      const queryAll = document.querySelectorAll;
      let fullScans = 0;
      document.querySelectorAll = function (selector) {
        if (selector === "div, span, p") fullScans += 1;
        return queryAll.call(this, selector);
      };
      const counter = document.createElement("span");
      counter.textContent = "Unrelated counter 0";
      document.body.append(counter);
      const points = document.createElement("div");
      points.textContent = "Guild Points This Week: 9,648";
      document.body.append(points);
      try {
        for (let index = 0; index < 8; index += 1) {
          counter.firstChild.data = `Unrelated counter ${index}`;
          await new Promise((resolve) => {
            setTimeout(resolve, 60);
          });
        }
        const discovered = globalThis.window.__mwiGuildCreditBridge.guildCurrentWeekPoints === 9648;
        points.firstChild.data = "Guild Points This Week: 9,700";
        await new Promise((resolve) => {
          setTimeout(resolve, 100);
        });
        return {
          unrelatedChangesDoNotScanWholeDocument: fullScans === 0,
          insertedGuildPointsDiscovered: discovered,
          changedGuildPointsRefreshed: globalThis.window.__mwiGuildCreditBridge.guildCurrentWeekPoints === 9700
        };
      } finally {
        document.querySelectorAll = queryAll;
        counter.remove();
        points.remove();
      }
    })
  );
  Object.assign(checks, await auditGuildTabDomWork(page));
  return { checks, firstRows, updatedRows };
}

async function auditGuildTabDomWork(page) {
  return page.evaluate(async () => {
    const { document, Element, Node, MutationObserver, window } = globalThis;
    const pause = (ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms);
      });
    await pause(350);
    const host = document.createElement("section");
    const bar = document.createElement("nav");
    const content = document.createElement("div");
    host.append(bar, content);
    document.body.append(host);
    const labels = ["概览", "成员", "申请", "试炼", "建筑", "商店", "图标"];
    const markup = Array.from(
      { length: 2000 },
      (_, index) => `<div><span>Entry ${index}</span><span>${index}</span></div>`
    ).join("");
    for (const label of labels) {
      const button = document.createElement("button");
      button.textContent = label;
      button.addEventListener("click", () => {
        content.innerHTML = markup;
        content.dataset.selected = label;
      });
      bar.append(button);
    }
    const queryAll = Element.prototype.querySelectorAll;
    let subtreeScans = 0;
    Element.prototype.querySelectorAll = function (selector) {
      if (selector === "div, span, p" && host.contains(this)) subtreeScans++;
      return queryAll.call(this, selector);
    };
    let completed = 0;
    let ancestorTextReads = 0;
    try {
      for (const button of bar.children) {
        button.click();
        await pause(80);
        if (content.dataset.selected === button.textContent) completed++;
      }
      const textContent = Object.getOwnPropertyDescriptor(Node.prototype, "textContent");
      Object.defineProperty(content, "textContent", {
        configurable: true,
        get() {
          ancestorTextReads++;
          return textContent.get.call(this);
        }
      });
      // A small counter update inside a large native panel must not concatenate
      // all of its unchanged siblings' text while inspecting ancestors.
      content.firstElementChild.firstElementChild.firstChild.data = "Updated counter";
      await pause(100);
    } finally {
      Element.prototype.querySelectorAll = queryAll;
      host.remove();
    }
    await pause(350);
    const bridge = globalThis.window.__mwiGuildCreditBridge;
    const before = bridge.diagnostics.messageCount;
    let diagnosticWrites = 0;
    const observer = new MutationObserver((records) => {
      diagnosticWrites += records.length;
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-mwi-credit-bridge-diagnostics"]
    });
    let immediate;
    let after;
    try {
      for (let index = 0; index < 100; index++) {
        window.dispatchEvent(
          new CustomEvent("__mwiGuildCreditSocketMessageV1", {
            detail: JSON.stringify({ type: "combat_updated", damage: index })
          })
        );
      }
      immediate = bridge.diagnostics.messageCount;
      await pause(300);
      after = JSON.parse(document.documentElement.getAttribute("data-mwi-credit-bridge-diagnostics"));
    } finally {
      observer.disconnect();
    }
    return {
      nativeGuildTabFixturesAllSwitch: completed === labels.length,
      guildTabListsSkipPointSubtreeScans: subtreeScans === 0,
      counterChangesDoNotReadLargeAncestorText: ancestorTextReads === 0,
      socketBurstIsProcessedImmediately: immediate === before + 100,
      socketBurstCoalescesDiagnosticWrites: diagnosticWrites === 1 && after.messageCount === before + 100
    };
  });
}
