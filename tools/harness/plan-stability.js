/* exported runPlanStabilityAudit */
/* global waitFor */
const runPlanStabilityAudit = async () => {
  await window.__mwiLayoutAuditReady;
  const list = await waitFor(() => document.querySelector('[data-role="upgrade-plan-list"]'));
  const firstPlan = await waitFor(() => list.querySelector(".mwi-upgrade-plan"));
  const originalPlans = [...list.querySelectorAll(".mwi-upgrade-plan")];
  let mutationCount = 0;
  const observer = new MutationObserver((records) => {
    mutationCount += records.length;
  });
  observer.observe(list, { attributes: true, childList: true, subtree: true });
  const bridge = window.__mwiGuildCreditBridge;
  for (let index = 0; index < 3; index += 1) {
    bridge.characterItems = bridge.characterItems.map((item) =>
      item.itemHrid === "/items/guild_token" ? { ...item, count: item.count + 1 } : item
    );
    bridge.characterItemsRevision = Number(bridge.characterItemsRevision || 0) + 1;
    bridge.onCharacterItemsUpdated?.();
    await new Promise((resolve) => {
      setTimeout(resolve, 220);
    });
  }
  observer.disconnect();
  return {
    checks: {
      plansRetainTheirNodes: list.querySelector(".mwi-upgrade-plan") === firstPlan,
      everyPlanRetainsItsNode: originalPlans.every(
        (plan, index) => list.querySelectorAll(".mwi-upgrade-plan")[index] === plan
      ),
      planAnimationIsDisabled: getComputedStyle(firstPlan).animationName === "none",
      panelDoesNotOverflow:
        document.getElementById("mwi-credit-optimizer").scrollWidth <=
        document.getElementById("mwi-credit-optimizer").clientWidth
    },
    mutationCount,
    sameFirstPlan: list.querySelector(".mwi-upgrade-plan") === firstPlan,
    indexCount: list.querySelectorAll(".mwi-upgrade-plan-index").length,
    animationName: getComputedStyle(firstPlan).animationName,
    rootOverflow:
      document.getElementById("mwi-credit-optimizer").scrollWidth -
      document.getElementById("mwi-credit-optimizer").clientWidth
  };
};
