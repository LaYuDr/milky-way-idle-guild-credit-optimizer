/* exported advisorCard, advisorSurface, advisorQuantityGuide, prepareTokenGuideAudit */
/* global tokenGuideAudit, waitFor, normalizedText */
const advisorCard = () =>
  document.getElementById("mwi-guild-exchange-advisor-host")?.shadowRoot?.querySelector('[data-role="advisor"]');
const advisorSurface = () =>
  document.getElementById("mwi-guild-exchange-advisor-host")?.shadowRoot?.querySelector('[data-role="advisor-stack"]');
const advisorQuantityGuide = () =>
  document.getElementById("mwi-guild-exchange-advisor-host")?.shadowRoot?.querySelector('[data-role="quantity-guide"]');

const prepareTokenGuideAudit = async () => {
  const creditTab = await waitFor(() => document.querySelector('[data-mwi-credit-tab="true"]'));
  creditTab.click();
  const panel = await waitFor(() => document.getElementById("mwi-credit-optimizer"));
  panel.querySelector('[data-role="view-upgrade"]').click();
  await waitFor(() => panel.querySelector(".mwi-upgrade-plan"));
  const greenCreditHrid = "/items/green_guild_credit";
  const greenRow = await waitFor(() => panel.querySelector(`.mwi-material-row[data-item-hrid="${greenCreditHrid}"]`));
  const tokenModeButton = greenRow.querySelector(
    `[data-role="toggle-credit-token-mode"][data-credit-hrid="${greenCreditHrid}"]`
  );
  if (tokenModeButton.getAttribute("aria-pressed") !== "true") tokenModeButton.click();
  const guideToggle = panel.querySelector('[data-role="toggle-shrine-guide"]');
  if (guideToggle.getAttribute("aria-pressed") !== "true") guideToggle.click();

  const route = panel.querySelector('[data-role="shrine-guide-route"]');
  const nativeModal = document.querySelector(".GuildPanel_exchangeModalContent__test");
  const materialItem = nativeModal.querySelector('[data-test-exchange-item="beast_hide"]');
  const tokenItem = nativeModal.querySelector('[data-test-exchange-item="guild_token"]');
  const creditItem = nativeModal.querySelector('[data-test-exchange-item="green_guild_credit"]');
  await waitFor(
    () => route.dataset.status === "use_guild_token" && tokenItem.getAttribute("data-mwi-shrine-guide") === "active"
  );
  const refreshedGreenRow = panel.querySelector(`.mwi-material-row[data-item-hrid="${greenCreditHrid}"]`);
  const tokenPlan = refreshedGreenRow
    .querySelector('[data-guide-item-hrid="/items/guild_token"]')
    ?.closest(".mwi-material-plan");
  const requiredTokens = Number(
    normalizedText(tokenPlan?.querySelector(".mwi-material-plan-need strong")).replace(/[^\d]/g, "")
  );
  const chooseToken = {
    nativeItemCount: nativeModal.querySelectorAll(".Item_item__test").length,
    allItemsPresent: Boolean(materialItem && tokenItem && creditItem),
    routeStatus: route.dataset.status,
    routeTitle: normalizedText(route.querySelector('[data-role="shrine-guide-title"]')),
    tokenGuideRole: tokenItem.getAttribute("data-mwi-shrine-guide") || "",
    requiredTokens,
    quantityGuideRole: document.getElementById("test-exchange-count").getAttribute("data-mwi-shrine-guide") || "",
    quantityHintPresent: Boolean(document.getElementById("mwi-shrine-guide-quantity-hint"))
  };

  nativeModal.insertBefore(tokenItem, materialItem);
  tokenItem.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  const paymentInput = document.getElementById("test-exchange-payment");
  const quantityInput = document.getElementById("test-exchange-count");
  let autofillInputEvents = 0;
  quantityInput.addEventListener("input", () => {
    autofillInputEvents += 1;
    const selectedItem = nativeModal.querySelector("[data-test-exchange-item]")?.dataset.testExchangeItem;
    paymentInput.value = String(
      selectedItem === "guild_token" ? Math.floor(Number(quantityInput.value) / 10) : Number(quantityInput.value) * 4
    );
  });
  const quantityHint = await waitFor(() => {
    const hint = document.getElementById("mwi-shrine-guide-quantity-hint");
    const visualHint = advisorQuantityGuide();
    return route.dataset.status === "set_quantity" &&
      quantityInput.getAttribute("data-mwi-shrine-guide") === "active" &&
      hint &&
      visualHint &&
      !visualHint.hidden
      ? { semantic: hint, visual: visualHint }
      : null;
  });
  const visibleAdvisor = await waitFor(() => {
    const card = advisorCard();
    return card && !card.hidden ? card : null;
  });
  const visibleAdvisorSurface = await waitFor(() => {
    const surface = advisorSurface();
    return surface && !surface.hidden ? surface : null;
  });
  const hintSummary = normalizedText(quantityHint.visual.querySelector('[data-role="quantity-hint-summary"]'));
  const hintDetailNode = quantityHint.visual.querySelector('[data-role="quantity-hint-detail"]');
  const hintDetail = normalizedText(hintDetailNode);
  const hintDetailNumbers = Array.from(hintDetail.matchAll(/\d[\d,]*/g), (match) => Number(match[0].replace(/,/g, "")));
  const setQuantity = {
    routeStatus: route.dataset.status,
    routeTitle: normalizedText(route.querySelector('[data-role="shrine-guide-title"]')),
    selectedItem: nativeModal.querySelector(".Item_item__test")?.dataset.testExchangeItem || "",
    quantityGuideRole: quantityInput.getAttribute("data-mwi-shrine-guide") || "",
    quantityDescribedBy: quantityInput.getAttribute("aria-describedby") || "",
    paymentGuideRole: paymentInput.getAttribute("data-mwi-shrine-guide") || "",
    paymentDescribedBy: paymentInput.getAttribute("aria-describedby") || "",
    hintPresent: Boolean(quantityHint.semantic && quantityHint.visual),
    semanticHintFollowsTargetInput:
      quantityHint.semantic.previousElementSibling === quantityInput.closest('[class*="GuildPanel_quantityInputs"]'),
    visualHintSharesAdvisorSurface: quantityHint.visual.parentElement === advisorSurface(),
    hintSummary,
    hintHasUnit: Boolean(quantityHint.visual.querySelector('[data-role="quantity-hint-unit"]')),
    hintBackground: getComputedStyle(quantityHint.visual).backgroundColor,
    hintBorderWidth: getComputedStyle(quantityHint.visual).borderWidth,
    semanticHintClipPath: getComputedStyle(quantityHint.semantic).clipPath,
    hintDetailPosition: getComputedStyle(hintDetailNode).position,
    hintPointerEvents: getComputedStyle(quantityHint.visual).pointerEvents,
    hintUserSelect: getComputedStyle(quantityHint.visual).userSelect,
    quantityAnimation: getComputedStyle(quantityInput).animationName,
    quantityValue: Number(quantityInput.value),
    paymentValue: Number(paymentInput.value),
    autofillInputEvents,
    hintDetail,
    hintDetailHidden: hintDetailNode.hidden,
    hintDetailNumbers,
    advisorVisible: !visibleAdvisor.hidden,
    advisorSurfaceVisible: !visibleAdvisorSurface.hidden
  };
  const report = {
    chooseToken,
    setQuantity,
    checks: {
      modalContainsMaterialTokenAndCredit: chooseToken.nativeItemCount === 3 && chooseToken.allItemsPresent,
      guildTokenModeShowsRequirement:
        chooseToken.routeStatus === "use_guild_token" &&
        chooseToken.tokenGuideRole === "active" &&
        chooseToken.requiredTokens === 300 &&
        chooseToken.routeTitle.includes("300"),
      quantityWaitsForGuildTokenSelection: chooseToken.quantityGuideRole === "" && !chooseToken.quantityHintPresent,
      selectedGuildTokenEntersQuantityState:
        setQuantity.selectedItem === "guild_token" &&
        setQuantity.routeStatus === "set_quantity" &&
        setQuantity.quantityGuideRole === "active",
      inlineHintDescribesQuantityInput:
        setQuantity.hintPresent &&
        setQuantity.quantityDescribedBy.split(/\s+/).includes("mwi-shrine-guide-quantity-hint") &&
        setQuantity.semanticHintFollowsTargetInput &&
        setQuantity.visualHintSharesAdvisorSurface &&
        setQuantity.hintSummary ===
          (document.documentElement.lang.toLowerCase().startsWith("zh")
            ? "完成当前规划需要「公会代币」300个，获得「绿色公会信用点」3,000个"
            : "To complete the current plan, you need “Guild Token” × 300 and receive “Green Guild Credit” × 3,000.") &&
        !setQuantity.hintHasUnit,
      quantityHintUsesQuietPresentation:
        setQuantity.hintBackground === "rgb(23, 25, 39)" &&
        setQuantity.hintBorderWidth === "1px" &&
        setQuantity.semanticHintClipPath !== "none" &&
        setQuantity.hintDetailPosition === "absolute" &&
        setQuantity.hintPointerEvents === "auto" &&
        setQuantity.hintUserSelect === "text" &&
        setQuantity.quantityAnimation === "none",
      onlyTargetReceiveInputHighlighted:
        setQuantity.quantityGuideRole === "active" &&
        setQuantity.paymentGuideRole === "" &&
        setQuantity.paymentDescribedBy === "",
      plannedRequirementRemainsVisible:
        setQuantity.hintSummary.includes("300") && setQuantity.hintSummary.includes("3,000"),
      inventoryCappedQuantityAutofillsOnce:
        setQuantity.quantityValue === 1250 && setQuantity.paymentValue === 125 && setQuantity.autofillInputEvents === 1,
      currentExchangeDistinguishesBatchesAndTokens:
        setQuantity.routeTitle.includes("125") &&
        !setQuantity.hintDetailHidden &&
        setQuantity.hintDetailNumbers.length >= 2 &&
        setQuantity.hintDetailNumbers[0] === 125 &&
        setQuantity.hintDetailNumbers[1] === 125,
      exchangeAdvisorCoexistsWithGuildTokenGuide: setQuantity.advisorVisible && setQuantity.advisorSurfaceVisible
    }
  };
  document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
  document.body.dataset.tokenGuideAuditReady = "true";
  return report;
};

window.__mwiTokenGuideAuditReady = tokenGuideAudit ? prepareTokenGuideAudit() : Promise.resolve(null);
