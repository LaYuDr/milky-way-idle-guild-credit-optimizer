(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditSidebarDom = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SIDEBAR_LABELS = {
    "zh-CN": [
      "库存",
      "装备",
      "技能",
      "护符",
      "配装",
      "房屋",
      "收获",
      "护身符",
      "符咒",
      "符石",
      "庫存",
      "裝備",
      "護符",
      "護身符",
      "配裝",
      "收穫"
    ],
    en: [
      "Inventory",
      "Equipment",
      "Abilities",
      "Talismans",
      "Loadouts",
      "Loadout",
      "Skills",
      "House",
      "Harvest",
      "Gathering"
    ]
  };
  const OTHER_LOCALE_LABELS = [
    "Inventario",
    "Equipo",
    "Habilidades",
    "Casa",
    "Equipamientos",
    "Inventaire",
    "Équipement",
    "Capacités",
    "Maison",
    "Tenues",
    "所持品",
    "装備",
    "アビリティ",
    "ハウス",
    "ロードアウト",
    "인벤토리",
    "장비",
    "어빌리티",
    "하우스",
    "로드아웃",
    "Inventário",
    "Equipamento",
    "Técnicas",
    "Инвентарь",
    "Снаряжение",
    "Умения",
    "Дом",
    "Сборки"
  ];
  const EXPECTED_LABELS = new Set([...Object.values(SIDEBAR_LABELS).flat(), ...OTHER_LOCALE_LABELS]);
  const TAB_BAR_SELECTOR =
    '[role="tablist"],.MuiTabs-flexContainer,[class*="TabsComponent_tabsContainer"],[class*="TabsComponent_tabList"],[class*="CharacterManagement_"]';
  const MAX_SIDEBAR_ANCESTORS = 12;

  function classNameOf(node) {
    return typeof node?.className === "string" ? node.className : String(node?.getAttribute?.("class") || "");
  }

  function isBadgeNode(node) {
    return /(?:^|\s)MuiBadge-badge(?:\s|$)|TabsComponent_badgeGroup|BadgeChip/.test(classNameOf(node));
  }

  function extractTabText(node) {
    if (!node) return "";
    if (node.nodeType === 3) return String(node.nodeValue ?? node.textContent ?? "");
    if (isBadgeNode(node)) return "";
    const childNodes = node.childNodes;
    if (childNodes && childNodes.length > 0) {
      let text = "";
      for (let index = 0; index < childNodes.length; index += 1) {
        text += extractTabText(childNodes[index]);
      }
      return text;
    }
    return String(node.textContent ?? node.innerText ?? "");
  }

  function labelForTab(tab) {
    return extractTabText(tab)
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\s*\d+\+?$/, "")
      .trim();
  }

  function isPanelHost(node) {
    return /tabPanelsContainer/.test(classNameOf(node));
  }

  function isCharacterManagementTabBar(tabBar) {
    let current = tabBar;
    for (let depth = 0; depth < MAX_SIDEBAR_ANCESTORS; depth += 1) {
      const parent = current?.parentElement;
      if (!parent || /^(BODY|HTML|MAIN)$/.test(parent.tagName || "") || isPanelHost(parent)) return false;
      if (/CharacterManagement_/.test(classNameOf(parent))) return true;
      current = parent;
    }
    return false;
  }

  function isTabLikeElement(node) {
    if (!node) return false;
    if (node.tagName === "BUTTON") return true;
    if (node.getAttribute?.("role") === "tab") return true;
    return /(?:^|\s)MuiTab-root(?:\s|$)/.test(classNameOf(node));
  }

  function containsNativeTabBar(node) {
    if (nativeTabs(node).length >= 4) return true;
    return Array.from(node.querySelectorAll?.(`${TAB_BAR_SELECTOR},nav`) || []).some(
      (candidate) => nativeTabs(candidate).length >= 4
    );
  }

  function findPanelHost(tabBar) {
    let branch = tabBar;
    // Resolve the nearest shared container instead of assuming a fixed number
    // of Material UI wrappers. Never escape a panel into an unrelated sidebar.
    for (let depth = 0; depth < MAX_SIDEBAR_ANCESTORS; depth += 1) {
      const parent = branch?.parentElement;
      if (!parent || /^(BODY|HTML|MAIN)$/.test(parent.tagName || "") || isPanelHost(parent)) return null;
      const siblings = Array.from(parent.children || []).filter((node) => node !== branch);
      const panelHosts = siblings.filter(isPanelHost);
      if (siblings.some((node) => !isPanelHost(node) && containsNativeTabBar(node))) return null;
      if (panelHosts.length) return panelHosts.length === 1 ? panelHosts[0] : null;
      branch = parent;
    }
    return null;
  }

  function integrationForCustomTab(tab) {
    const tabBar = tab?.parentElement;
    const panelHost = findPanelHost(tabBar);
    return tabBar && panelHost ? { tabBar, panelHost } : null;
  }

  function sidebarLocale(labels) {
    const counts = { "zh-CN": 0, en: 0 };
    for (const label of Array.isArray(labels) ? labels : []) {
      if (SIDEBAR_LABELS["zh-CN"].includes(label)) counts["zh-CN"] += 1;
      else if (SIDEBAR_LABELS.en.includes(label)) counts.en += 1;
    }
    if (counts["zh-CN"] === counts.en) return null;
    return counts["zh-CN"] > counts.en ? "zh-CN" : "en";
  }

  function nativeTabs(tabBar) {
    const children = tabBar?.children;
    if (!children || children.length < 2) return [];
    const recognized = [];
    for (let index = 0; index < children.length; index += 1) {
      const element = children[index];
      const label = labelForTab(element);
      if (EXPECTED_LABELS.has(label)) recognized.push({ element, label });
    }
    return recognized;
  }

  function visibleTabBar(tabBar) {
    const rect = tabBar?.getBoundingClientRect?.();
    return Boolean(tabBar?.isConnected && rect?.width > 0 && rect?.height > 0);
  }

  function findSidebarIntegration(documentRef, preferredLocale) {
    if (!documentRef) return null;
    let bestIntegration = null;
    const visited = new Set();
    function inspect(candidate) {
      if (!candidate || visited.has(candidate) || isPanelHost(candidate)) return;
      visited.add(candidate);
      const recognized = nativeTabs(candidate);
      const inCharacterManagement = isCharacterManagementTabBar(candidate);
      const tabLike = inCharacterManagement ? Array.from(candidate.children || []).filter(isTabLikeElement) : [];
      const valid = inCharacterManagement
        ? (candidate.children?.length || 0) >= 3 && (recognized.length >= 2 || tabLike.length >= 3)
        : recognized.length >= 4;
      if (!valid) return;
      const panelHost = findPanelHost(candidate);
      if (!panelHost) return;
      const detectedLocale = sidebarLocale(
        recognized.length ? recognized.map((tab) => tab.label) : Array.from(candidate.children || [], labelForTab)
      );
      const prototypeLabels =
        (detectedLocale || preferredLocale) === "zh-CN" ? ["库存", "庫存", "Inventory"] : ["Inventory", "库存", "庫存"];
      const tabPrototype =
        recognized.find((tab) => prototypeLabels.includes(tab.label))?.element ||
        recognized[0]?.element ||
        tabLike[0] ||
        candidate.children[0];
      if (!tabPrototype) return;
      const integration = {
        tabBar: candidate,
        tabPrototype,
        panelHost,
        detectedLocale,
        score: (visibleTabBar(candidate) ? 1000 : 0) + (inCharacterManagement ? 100 : 0) + recognized.length
      };
      if (!bestIntegration || integration.score > bestIntegration.score) bestIntegration = integration;
    }
    function inspectCharacterManagementDescendants(anchor) {
      const stack = Array.from(anchor?.children || []).reverse();
      while (stack.length) {
        const current = stack.pop();
        if (!current || isPanelHost(current)) continue;
        inspect(current);
        const children = current.children;
        if (!children) continue;
        for (let index = children.length - 1; index >= 0; index -= 1) {
          stack.push(children[index]);
        }
      }
    }
    for (const candidate of documentRef.querySelectorAll?.(TAB_BAR_SELECTOR) || []) {
      inspect(candidate);
      if (/CharacterManagement_/.test(classNameOf(candidate))) {
        inspectCharacterManagementDescendants(candidate);
      }
    }
    if (bestIntegration?.score >= 1000) return bestIntegration;
    // Older layouts and startup fixtures may not expose tab roles or MUI
    // classes. Keep a recovery scan, including when targeted layouts are hidden.
    for (const candidate of documentRef.getElementsByTagName?.("*") || []) inspect(candidate);
    return bestIntegration;
  }

  function createIntegrationLocator(documentRef, now = Date.now, find = findSidebarIntegration) {
    let cached = null;
    let scannedAt = -Infinity;
    return function locate(locale) {
      const tabBar = cached?.tabBar;
      const current = tabBar && integrationForCustomTab(cached.tabPrototype);
      const valid =
        visibleTabBar(tabBar) &&
        cached.panelHost.isConnected &&
        cached.tabPrototype.parentElement === tabBar &&
        current?.panelHost === cached.panelHost;
      const timestamp = now();
      if (!valid || timestamp - scannedAt >= 30000) {
        cached = find(documentRef, locale);
        scannedAt = timestamp;
      } else {
        cached.detectedLocale = sidebarLocale(Array.from(tabBar.children, labelForTab));
      }
      return cached;
    };
  }

  function hasForeignIdentity(node) {
    return (
      node?.dataset?.mwitoolsCharacterTab === "true" ||
      node?.dataset?.mwiGitTab === "true" ||
      node?.hasAttribute?.("data-mooncake-enhancement-tab-button")
    );
  }

  function isOwnedSidebarTab(node) {
    if (node?.dataset?.mwiCreditTab !== "true" || hasForeignIdentity(node)) return false;
    // External plugins can clone all data attributes. Their own ID or marker
    // takes precedence over inherited ownership and stale-node markers.
    return node.id === "mwi-credit-sidebar-tab" || (!node.id && node.dataset.mwiCreditSuperseded === "true");
  }

  function suppressStaleMounts(integration, tab, panel) {
    let selected = false;
    const documentRef = integration.tabBar.ownerDocument;
    const stale = [
      ...Array.from(documentRef.querySelectorAll('[data-mwi-credit-tab="true"]')).filter(
        (node) => node !== tab && isOwnedSidebarTab(node)
      ),
      ...Array.from(documentRef.querySelectorAll("#mwi-credit-optimizer,[data-mwi-credit-stale-panel]")).filter(
        (node) =>
          node !== panel &&
          !hasForeignIdentity(node) &&
          (node.id === "mwi-credit-optimizer" || (!node.id && node.hasAttribute("data-mwi-credit-stale-panel")))
      )
    ];
    for (const node of stale) {
      selected ||= node.getAttribute("aria-selected") === "true" && !node.hidden;
      if (node.dataset.mwiCreditSuperseded === "true" && node.hidden) continue;
      node.dataset.mwiCreditSuperseded = "true";
      if (node.id === "mwi-credit-optimizer") node.dataset.mwiCreditStalePanel = "true";
      node.hidden = true;
      node.inert = true;
      node.classList.remove("Mui-selected");
      node.setAttribute("aria-hidden", "true");
      node.setAttribute("aria-selected", "false");
      node.setAttribute("tabindex", "-1");
      // Old panel descendants have fixed IDs too; never let them shadow the live panel.
      for (const identified of [node, ...node.querySelectorAll("[id]")]) identified.removeAttribute("id");
    }
    return selected;
  }

  function prepareTab(tab, panel) {
    tab.id = "mwi-credit-sidebar-tab";
    tab.hidden = false;
    tab.inert = false;
    for (const name of ["disabled", "aria-disabled", "aria-hidden", "data-mwi-credit-superseded"])
      tab.removeAttribute(name);
    tab.classList.remove("Mui-selected");
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", "false");
    tab.setAttribute("aria-controls", panel.id);
    tab.tabIndex = -1;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
  }

  function createTab(tabPrototype, panel, label) {
    const tab = tabPrototype.ownerDocument.createElement("button");
    tab.type = "button";
    tab.className = String(tabPrototype.className || "")
      .split(/\s+/)
      .filter((className) => className && className !== "Mui-selected")
      .join(" ");
    tab.dataset.mwiCreditTab = "true";
    tab.textContent = String(label ?? "");
    prepareTab(tab, panel);
    return tab;
  }

  return Object.freeze({
    SIDEBAR_LABELS,
    sidebarLocale,
    findSidebarIntegration,
    integrationForCustomTab,
    createIntegrationLocator,
    suppressStaleMounts,
    isOwnedSidebarTab,
    prepareTab,
    createTab
  });
});
