(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildShrineEffects = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const EFFECT_NAME_KEYS = {
    action_speed: "shrineEffectActionSpeed",
    attack_speed: "shrineEffectAttackSpeed",
    cast_speed: "shrineEffectCastSpeed",
    efficiency: "shrineEffectEfficiency",
    damage: "shrineEffectDamage",
    essence_find: "shrineEffectEssenceFind",
    max_hitpoints: "shrineEffectMaxHp",
    max_manapoints: "shrineEffectMaxMp",
    rare_find: "shrineEffectRareFind",
    wisdom: "shrineEffectExperience",
    skilling_experience: "shrineEffectExperience",
    combat_experience: "shrineEffectExperience"
  };
  const FLAT_PERCENT_TYPES = new Set([
    "action_speed",
    "cast_speed",
    "efficiency",
    "essence_find",
    "rare_find",
    "wisdom",
    "skilling_experience",
    "combat_experience",
    "damage",
    "critical_rate",
    "critical_damage",
    "physical_amplify",
    "water_amplify",
    "nature_amplify",
    "fire_amplify",
    "healing_amplify",
    "life_steal",
    "physical_thorns",
    "elemental_thorns",
    "retaliation",
    "hp_regen",
    "mp_regen",
    "combat_drop_rate",
    "combat_drop_quantity",
    "gathering",
    "task_action_speed",
    "gourmet",
    "processing",
    "artisan",
    "blessed"
  ]);
  const SHRINE_BUFF_PATTERN = /^\/guild_buffs\/(tempo|spirit|force|rarity|scholar)_(skilling|life|combat)$/;
  const numberFormatCache = new Map();

  function getNumberFormatter(locale, percent) {
    const key = `${locale}|${percent ? "p" : "d"}`;
    let formatter = numberFormatCache.get(key);
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, {
        style: percent ? "percent" : "decimal",
        maximumFractionDigits: 3,
        signDisplay: "always"
      });
      numberFormatCache.set(key, formatter);
    }
    return formatter;
  }

  function createFormatter({ core, t, ui }) {
    function name(effect) {
      const type = effect.typeHrid.split("/").pop();
      return EFFECT_NAME_KEYS[type] ? t(EFFECT_NAME_KEYS[type]) : effect.typeHrid;
    }
    function value(effect, number) {
      if (number === null || !Number.isFinite(number)) return "—";
      const percent = effect.kind === "ratio" || FLAT_PERCENT_TYPES.has(effect.typeHrid.split("/").pop());
      return getNumberFormatter(ui().locale, percent).format(number);
    }
    function perLevel(detail, separator = " · ") {
      const effects = core.guildBuffLevelEffects(detail);
      if (!effects.length) return t("shrineEffectsUnavailable");
      return effects
        .map((effect) =>
          t(effect.first === effect.increment ? "shrineEffectPerLevel" : "shrineEffectFirstAndPerLevel", {
            effect: name(effect),
            value: value(effect, effect.increment),
            first: value(effect, effect.first)
          })
        )
        .join(separator);
    }
    function summary(detail) {
      const effects = core.guildBuffLevelEffects(detail);
      if (!effects.length) return t("shrineEffectsUnavailable");
      const describe = (field) =>
        effects.map((effect) => `${name(effect)} ${value(effect, effect[field])}`).join(" · ");
      return effects.every((effect) => effect.first === effect.increment)
        ? t("shrineEffectsPerLevel", { effects: describe("increment") })
        : t("shrineEffectsFirstAndPerLevel", { first: describe("first"), later: describe("increment") });
    }
    function atLevel(detail, level) {
      if (!Number.isSafeInteger(level) || level < 0) return t("shrineEffectsUnavailable");
      const effects = core.guildBuffLevelEffects(detail);
      if (!effects.length) return t("shrineEffectsUnavailable");
      return effects
        .map((effect) => `${name(effect)} ${value(effect, core.guildBuffEffectAtLevel(effect, level))}`)
        .join("\n");
    }
    function profileSummary(entries, hrid, level) {
      const match = SHRINE_BUFF_PATTERN.exec(hrid || "");
      const exact = entries.find((entry) => entry.hrid === hrid);
      const entry =
        exact ||
        (match &&
          entries.find(
            ({ detail }) =>
              detail?.shrineHrid === `/guild_shrines/${match[1]}` && detail.isCombat === (match[2] === "combat")
          ));
      return Number.isSafeInteger(level) && level >= 0 ? atLevel(entry?.detail, level) : perLevel(entry?.detail, "\n");
    }
    return { name, value, perLevel, summary, atLevel, profileSummary };
  }
  return { createFormatter };
});
