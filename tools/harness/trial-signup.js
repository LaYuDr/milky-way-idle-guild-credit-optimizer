/* exported auditTrialSignupWarnings, lowWorkHasIcon, lowWorkTextIsRed */
/* global waitFor */
async function auditTrialSignupWarnings() {
  const api = window.MwiGuildTrialHistory;
  const en = new URLSearchParams(location.search).get("locale") === "en";
  const project = "/guild_skilling/foraging";
  const week = Date.parse("2026-09-25T00:00:00Z");
  let records = [
    {
      schemaVersion: 1,
      kind: "skilling",
      guildId: "warning-fixture",
      trialHrid: project,
      weekStartAt: week - 7 * 86400000,
      capturedAt: week - 1,
      party: { done: true },
      rows: [
        { characterId: 1, workDone: 72 },
        { characterId: 2, workDone: 90 },
        { characterId: 3, workDone: 9838 }
      ]
    }
  ];
  let context = {
    guild: { id: "warning-fixture", currentWeekStartAt: week },
    roster: { 1: { name: "Low member" }, 2: { name: "Boundary member" }, 3: { name: "Other member" } },
    signups: Object.fromEntries(
      [1, 2, 3].map((id) => [id, { signupWeekStartAt: week, signedUpSkillingTrialHrid: project }])
    )
  };
  const originalRecords = JSON.stringify(records);
  const modal = document.createElement("div");
  modal.className = "GuildPanel_signupModal__fixture";
  modal.innerHTML = `<div class="GuildPanel_name__fixture">${en ? "Foraging" : "采摘"}</div><div class="GuildPanel_memberList__fixture"><span class="GuildPanel_memberRow__fixture"><span class="GuildPanel_memberName__fixture" title="Native title"><span class="CharacterName_characterName__fixture"><span class="CharacterName_name__fixture CharacterName_custom_fixture__fixture" data-name="Low member"><span>Low member</span></span></span></span><span>Lv. 100</span></span><span class="GuildPanel_memberName__fixture">Boundary member</span></div>`;
  const low = modal.querySelector('[class*="GuildPanel_memberName__"]');
  let clicks = 0;
  low.addEventListener("click", () => clicks++);
  const t = window.MwiGuildCreditLocalization.createLocalizer(en ? "en" : "zh").t;
  const warning = window.MwiGuildTrialSignupWarning.create({
    document,
    pageWindow: window,
    trialHistoryApi: api,
    getRecords: () => records,
    getContext: () => context,
    t
  });
  warning.start();
  document.body.append(modal);
  await waitFor(() => low.hasAttribute("data-mwi-trial-low-work"));
  low.click();
  const checks = {
    signupWarningRowAndIcon:
      lowWorkHasIcon(low) && getComputedStyle(low.parentElement).backgroundColor === "rgb(82, 45, 61)",
    signupListNotTinted: getComputedStyle(low.parentElement.parentElement).backgroundColor !== "rgb(82, 45, 61)",
    signupOnlyLowMarked: modal.querySelectorAll("[data-mwi-trial-low-work]").length === 1,
    signupNativeClickPreserved: clicks === 1 && low.isConnected,
    signupReasonAndColor:
      low.title.includes("0.72%") &&
      low.title.includes("0.9%") &&
      getComputedStyle(low).color === "rgb(255, 167, 181)" &&
      lowWorkTextIsRed(low)
  };
  warning.dispose();
  const restoredName = low.querySelector("[data-name]");
  checks.signupWarningDecorationRestored =
    !lowWorkHasIcon(low) && getComputedStyle(low.parentElement).backgroundColor !== "rgb(82, 45, 61)";
  checks.signupPersonalizedNameRestored =
    getComputedStyle(restoredName).backgroundImage.includes("linear-gradient") &&
    getComputedStyle(restoredName, "::before").display !== "none" &&
    low.title === "Native title";
  warning.start();
  // Reused native nodes must lose stale decoration on a name/project change.
  low.textContent = "Other member";
  await waitFor(() => !low.hasAttribute("data-mwi-trial-low-work"));
  checks.signupReusedNameRestored = low.title === "Native title" && !low.hasAttribute("aria-description");
  low.textContent = "Low member";
  await waitFor(() => low.hasAttribute("data-mwi-trial-low-work"));
  const heading = modal.firstElementChild;
  heading.textContent = en ? "Badger" : "试炼獾";
  await waitFor(() => !low.hasAttribute("data-mwi-trial-low-work"));
  checks.signupCombatUnmarked = !modal.querySelector("[data-mwi-trial-low-work]");
  heading.textContent = en ? "Foraging" : "采摘";
  await waitFor(() => low.hasAttribute("data-mwi-trial-low-work"));
  context = { ...context, roster: { ...context.roster, 4: { name: "Low member" } } };
  warning.refresh();
  await waitFor(() => !low.hasAttribute("data-mwi-trial-low-work"));
  checks.signupAmbiguousNamesUnmarked = true;
  context = { ...context, roster: { 1: { name: "Low member" } } };
  warning.refresh();
  await waitFor(() => low.hasAttribute("data-mwi-trial-low-work"));
  context = { ...context, guild: { ...context.guild, id: "other-guild" } };
  warning.refresh();
  await waitFor(() => !low.hasAttribute("data-mwi-trial-low-work"));
  checks.signupGuildSwitchRestored = low.title === "Native title";
  context = { ...context, guild: { ...context.guild, id: "warning-fixture" } };
  warning.refresh();
  await waitFor(() => low.hasAttribute("data-mwi-trial-low-work"));
  warning.dispose();
  checks.signupDisposeRestored = !low.hasAttribute("data-mwi-trial-low-work") && low.title === "Native title";
  checks.signupRecordsUnchanged = JSON.stringify(records) === originalRecords;
  modal.remove();
  return checks;
}

function lowWorkHasIcon(node) {
  const icon = getComputedStyle(node, "::before");
  return icon.content === '""' && icon.width === "14px" && icon.maskImage.includes("data:image/svg+xml");
}

function lowWorkTextIsRed(node) {
  const text = node.querySelector('.mwi-trial-name-text,[class*="CharacterName_name__"]');
  if (!text) return false;
  return (
    [text, ...text.querySelectorAll("span")].every((part) => {
      const style = getComputedStyle(part);
      return (
        style.color === "rgb(255, 167, 181)" &&
        style.webkitTextFillColor === "rgb(255, 167, 181)" &&
        style.backgroundImage === "none" &&
        style.textShadow === "none"
      );
    }) && ["::before", "::after"].every((pseudo) => getComputedStyle(text, pseudo).display === "none")
  );
}
