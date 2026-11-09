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
  Object.assign(
    checks,
    await page.evaluate(() => {
      const cache = JSON.parse(localStorage.getItem("mwi-guild-credit-live-market-v1"));
      const restored = globalThis.window.MwiGuildCreditMarketData.restoreLiveMarketData(JSON.stringify(cache));
      const items = [
        ...globalThis.document.querySelectorAll(
          '[data-credit-item-hrid="/items/green_guild_credit"] tbody tr [data-role="market-item-link"]'
        )
      ];
      const english = globalThis.document.documentElement.lang.startsWith("en");
      return {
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
  return { checks, firstRows, updatedRows };
}
