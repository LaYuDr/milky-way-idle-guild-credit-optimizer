(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditDom = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function updateRenderedMarkup(element, markup, propertyName) {
    if (!element || element[propertyName] === markup) return false;
    element.innerHTML = markup;
    element[propertyName] = markup;
    return true;
  }

  const ESCAPE_HTML_PATTERN = /[&<>'"]/g;
  const ESCAPE_HTML_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" };
  const SIMPLE_SPRITE_MARKER = /^[a-z0-9_.-]+$/i;

  function escapeHtml(value) {
    return String(value).replace(ESCAPE_HTML_PATTERN, (character) => ESCAPE_HTML_MAP[character]);
  }

  function renderHelpSummary(title, preview) {
    return `<summary class="mwi-help-toggle"><span class="mwi-help-heading">${escapeHtml(title)}</span></summary>${preview ? `<p class="mwi-help-intro">${escapeHtml(preview)}</p>` : ""}`;
  }

  function renderHelpSections(sections) {
    return `<dl class="mwi-help-sections">${sections
      .map(
        ([heading, text]) =>
          `<div><dt>${escapeHtml(heading)}</dt><dd>${String(text)
            .split("\n")
            .filter(Boolean)
            .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
            .join("")}</dd></div>`
      )
      .join("")}</dl>`;
  }

  function itemHridFromIcon(icon) {
    const use = icon && icon.querySelector("use");
    const href = use && (use.getAttribute("href") || use.getAttribute("xlink:href"));
    if (!href || !href.includes("#")) return null;
    return `/items/${href.slice(href.lastIndexOf("#") + 1)}`;
  }

  function enhancementLevelFromIcon(icon) {
    const item = icon && icon.closest('[class*="Item_item"]');
    const label = item && item.querySelector('[class*="Item_enhancementLevel"]');
    const match = String((label && label.textContent) || "")
      .trim()
      .match(/^\+(\d+)$/);
    const level = Number(match && match[1]);
    return Number.isSafeInteger(level) && level >= 0 ? level : 0;
  }

  function spriteBaseFromReference(reference, marker) {
    const value = String(reference || "").trim();
    const normalizedMarker = String(marker || "")
      .trim()
      .toLowerCase();
    if (!value || !normalizedMarker) return "";
    const hashIndex = value.lastIndexOf("#");
    const base = hashIndex >= 0 ? value.slice(0, hashIndex) : value;
    return base.toLowerCase().includes(normalizedMarker) ? base : "";
  }

  function findSpriteBaseHref(root, marker) {
    if (!root) return "";
    const trimmed = String(marker || "").trim();
    if (!trimmed) return "";
    if (typeof root.querySelector === "function" && SIMPLE_SPRITE_MARKER.test(trimmed)) {
      const fast = root.querySelector(`use[href*="${trimmed}"],use[xlink\\:href*="${trimmed}"]`);
      if (fast) {
        const base = spriteBaseFromReference(fast.getAttribute("href") || fast.getAttribute("xlink:href"), trimmed);
        if (base) return base;
      }
    }
    if (typeof root.querySelectorAll !== "function") return "";
    for (const useElement of root.querySelectorAll("use")) {
      const reference = useElement.getAttribute("href") || useElement.getAttribute("xlink:href");
      const base = spriteBaseFromReference(reference, trimmed);
      if (base) return base;
    }
    return "";
  }

  function spriteBaseFromAssetManifest(manifest, marker) {
    if (!manifest || typeof manifest !== "object" || !manifest.files || typeof manifest.files !== "object") return "";
    for (const [name, reference] of Object.entries(manifest.files)) {
      const base = spriteBaseFromReference(reference, marker);
      if (
        base ||
        String(name)
          .toLowerCase()
          .includes(String(marker || "").toLowerCase())
      )
        return base || String(reference);
    }
    return "";
  }

  return {
    updateRenderedMarkup,
    escapeHtml,
    renderHelpSummary,
    renderHelpSections,
    itemHridFromIcon,
    enhancementLevelFromIcon,
    spriteBaseFromReference,
    findSpriteBaseHref,
    spriteBaseFromAssetManifest
  };
});
