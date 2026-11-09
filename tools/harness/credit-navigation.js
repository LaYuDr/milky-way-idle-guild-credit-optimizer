/* exported auditCreditNavigation */
/* global waitFor */
async function auditCreditNavigation(panel, checks) {
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
  const calls = [];
  const guild = {
    props: { guild: {} },
    tabChanged: (tab) => calls.push(["tab", tab]),
    creditTileClicked: (credit) => {
      calls.push(["credit", credit]);
      root.dataset.exchangeCredit = credit;
    },
    executeExchange: () => {
      throw new Error("Unexpected exchange submission");
    }
  };
  root.__reactContainer$creditNavigation = {
    current: {
      child: {
        stateNode: { handleChangeNavTarget: (target) => calls.push(["navigate", target]) },
        sibling: { stateNode: guild }
      }
    }
  };
  const delay = () =>
    new Promise((resolve) => {
      setTimeout(resolve, 80);
    });
  await waitFor(() => panel.querySelector(".mwi-material-plan-icon .mwi-item-icon")?.checkVisibility());
  const materialLinks = [
    ...panel.querySelectorAll(
      '.mwi-shrine-materials [data-role="guild-credit-link"],.mwi-material-credit [data-role="guild-credit-link"]'
    )
  ];
  checks.materialCreditLinks = materialLinks.length > 0;
  const referenceIcon = panel.querySelector(".mwi-material-plan-icon .mwi-item-icon");
  const creditIcons = [...panel.querySelectorAll(".mwi-material-credit>.mwi-credit-icon-link .mwi-item-icon")];
  const referenceSize = referenceIcon?.getBoundingClientRect();
  checks.materialCreditIconSizeMatchesItem =
    Boolean(referenceSize) &&
    creditIcons.length > 0 &&
    creditIcons.every((icon) => {
      const size = icon.getBoundingClientRect();
      return Math.abs(size.width - referenceSize.width) < 1 && Math.abs(size.height - referenceSize.height) < 1;
    });
  for (const link of materialLinks) {
    link.click();
    await delay();
  }
  checks.materialLinksOpenMatchingCredit = materialLinks.every((link) =>
    calls.some(([kind, credit]) => kind === "credit" && credit === link.dataset.creditHrid)
  );
  panel.querySelector('[data-role="view-credit"]').click();
  await waitFor(() =>
    panel.querySelector('[data-role="results"] .mwi-token-value-row [data-role="guild-credit-link"]')
  );
  const links = [
    ...panel.querySelectorAll('[data-role="results"] .mwi-token-value-row [data-role="guild-credit-link"]')
  ];
  const original = panel.querySelector('[data-role="results"] .mwi-token-value-section');
  const copyHost = panel.querySelector('[data-role="upgrade-token-values"]');
  await waitFor(() => copyHost.querySelectorAll(".mwi-token-value-row").length === 8);
  const copy = () => copyHost.querySelector(".mwi-token-value-section");
  checks.tokenValueOriginalRetained = Boolean(original) && copy() !== original;
  checks.tokenValueCopyPlacement = panel.querySelector('[data-role="upgrade-results"]').nextElementSibling === copyHost;
  const prices = (section) =>
    [...section.querySelectorAll(".mwi-token-value-row")].map((row) => row.textContent.trim()).join("|");
  checks.tokenValueCopyMatchesOriginal = prices(copy()) === prices(original);
  const originalCollapsed = original.dataset.collapsed;
  copy().querySelector('[data-role="toggle-token-values"]').click();
  checks.tokenValueCopyCollapseIndependent =
    copy().dataset.collapsed === "true" && original.dataset.collapsed === originalCollapsed;
  const storedCopy = JSON.parse(localStorage.getItem("mwi-guild-credit-ui-state-v1"));
  checks.tokenValueCopyCollapseSaved =
    storedCopy.guildTokenValuesUpgradeCollapsed === true && storedCopy.guildTokenValuesCollapsed === false;
  copy().querySelector('[data-role="toggle-token-values"]').click();
  copyHost.querySelector('[data-role="guild-credit-link"]').click();
  await delay();
  checks.tokenValueCopyLinkWorks =
    root.dataset.exchangeCredit === copyHost.querySelector('[data-role="guild-credit-link"]').dataset.creditHrid;
  for (const link of links) {
    link.click();
    await delay();
  }
  checks.allEightCreditLinks =
    new Set(links.map((link) => link.dataset.creditHrid)).size === 8 &&
    links.every((link) => calls.some(([kind, credit]) => kind === "credit" && credit === link.dataset.creditHrid));
  const section = panel.querySelector("[data-credit-item-hrid]");
  const collapsed = section.dataset.collapsed;
  section.querySelector('[data-role="guild-credit-link"]').click();
  await delay();
  checks.creditIconDoesNotCollapse = section.dataset.collapsed === collapsed;
  checks.noNestedButtons = !panel.querySelector("button button");
  checks.creditIconsNamed = [...panel.querySelectorAll('[data-role="guild-credit-link"]')].every((link) =>
    Boolean(link.getAttribute("aria-label"))
  );
  checks.onlyNativeNavigation = calls.every(
    ([kind, value]) =>
      kind === "credit" || (kind === "navigate" && value === "guild") || (kind === "tab" && value === "shop")
  );
  root.remove();
  links[0].click();
  await delay();
  checks.creditNavigationFailureVisible = panel
    .querySelector('[data-role="credit-navigation-status"]')
    .checkVisibility();
  panel.querySelector('[data-role="credit-navigation-status"]').hidden = true;
  panel.querySelector('[data-role="view-upgrade"]').click();
  await delay();
}
