(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildCreditConstructionView = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const dateFormatterCache = new Map();
  const segmentRegexCache = new Map();

  function getMonthDayFormatter(locale) {
    let formatter = dateFormatterCache.get(locale);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric" });
      dateFormatterCache.set(locale, formatter);
    }
    return formatter;
  }

  function getSegmentRegex(segment) {
    let regex = segmentRegexCache.get(segment);
    if (!regex) {
      regex = new RegExp(`(^|[/_-])${segment}([/_-]|$)`);
      segmentRegexCache.set(segment, regex);
    }
    return regex;
  }

  function createConstructionView(dependencies) {
    const {
      state,
      buildingDataApi,
      t,
      ui,
      core,
      escapeHtml,
      formatNumber,
      titleCase,
      simpleItemName,
      shrineIdentityValues,
      shrineLevelValue,
      guildBuildingSpriteBaseHref,
      guildBuildingIconMarkup,
      updateRenderedMarkup,
      persistGuildBuildingPlannerState,
      hydrateBridgeData,
      extractItemDetailsFromReact,
      hydrateLocalInitData,
      pageWindow,
      document,
      URL,
      Blob,
      guildTrialFirstStartAt,
      getTrialPointEstimate = () => null,
      getTrialContext = () => null
    } = dependencies;

    const constructionUi = {
      pickerOpen: state.constructionUi?.pickerOpen ?? state.buildingPlans.length === 0,
      expandedBuildingHrids: new Set(state.constructionUi?.expandedBuildingHrids || []),
      guildPointHistoryOpen: state.constructionUi?.guildPointHistoryOpen === true,
      trackedGuildPointEditWeekStarts: new Set(),
      trackedGuildPointEditWarning: null,
      clearUndoPlans: null,
      clearUndoTimer: null
    };

    state.constructionUi = constructionUi;
    let trialWeekTimer = null;
    let trialWeekExpiresAt = null;

    function currentTrialBuildings() {
      const context = getTrialContext();
      const now = Date.now();
      const matching = buildingDataApi.currentLifeTrialBuildings(context, now, state.guildPointSummary?.guildId);
      const week = context?.guild?.currentWeekStartAt;
      const expiresAt = (typeof week === "number" ? week : Date.parse(week)) + 7 * 86400000;
      const nextExpiry = matching.size ? expiresAt : null;
      if (nextExpiry !== trialWeekExpiresAt) {
        if (trialWeekTimer !== null) pageWindow.clearTimeout(trialWeekTimer);
        trialWeekTimer = null;
        trialWeekExpiresAt = nextExpiry;
        if (nextExpiry !== null)
          trialWeekTimer = pageWindow.setTimeout(
            () => {
              trialWeekTimer = null;
              trialWeekExpiresAt = null;
              if (state.panel?.isConnected && !state.panel.hidden && !pageWindow.document?.hidden)
                refreshGuildConstruction(state.panel);
            },
            Math.max(1, nextExpiry - now)
          );
      }
      return matching;
    }

    const guildPointWeekMs = 7 * 24 * 60 * 60 * 1000;

    function currentGuildPointWeekNumber() {
      return Math.max(1, Math.floor((Date.now() - guildTrialFirstStartAt) / guildPointWeekMs) + 1);
    }

    function guildPointForecastStartAt() {
      const start = state.guildPointForecastStartAt;
      return Number.isSafeInteger(start) &&
        start >= guildTrialFirstStartAt &&
        (start - guildTrialFirstStartAt) % guildPointWeekMs === 0
        ? start
        : guildTrialFirstStartAt;
    }

    function setGuildPointForecastStartWeek(value) {
      const week = Number(value);
      if (!Number.isSafeInteger(week) || week < 1 || week > currentGuildPointWeekNumber()) return false;
      state.guildPointForecastStartAt = guildTrialFirstStartAt + (week - 1) * guildPointWeekMs;
      state.guildPointForecastSaveFailed = persistGuildBuildingPlannerState() === false;
      return true;
    }

    function guildPointPlanningWeekCount() {
      const weeks = Number(state.guildPointPlanningWeeks);
      return Number.isSafeInteger(weeks) && weeks >= 0 && weeks <= 12 ? weeks : 0;
    }

    let cachedDefsSource = null;
    let cachedDefsByHrid = null;

    function definitionsByHrid(definitions) {
      if (definitions === cachedDefsSource && cachedDefsByHrid) return cachedDefsByHrid;
      const map = new Map();
      for (const definition of definitions || []) map.set(definition.hrid, definition);
      cachedDefsSource = definitions;
      cachedDefsByHrid = map;
      return map;
    }

    function guildBuildingDefinitions() {
      return buildingDataApi.definitions();
    }

    function guildBuildingLabel(definition) {
      return definition && definition.nameKey
        ? t(definition.nameKey)
        : titleCase(simpleItemName(definition && definition.hrid));
    }

    function guildBuildingLevelRecordMatches(record, fallbackHrid, buildingHrid) {
      const segment = String(buildingHrid || "")
        .split("/")
        .pop()
        .toLowerCase();
      if (!segment) return false;
      const pattern = getSegmentRegex(segment);
      const candidates = shrineIdentityValues(record, fallbackHrid).filter((value) => typeof value === "string");
      return candidates.some((value) => {
        const normalized = value.toLowerCase();
        return normalized === buildingHrid || pattern.test(normalized);
      });
    }

    function readGuildBuildingLevel(definition) {
      const source = state.guildBuildingLevels;
      if (!source) return null;
      const entries = Array.isArray(source)
        ? source.map((record) => [
            record && (record.guildBuildingHrid || record.guildShrineHrid || record.hrid),
            record
          ])
        : Object.entries(source);
      for (const [fallbackHrid, record] of entries) {
        if (!guildBuildingLevelRecordMatches(record, fallbackHrid, definition.hrid)) continue;
        const level = shrineLevelValue(record);
        if (level !== null) return Math.min(level, definition.maxLevel);
      }
      return null;
    }

    function currentGuildBuildingLevel(definition) {
      return readGuildBuildingLevel(definition) ?? 0;
    }

    function guildBuildingLevelSnapshot(definitions) {
      const complete = state.guildBuildingLevelsComplete === true;
      const levels = new Map();
      const knownHrids = new Set();
      for (const definition of definitions) {
        const readLevel = readGuildBuildingLevel(definition);
        levels.set(definition.hrid, readLevel ?? 0);
        if (readLevel !== null || complete) knownHrids.add(definition.hrid);
      }
      return { levels, knownHrids, knownCount: knownHrids.size, totalCount: definitions.length };
    }

    function reconcileGuildBuildingPlans(definitions) {
      const byHrid = definitionsByHrid(definitions);
      let changed = false;
      let adjustedCount = 0;
      let removedCount = 0;
      const reconciled = [];
      for (const plan of state.buildingPlans) {
        const definition = byHrid.get(plan.buildingHrid);
        if (!definition) {
          changed = true;
          removedCount += 1;
          continue;
        }
        const startLevel = currentGuildBuildingLevel(definition);
        const targetLevel = Math.max(0, Math.min(definition.maxLevel, Number(plan.targetLevel) || 0));
        if (targetLevel <= startLevel) {
          changed = true;
          removedCount += 1;
          continue;
        }
        if (startLevel !== plan.startLevel || targetLevel !== plan.targetLevel) {
          changed = true;
          adjustedCount += 1;
        }
        reconciled.push({ ...plan, startLevel, targetLevel });
      }
      if (changed) {
        state.buildingPlans = reconciled;
        persistGuildBuildingPlannerState();
        if (!state.buildingPlanNotice)
          state.buildingPlanNotice = t("buildingPlansReconciled", {
            adjusted: formatNumber(adjustedCount),
            removed: formatNumber(removedCount)
          });
      }
      return { changed, adjustedCount, removedCount };
    }

    function guildPointPlanningBudget(historySummary) {
      const liveAvailable = state.guildPointSummary && state.guildPointSummary.availablePoints;
      const basePoints = state.manualGuildPoints === null ? liveAvailable : state.manualGuildPoints;
      const weeks = guildPointPlanningWeekCount();
      const forecast = guildPointForecastBasis(historySummary);
      const planning = core.calculateGuildPointPlanningBudget(basePoints, forecast.nextWeekForecastPoints, weeks, {
        currentWeekRemaining: forecast.currentWeekRemaining
      });
      return {
        ...planning,
        canProject: planning.status === "ok"
      };
    }

    function guildBuildingPlan(definitions, historySummary) {
      reconcileGuildBuildingPlans(definitions);
      const byHrid = definitionsByHrid(definitions);
      const planning = guildPointPlanningBudget(historySummary);
      return {
        ...core.buildGuildConstructionPlan(
          state.buildingPlans.map((plan) => ({
            ...plan,
            levelCosts: byHrid.get(plan.buildingHrid) && byHrid.get(plan.buildingHrid).levelCosts
          })),
          planning.budget
        ),
        planning
      };
    }

    function syncGuildPointHistory() {
      const summary = state.guildPointSummary;
      if (state.guildStatus === "none" || !summary || state.guildPointSummaryCached) return guildPointHistorySummary();
      const update = core.recordGuildPointObservation(state.guildPointHistory, {
        guildId: summary.guildId,
        lifetimePoints: summary.lifetimePoints,
        availablePoints: summary.availablePoints,
        weekStartAt: state.guildWeekStartAt,
        observedAt: Date.now()
      });
      if (update.changed) {
        state.guildPointHistory = update.history;
        persistGuildBuildingPlannerState();
      }
      return guildPointHistorySummary();
    }

    function supplementedGuildPointHistory() {
      const summary = state.guildPointSummary;
      return core.supplementGuildPointHistory(
        state.guildPointHistory,
        summary?.lifetimePoints,
        currentGuildWeekPoints(),
        Date.now(),
        guildTrialFirstStartAt,
        { forecastStartAt: guildPointForecastStartAt() }
      );
    }

    function currentGuildWeekPoints() {
      const currentWeekStartAt =
        guildTrialFirstStartAt +
        Math.floor((Date.now() - guildTrialFirstStartAt) / (7 * 24 * 60 * 60 * 1000)) * 7 * 24 * 60 * 60 * 1000;
      if (
        state.guildWeekStartAt &&
        Math.floor((state.guildWeekStartAt - guildTrialFirstStartAt) / (7 * 24 * 60 * 60 * 1000)) !==
          Math.floor((currentWeekStartAt - guildTrialFirstStartAt) / (7 * 24 * 60 * 60 * 1000))
      )
        return null;
      const value = state.guildPointSummary?.currentWeekPoints;
      return Number.isSafeInteger(value) && value >= 0 ? value : null;
    }

    function guildPointHistorySummary() {
      const supplemented = supplementedGuildPointHistory();
      const currentWeekStartAt =
        guildTrialFirstStartAt +
        Math.floor((Date.now() - guildTrialFirstStartAt) / (7 * 24 * 60 * 60 * 1000)) * 7 * 24 * 60 * 60 * 1000;
      // Keep observed values for fitting; auto-fill is only a display aid.
      const weeksByStart = new Map(
        [
          ...(supplemented.history?.weeks || []),
          ...(state.guildPointHistory?.weeks || []).filter((record) => record.source !== "estimated")
        ].map((record) => [record.weekStartAt, record])
      );
      const history = core.summarizeGuildPointHistory(
        { ...supplemented.history, weeks: [...weeksByStart.values()] },
        {
          forecastStartAt: guildPointForecastStartAt(),
          currentWeekStartAt,
          currentWeekPoints: currentGuildWeekPoints()
        }
      );
      return {
        ...history,
        ...(supplemented.status === "known_points_exceed_total"
          ? { forecastPoints: null, nextWeekForecastPoints: null, averageWeeklyChange: null, forecastSampleCount: 0 }
          : {}),
        supplemented
      };
    }

    function guildPointWeekLabel(weekStartAt) {
      try {
        const date = getMonthDayFormatter(ui().locale).format(new Date(weekStartAt));
        const ordinal = Math.floor((Number(weekStartAt) - guildTrialFirstStartAt) / (7 * 24 * 60 * 60 * 1000)) + 1;
        return Number.isSafeInteger(ordinal) && ordinal > 0
          ? t("guildPointWeekWithDate", { count: formatNumber(ordinal), date })
          : date;
      } catch (_) {
        return "-";
      }
    }

    function guildPointEta(plan, history) {
      const forecast = guildPointForecastBasis(history);
      if (forecast.hasConflict)
        return { status: "history_conflict", shortfall: null, weeks: null, weeklyForecast: null };
      return core.estimateGuildConstructionWeeks(
        plan.totalCost,
        plan.planning.basePoints,
        forecast.nextWeekForecastPoints,
        { currentWeekRemaining: forecast.currentWeekRemaining }
      );
    }

    function guildPointForecastBasis(historySummary) {
      if (historySummary && historySummary.forecastSource === "tracked") return historySummary;
      const history = historySummary || guildPointHistorySummary();
      const hasConflict = history.supplemented?.status === "known_points_exceed_total";
      const effectiveForecastPoints = hasConflict ? null : history.forecastPoints;
      const currentWeekPoints = currentGuildWeekPoints();
      const currentWeekTotal =
        currentWeekPoints > 0
          ? currentWeekPoints
          : Number.isSafeInteger(effectiveForecastPoints) && Number.isSafeInteger(currentWeekPoints)
            ? Math.max(effectiveForecastPoints, currentWeekPoints)
            : null;
      return {
        ...history,
        hasConflict,
        effectiveForecastPoints,
        currentWeekPoints,
        currentWeekTotal,
        currentWeekRemaining: hasConflict || currentWeekTotal === null ? null : currentWeekTotal - currentWeekPoints,
        nextWeekForecastPoints: hasConflict ? null : history.nextWeekForecastPoints,
        forecastSource: "tracked"
      };
    }

    function manualGuildPointWeekStarts() {
      const elapsedWeeks = Math.max(0, Math.floor((Date.now() - guildTrialFirstStartAt) / (7 * 24 * 60 * 60 * 1000)));
      return Array.from(
        { length: elapsedWeeks },
        (_, index) => guildTrialFirstStartAt + index * 7 * 24 * 60 * 60 * 1000
      ).reverse();
    }

    function renderCurrentGuildPointWeek(history) {
      const weekMs = 7 * 24 * 60 * 60 * 1000;
      const elapsedWeeks = Math.floor((Date.now() - guildTrialFirstStartAt) / weekMs);
      const fallbackWeekStartAt =
        Number.isSafeInteger(guildTrialFirstStartAt) && elapsedWeeks >= 0
          ? guildTrialFirstStartAt + elapsedWeeks * weekMs
          : null;
      const trackedWeekIndex = Number.isSafeInteger(state.guildWeekStartAt)
        ? Math.floor((state.guildWeekStartAt - guildTrialFirstStartAt) / weekMs)
        : null;
      const weekStartAt =
        Number.isSafeInteger(state.guildWeekStartAt) && state.guildWeekStartAt > 0 && trackedWeekIndex === elapsedWeeks
          ? state.guildWeekStartAt
          : fallbackWeekStartAt;
      if (!weekStartAt) return "";

      const currentWeekPoints = currentGuildWeekPoints();
      const total = guildPointForecastBasis(history).currentWeekTotal;
      const source =
        currentWeekPoints === null ? "currentUnavailable" : currentWeekPoints > 0 ? "current" : "currentEstimated";
      const points = total === null ? "-" : formatNumber(total);
      const week = guildPointWeekLabel(weekStartAt);
      return `<tr data-source="${source}" data-current-week="true" aria-label="${escapeHtml(t("currentGuildPointWeek"))}"><th scope="row"><time datetime="${new Date(weekStartAt).toISOString()}">${escapeHtml(week)}</time><small class="mwi-guild-point-current-label">${escapeHtml(t("currentGuildPointWeek"))}</small></th><td><strong class="mwi-guild-point-readonly" data-role="current-week-guild-points">${escapeHtml(points)}</strong></td><td><small>${escapeHtml(t(`guildPointSource${source[0].toUpperCase()}${source.slice(1)}`))}</small></td></tr>`;
    }

    function renderNextGuildPointWeek(history) {
      if (!(history.currentWeekPoints > 0) || history.currentWeekStartAt < guildTrialFirstStartAt) return "";
      const weekStartAt = history.currentWeekStartAt + 7 * 24 * 60 * 60 * 1000;
      const points = Number.isSafeInteger(history.nextWeekForecastPoints)
        ? formatNumber(history.nextWeekForecastPoints)
        : "-";
      return `<tr data-source="forecast" data-next-week="true"><th scope="row"><time datetime="${new Date(weekStartAt).toISOString()}">${escapeHtml(guildPointWeekLabel(weekStartAt))}</time></th><td><strong class="mwi-guild-point-readonly" data-role="next-week-guild-points">${escapeHtml(points)}</strong></td><td><small>${escapeHtml(t("guildPointSourceNextForecast"))}</small></td></tr>`;
    }

    function renderManualGuildPointHistory(history) {
      const recordsByWeek = new Map(history.weeks.map((record) => [record.weekStartAt, record]));
      const trackedByWeek = new Map(
        (state.guildPointHistory?.weeks || [])
          .filter((record) => record.source !== "estimated" && record.weekStartAt < history.currentWeekStartAt)
          .map((record) => [record.weekStartAt, record])
      );
      const manualByWeek = new Map(
        (state.guildPointHistory?.manualWeeks || []).map((record) => [record.weekStartAt, record])
      );
      const rows = manualGuildPointWeekStarts()
        .map((weekStartAt) => {
          const record = recordsByWeek.get(weekStartAt);
          const trackedRecord = trackedByWeek.get(weekStartAt);
          const manualRecord = manualByWeek.get(weekStartAt);
          const trackedEditEnabled =
            Boolean(trackedRecord) && constructionUi.trackedGuildPointEditWeekStarts.has(weekStartAt);
          const source =
            manualRecord && trackedRecord
              ? "manualOverride"
              : trackedEditEnabled
                ? "trackedEditing"
                : trackedRecord && trackedRecord.coverage !== "verified"
                  ? "partial"
                  : record
                    ? ["manual", "estimated"].includes(record.source)
                      ? record.source
                      : "tracked"
                    : "empty";
          const week = guildPointWeekLabel(weekStartAt);
          const value = manualRecord
            ? manualRecord.earnedPoints
            : trackedEditEnabled
              ? trackedRecord.earnedPoints
              : source === "manual"
                ? record.earnedPoints
                : "";
          const placeholder = source === "estimated" ? formatNumber(record.earnedPoints) : "";
          const input = `<input data-role="manual-guild-point-earned" data-week-start-at="${weekStartAt}"${trackedRecord ? ` data-tracked-original-points="${trackedRecord.earnedPoints}"` : ""} type="number" min="0" step="1" inputmode="numeric" aria-label="${escapeHtml(t("manualGuildPointEarnedForWeek", { week }))}" value="${value}"${placeholder ? ` placeholder="${escapeHtml(placeholder)}"` : ""}>`;
          const points = ["tracked", "partial"].includes(source)
            ? `<span class="mwi-guild-point-tracked-value"><strong class="mwi-guild-point-readonly">${formatNumber(trackedRecord.earnedPoints)}</strong><button data-role="edit-tracked-guild-point-week" data-week-start-at="${weekStartAt}" type="button" aria-label="${escapeHtml(t("editTrackedGuildPointWeek", { week }))}">${escapeHtml(t("editTrackedGuildPointWeekShort"))}</button></span>`
            : input;
          return `<tr data-source="${source}"><th scope="row"><time datetime="${new Date(weekStartAt).toISOString()}">${escapeHtml(week)}</time></th><td>${points}</td><td><small>${escapeHtml(t(`guildPointSource${source[0].toUpperCase()}${source.slice(1)}`))}</small></td></tr>`;
        })
        .join("");
      const currentWeekRow = renderCurrentGuildPointWeek(history);
      const nextWeekRow = renderNextGuildPointWeek(history);
      const body =
        rows || currentWeekRow
          ? `<div class="mwi-guild-point-table-scroll"><table><thead><tr><th scope="col">${escapeHtml(t("manualGuildPointWeek"))}</th><th scope="col">${escapeHtml(t("manualGuildPointEarned"))}</th><th scope="col">${escapeHtml(t("guildPointHistorySource"))}</th></tr></thead><tbody>${nextWeekRow}${currentWeekRow}${rows}</tbody></table></div>`
          : `<p class="mwi-guild-point-history-empty">${escapeHtml(t("manualGuildPointHistoryEmpty"))}</p>`;
      const warning = renderTrackedGuildPointEditWarning();
      return `<details class="mwi-guild-point-history"${constructionUi.guildPointHistoryOpen ? " open" : ""}><summary class="mwi-guild-point-history-toggle"><span>${escapeHtml(t("recentGuildPointHistory"))}</span>${constructionIcon("chevron")}</summary><form class="mwi-guild-point-manual-form" data-role="manual-guild-point-form">${body}<div class="mwi-guild-point-manual-footer"><button data-role="save-manual-guild-point-history" type="button"${rows ? "" : " disabled"}>${escapeHtml(t("saveManualGuildPointHistory"))}</button></div></form>${warning}</details>`;
    }

    function renderTrackedGuildPointEditWarning() {
      const warning = constructionUi.trackedGuildPointEditWarning;
      if (!warning) return "";
      const week = guildPointWeekLabel(warning.weekStartAt);
      return `<div class="mwi-guild-point-dialog-layer" data-role="tracked-guild-point-edit-dialog" role="alertdialog" aria-modal="true" aria-labelledby="mwi-tracked-edit-title" aria-describedby="mwi-tracked-edit-description"><section class="mwi-guild-point-dialog"><svg class="mwi-guild-point-dialog-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 21 20H3L12 3.5Z"></path><path d="M12 9v5"></path><circle cx="12" cy="17" r=".7"></circle></svg><div class="mwi-guild-point-dialog-copy"><h4 id="mwi-tracked-edit-title">${escapeHtml(t("trackedGuildPointEditWarningTitle"))}</h4><p id="mwi-tracked-edit-description">${escapeHtml(t("trackedGuildPointEditWarningBody", { week, points: formatNumber(warning.earnedPoints) }))}</p><small>${escapeHtml(t("trackedGuildPointEditWarningHint"))}</small></div><div class="mwi-guild-point-dialog-actions"><button data-role="cancel-tracked-guild-point-edit" type="button">${escapeHtml(t("cancelTrackedGuildPointEdit"))}</button><button class="mwi-guild-point-dialog-confirm" data-role="confirm-tracked-guild-point-edit" data-week-start-at="${warning.weekStartAt}" type="button">${escapeHtml(t("confirmTrackedGuildPointEdit"))}</button></div></section></div>`;
    }

    function setGuildPointHistoryOpen(open) {
      constructionUi.guildPointHistoryOpen = Boolean(open);
      persistGuildBuildingPlannerState();
    }

    function openTrackedGuildPointEditWarning(weekStartAt) {
      const normalizedWeekStartAt = Number(weekStartAt);
      const record = (state.guildPointHistory?.weeks || []).find(
        (candidate) =>
          candidate.weekStartAt < Date.now() - 7 * 24 * 60 * 60 * 1000 &&
          candidate.weekStartAt === normalizedWeekStartAt
      );
      if (!record) return false;
      constructionUi.trackedGuildPointEditWarning = {
        weekStartAt: normalizedWeekStartAt,
        earnedPoints: record.earnedPoints
      };
      constructionUi.guildPointHistoryOpen = true;
      return true;
    }

    function cancelTrackedGuildPointEditWarning() {
      const warning = constructionUi.trackedGuildPointEditWarning;
      constructionUi.trackedGuildPointEditWarning = null;
      return warning ? warning.weekStartAt : null;
    }

    function confirmTrackedGuildPointEditWarning() {
      const warning = constructionUi.trackedGuildPointEditWarning;
      if (!warning) return null;
      constructionUi.trackedGuildPointEditWeekStarts.add(warning.weekStartAt);
      constructionUi.trackedGuildPointEditWarning = null;
      return warning.weekStartAt;
    }

    function constructionIcon(name) {
      const paths = {
        up: '<path d="M8 13V3m-4 4 4-4 4 4"/>',
        down: '<path d="M8 3v10m-4-4 4 4 4-4"/>',
        add: '<path d="M8 3v10M3 8h10"/>',
        chevron: '<path d="m4 6 4 4 4-4"/>',
        close: '<path d="m4 4 8 8M12 4l-8 8"/>',
        more: '<circle cx="3" cy="8" r="1"/><circle cx="8" cy="8" r="1"/><circle cx="13" cy="8" r="1"/>'
      };
      return `<svg class="mwi-construction-icon" viewBox="0 0 16 16" aria-hidden="true">${paths[name]}</svg>`;
    }

    function renderGuildPointWeekStepper(
      role,
      value,
      minimum,
      maximum,
      labelKey,
      increaseKey,
      decreaseKey,
      describedBy = ""
    ) {
      const label = escapeHtml(t(labelKey));
      const increase = escapeHtml(t(increaseKey));
      const decrease = escapeHtml(t(decreaseKey));
      return `<span class="mwi-number-stepper mwi-guild-point-week-stepper"><input data-role="${role}" type="number" min="${minimum}" max="${maximum}" step="1" inputmode="numeric" value="${value}"${describedBy ? ` aria-describedby="${escapeHtml(describedBy)}"` : ""} aria-label="${label}"><span class="mwi-stepper-buttons"><button class="mwi-stepper-button mwi-stepper-up" data-role="number-step" data-input-role="${role}" data-direction="1" type="button" aria-label="${increase}" title="${increase}"><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M2 8 8 2l6 6"></path></svg></button><button class="mwi-stepper-button mwi-stepper-down" data-role="number-step" data-input-role="${role}" data-direction="-1" type="button" aria-label="${decrease}" title="${decrease}"><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M2 2l6 6 6-6"></path></svg></button></span></span>`;
    }

    function guildPointPlanningSummary(planning) {
      return planning.basePoints === null
        ? t("guildPointPlanningNeedsBalance")
        : planning.weeks > 0 && !planning.canProject
          ? t("guildPointPlanningNeedsForecast")
          : planning.weeks > 0
            ? t("guildPointPlanningBudgetProjected", {
                current: formatNumber(planning.basePoints),
                weeks: formatNumber(planning.futureWeeks),
                remaining: formatNumber(planning.currentWeekRemaining),
                weekly: formatNumber(planning.forecastPoints),
                total: formatNumber(planning.budget)
              })
            : t("guildPointPlanningBudgetCurrent", { total: formatNumber(planning.budget) });
    }

    function renderGuildPointForecastSettings() {
      const startAt = guildPointForecastStartAt();
      const startWeek = (startAt - guildTrialFirstStartAt) / guildPointWeekMs + 1;
      const maximum = currentGuildPointWeekNumber();
      const forecastStepper = renderGuildPointWeekStepper(
        "guild-point-forecast-start-week",
        startWeek,
        1,
        maximum,
        "guildPointForecastStartWeek",
        "increaseGuildPointForecastStartWeek",
        "decreaseGuildPointForecastStartWeek",
        "mwi-guild-point-start-save-error mwi-guild-point-start-error"
      );
      const [weekPrefix, weekSuffix = ""] = t("guildPointForecastWeekInput").split("{week}");
      const saveError = state.guildPointForecastSaveFailed ? t("guildPointForecastSaveFailed") : "";
      return `<section class="mwi-guild-point-planning-options mwi-guild-point-start-options" aria-label="${escapeHtml(t("guildPointPlanningOptions"))}"><label><span>${escapeHtml(t("guildPointForecastStartWeek"))}</span><span class="mwi-guild-point-start-input"><span>${escapeHtml(weekPrefix)}</span>${forecastStepper}<span>${escapeHtml(weekSuffix)}</span></span></label><p id="mwi-guild-point-start-save-error" class="mwi-guild-point-start-error" role="status"${saveError ? "" : " hidden"}>${escapeHtml(saveError)}</p><p id="mwi-guild-point-start-error" class="mwi-guild-point-start-error" role="alert" hidden>${escapeHtml(t("guildPointForecastStartInvalid", { max: formatNumber(maximum) }))}</p></section>`;
    }

    function renderGuildPointForecastControls(plan) {
      const planningWeeks = guildPointPlanningWeekCount();
      const planning = plan.planning;
      const planningStepper = renderGuildPointWeekStepper(
        "guild-point-planning-weeks",
        planningWeeks,
        0,
        12,
        "guildPointPlanningWeeks",
        "increaseGuildPointPlanningWeeks",
        "decreaseGuildPointPlanningWeeks"
      );
      return `<div class="mwi-guild-point-controls"><div class="mwi-construction-budget-input"><label><span>${escapeHtml(t("guildPointStartingBalance"))}</span><input data-role="guild-point-budget" type="number" min="0" step="1" aria-describedby="mwi-guild-point-budget-error" placeholder="${escapeHtml(t("guildPointFollowBalance"))}" value="${state.manualGuildPoints === null ? "" : state.manualGuildPoints}"></label><small id="mwi-guild-point-budget-error" class="mwi-field-error" hidden>${escapeHtml(t("invalidGuildPointBudget"))}</small></div><label><span>${escapeHtml(t("guildPointPlanningWeeks"))}</span>${planningStepper}</label><output data-role="guild-point-planning-summary" data-state="${planning.basePoints === null || (planning.weeks > 0 && !planning.canProject) ? "warning" : "ready"}">${escapeHtml(guildPointPlanningSummary(planning))}</output></div>`;
    }

    function renderGuildPointEta(plan, history) {
      const forecast = guildPointForecastBasis(history);
      const eta = guildPointEta(plan, forecast);
      const copy = {
        no_plan: [t("constructionEtaNoPlan"), ""],
        missing_balance: ["-", t("constructionEtaNeedsBalance")],
        missing_forecast: ["-", t("constructionEtaNeedsForecast")],
        history_conflict: ["-", t("constructionEtaHistoryConflict")],
        no_growth: ["-", t("constructionEtaNoGrowth")],
        covered: [t("constructionEtaCovered"), ""],
        ok: [t("constructionEtaWeeks", { count: formatNumber(eta.weeks) }), ""]
      }[eta.status];
      return `<div class="mwi-guild-point-eta" data-status="${eta.status}"><small>${escapeHtml(t("constructionEta"))}</small><strong data-role="construction-eta">${escapeHtml(copy[0])}</strong>${copy[1] ? `<span data-role="construction-eta-detail">${escapeHtml(copy[1])}</span>` : ""}</div>`;
    }

    function renderGuildPointForecast(historySummary) {
      const history = guildPointForecastBasis(historySummary);
      const show = (value) => (Number.isSafeInteger(value) ? formatNumber(value) : "-");
      const availablePoints = state.guildPointSummary?.availablePoints;
      const projectedAvailable =
        Number.isSafeInteger(availablePoints) &&
        availablePoints >= 0 &&
        Number.isSafeInteger(history.currentWeekRemaining) &&
        Number.isSafeInteger(availablePoints + history.currentWeekRemaining)
          ? availablePoints + history.currentWeekRemaining
          : null;
      const trialEstimate = getTrialPointEstimate();
      const trialEstimateMarkup = `<div class="mwi-guild-point-metric"><small>${escapeHtml(t("trialHistoryPointEstimate"))}</small><strong data-role="trial-history-point-estimate">${trialEstimate?.total == null ? "-" : escapeHtml(formatNumber(trialEstimate.total, 2))}</strong><small>${escapeHtml(trialEstimate?.total == null ? t("trialHistoryPointEstimateUnavailable") : t("trialHistoryPointEstimateCoverage", { matched: trialEstimate.matched, missing: trialEstimate.missing }))}</small></div>`;
      const renderMetric = (label, role, value, hint = "") =>
        `<div class="mwi-guild-point-metric" data-role="${role}-metric"><small>${escapeHtml(t(label))}</small><strong data-role="${role}">${escapeHtml(show(value))}</strong>${hint ? `<small class="mwi-guild-point-metric-hint">${escapeHtml(t(hint))}</small>` : ""}</div>`;
      const balanceMarkup = [
        renderMetric("currentAvailableGuildPoints", "forecast-current-available", availablePoints),
        renderMetric(
          "remainingCurrentWeekGuildPoints",
          "current-week-remaining-forecast",
          history.currentWeekRemaining
        ),
        renderMetric(
          "projectedAvailableGuildPoints",
          "current-week-projected-available",
          projectedAvailable,
          "projectedAvailableGuildPointsHint"
        )
      ].join("");
      const weeklyMarkup = [
        renderMetric("currentWeekGuildPoints", "latest-weekly-guild-points", history.currentWeekPoints),
        renderMetric("predictedCurrentWeekGuildPoints", "current-week-total-forecast", history.currentWeekTotal)
      ].join("");
      const nextWeekMarkup = renderMetric(
        "nextWeekGuildPointForecast",
        "next-week-guild-point-forecast",
        history.nextWeekForecastPoints
      );
      const status = !state.guildPointSummary
        ? t("guildPointHistoryUnavailable")
        : history.hasConflict
          ? t("guildPointHistoryConflict")
          : history.forecastPoints === null
            ? t("guildPointForecastNeedsHistory")
            : "";
      const growth = history.growthRate;
      const growthText = Number.isFinite(growth) ? `${growth > 0 ? "+" : ""}${formatNumber(growth * 100, 1)}%` : "-";
      const growthTrend = Number.isFinite(growth) ? (growth > 0 ? "up" : growth < 0 ? "down" : "flat") : "unknown";
      const growthMarkup = `<p class="mwi-guild-point-growth">${escapeHtml(t("weeklyGuildPointGrowth"))}：<span data-role="weekly-guild-point-growth" data-trend="${growthTrend}">${escapeHtml(growthText)}</span></p>`;
      const canExport = history.trackedWeeks.length > 0;
      return `<section class="mwi-guild-point-forecast" aria-label="${escapeHtml(t("guildPointStatisticsHeading"))}"><div class="mwi-guild-point-forecast-heading"><span><h4>${escapeHtml(t("guildPointStatisticsHeading"))}</h4></span><span class="mwi-guild-point-autosaved" data-source="${state.guildPointSummaryCached ? "cache" : "live"}">${escapeHtml(t(state.guildPointSummaryCached ? "guildPointSavedSnapshot" : "guildPointAutoSaved"))}</span></div><div class="mwi-guild-point-forecast-grid" data-source="${history.forecastSource}"><div class="mwi-guild-point-balance">${balanceMarkup}</div><div class="mwi-guild-point-weekly">${weeklyMarkup}${growthMarkup}</div><div class="mwi-guild-point-outlook">${nextWeekMarkup}${trialEstimateMarkup}</div></div><div class="mwi-guild-point-forecast-footer"><p class="mwi-guild-point-forecast-status">${escapeHtml(status)}</p><span class="mwi-guild-point-history-actions"><button data-role="export-guild-point-history" type="button"${canExport ? "" : " disabled"}>${escapeHtml(t("exportGuildPointHistory"))}</button></span></div>${renderGuildPointForecastSettings()}${renderManualGuildPointHistory(history)}</section>`;
    }

    function discardGuildBuildingClearUndo() {
      if (constructionUi.clearUndoTimer !== null) pageWindow.clearTimeout(constructionUi.clearUndoTimer);
      constructionUi.clearUndoTimer = null;
      constructionUi.clearUndoPlans = null;
    }

    function setGuildBuildingPickerOpen(open) {
      constructionUi.pickerOpen = Boolean(open);
      persistGuildBuildingPlannerState();
      return constructionUi.pickerOpen;
    }

    function addGuildBuildingPlan(definitions, buildingHrid) {
      const definition = definitions.find((entry) => entry.hrid === buildingHrid);
      if (!definition) return { status: "not_found", buildingHrid };
      const existing = state.buildingPlans.find((plan) => plan.buildingHrid === buildingHrid);
      if (existing) return { status: "already_planned", buildingHrid, plan: existing };
      const startLevel = currentGuildBuildingLevel(definition);
      if (startLevel >= definition.maxLevel) {
        return { status: "at_max_level", buildingHrid };
      }
      discardGuildBuildingClearUndo();
      const plan = {
        id: `building-plan-${state.nextBuildingPlanId++}`,
        buildingHrid,
        startLevel,
        targetLevel: startLevel + 1
      };
      state.buildingPlans.push(plan);
      state.buildingPlanNotice = "";
      persistGuildBuildingPlannerState();
      return { status: "added", buildingHrid, plan };
    }

    function setGuildBuildingTarget(definitions, buildingHrid, targetLevel) {
      const definition = definitions.find((entry) => entry.hrid === buildingHrid);
      const planIndex = state.buildingPlans.findIndex((entry) => entry.buildingHrid === buildingHrid);
      if (!definition || planIndex < 0) return false;
      const plan = state.buildingPlans[planIndex];
      const target = Number(targetLevel);
      if (!Number.isSafeInteger(target) || target <= plan.startLevel || target > definition.maxLevel) return false;
      if (target === plan.targetLevel) return false;
      discardGuildBuildingClearUndo();
      state.buildingPlans[planIndex] = { ...plan, targetLevel: target };
      state.buildingPlanNotice = t("buildingTargetUpdated", {
        building: guildBuildingLabel(definition),
        target: formatNumber(target)
      });
      persistGuildBuildingPlannerState();
      return true;
    }

    function removeGuildBuildingPlan(definitions, buildingHrid) {
      const index = state.buildingPlans.findIndex((plan) => plan.buildingHrid === buildingHrid);
      if (index < 0) return { status: "not_found", removedIndex: -1 };
      const definition = definitions.find((entry) => entry.hrid === buildingHrid);
      discardGuildBuildingClearUndo();
      const [removed] = state.buildingPlans.splice(index, 1);
      constructionUi.expandedBuildingHrids.delete(buildingHrid);
      state.buildingPlanNotice = t("buildingRemovedFromPlan", { building: guildBuildingLabel(definition) });
      persistGuildBuildingPlannerState();
      return { status: "removed", removedIndex: index, plan: removed };
    }

    function moveGuildBuildingPlan(buildingHrid, direction) {
      const index = state.buildingPlans.findIndex((plan) => plan.buildingHrid === buildingHrid);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= state.buildingPlans.length) return false;
      discardGuildBuildingClearUndo();
      const [plan] = state.buildingPlans.splice(index, 1);
      state.buildingPlans.splice(nextIndex, 0, plan);
      const definition = guildBuildingDefinitions().find((entry) => entry.hrid === buildingHrid);
      state.buildingPlanNotice = t("buildingPlanMovedToPosition", {
        building: guildBuildingLabel(definition),
        position: formatNumber(nextIndex + 1),
        total: formatNumber(state.buildingPlans.length)
      });
      persistGuildBuildingPlannerState();
      return true;
    }

    function reorderGuildBuildingPlan(buildingHrid, targetIndex) {
      const index = state.buildingPlans.findIndex((plan) => plan.buildingHrid === buildingHrid);
      const nextIndex = Math.max(0, Math.min(state.buildingPlans.length - 1, Number(targetIndex)));
      if (index < 0 || !Number.isInteger(nextIndex) || index === nextIndex) return false;
      discardGuildBuildingClearUndo();
      const [plan] = state.buildingPlans.splice(index, 1);
      state.buildingPlans.splice(nextIndex, 0, plan);
      const definition = guildBuildingDefinitions().find((entry) => entry.hrid === buildingHrid);
      state.buildingPlanNotice = t("buildingPlanMovedToPosition", {
        building: guildBuildingLabel(definition),
        position: formatNumber(nextIndex + 1),
        total: formatNumber(state.buildingPlans.length)
      });
      persistGuildBuildingPlannerState();
      return true;
    }

    function toggleGuildBuildingSteps(buildingHrid) {
      if (constructionUi.expandedBuildingHrids.has(buildingHrid)) {
        constructionUi.expandedBuildingHrids.delete(buildingHrid);
        persistGuildBuildingPlannerState();
        return false;
      }
      constructionUi.expandedBuildingHrids.add(buildingHrid);
      persistGuildBuildingPlannerState();
      return true;
    }

    function clearGuildBuildingPlans(onUndoExpired) {
      if (!state.buildingPlans.length) return false;
      discardGuildBuildingClearUndo();
      const plans = state.buildingPlans.map((plan) => ({ ...plan }));
      constructionUi.clearUndoPlans = plans;
      constructionUi.expandedBuildingHrids.clear();
      state.buildingPlans = [];
      constructionUi.pickerOpen = true;
      state.buildingPlanNotice = t("buildingPlanCleared", { count: formatNumber(plans.length) });
      persistGuildBuildingPlannerState();
      constructionUi.clearUndoTimer = pageWindow.setTimeout(() => {
        constructionUi.clearUndoPlans = null;
        constructionUi.clearUndoTimer = null;
        if (typeof onUndoExpired === "function") onUndoExpired();
      }, 8000);
      return true;
    }

    function undoClearGuildBuildingPlans() {
      if (!constructionUi.clearUndoPlans) return false;
      const plans = constructionUi.clearUndoPlans.map((plan) => ({ ...plan }));
      discardGuildBuildingClearUndo();
      state.buildingPlans = plans;
      constructionUi.pickerOpen = false;
      state.buildingPlanNotice = "";
      reconcileGuildBuildingPlans(guildBuildingDefinitions());
      state.buildingPlanNotice = t("buildingPlanRestored", { count: formatNumber(state.buildingPlans.length) });
      persistGuildBuildingPlannerState();
      return true;
    }

    function hasGuildBuildingClearUndo() {
      return Boolean(constructionUi.clearUndoPlans);
    }

    function constructionCategoryLabel(category) {
      return t(
        {
          all: "buildingCategoryAll",
          core: "buildingCategoryCore",
          life: "buildingCategoryLife",
          combat: "buildingCategoryCombat",
          shrine: "buildingCategoryShrine"
        }[category] || "buildingCategoryAll"
      );
    }

    function guildConstructionBudgetSummary(plan, definitions) {
      if (!plan.steps.length) return "";
      if (plan.availableGuildPoints === null)
        return t("constructionNoBudgetSummary", { total: formatNumber(plan.steps.length) });
      if (!plan.overBudget) return t("constructionBudgetAllFit", { total: formatNumber(plan.steps.length) });
      const cutoff = plan.steps[plan.firstOverBudgetIndex];
      const definition = definitions.find((entry) => entry.hrid === cutoff.buildingHrid);
      return t("constructionBudgetStopsBefore", {
        affordable: formatNumber(plan.affordableStepCount),
        total: formatNumber(plan.steps.length),
        building: guildBuildingLabel(definition),
        from: formatNumber(cutoff.fromLevel),
        to: formatNumber(cutoff.toLevel),
        count: formatNumber(Math.max(0, -cutoff.remainingGuildPoints))
      });
    }

    function renderGuildBuildingBudget(plan, definitions) {
      const hasBudget = plan.availableGuildPoints !== null;
      const remaining = plan.remainingGuildPoints;
      const remainingLabel = !hasBudget ? "-" : formatNumber(Math.abs(remaining));
      const remainingTitle = hasBudget && remaining < 0 ? t("overBudgetBy") : t("remainingPoints");
      const coverageLabel = hasBudget ? t("affordableUpgrades") : t("plannedUpgrades");
      const coverageValue = hasBudget
        ? `${formatNumber(plan.affordableStepCount)} / ${formatNumber(plan.steps.length)}`
        : formatNumber(plan.steps.length);
      return `<section class="mwi-construction-budget" data-over-budget="${String(Boolean(plan.overBudget))}">
        <div class="mwi-construction-metric"><small>${escapeHtml(t("plannedSpend"))}</small><strong data-role="construction-planned-spend">${formatNumber(plan.totalCost)}</strong></div>
        <div class="mwi-construction-metric"><small data-role="construction-affordable-label">${escapeHtml(coverageLabel)}</small><strong data-role="construction-affordable">${coverageValue}</strong></div>
        <div class="mwi-construction-metric" data-role="construction-balance-metric" data-state="${hasBudget && remaining < 0 ? "danger" : "safe"}"><small data-role="construction-balance-label">${escapeHtml(remainingTitle)}</small><strong data-role="construction-balance">${remainingLabel}</strong></div>
        <output class="mwi-construction-budget-summary" data-role="construction-budget-summary">${escapeHtml(guildConstructionBudgetSummary(plan, definitions))}</output>
      </section>`;
    }

    function renderGuildBuildingTile(definition, plan, liveLevel, levelKnown, spriteBaseHref, currentTrial) {
      const trialLabel = currentTrial ? t("buildingCurrentTrial") : "";
      const currentLabel = formatNumber(liveLevel);
      const label = guildBuildingLabel(definition);
      const searchText =
        `${label} ${constructionCategoryLabel(definition.category)} ${definition.hrid}`.toLocaleLowerCase(ui().locale);
      const accessibleLabel = plan
        ? t("buildingTilePlannedLabel", { building: label, target: formatNumber(plan.targetLevel) })
        : !levelKnown
          ? t("buildingTileDefaultZeroLabel", { building: label })
          : t("buildingTileAddLabel", { building: label, current: formatNumber(liveLevel) });
      const atMaxLevel = !plan && liveLevel >= definition.maxLevel;
      const nextLevelCost = core.aggregateGuildBuildingLevelCosts(definition.levelCosts, liveLevel, liveLevel + 1);
      const costLabel =
        liveLevel >= definition.maxLevel
          ? t("buildingMaxLevel")
          : nextLevelCost.status === "ok"
            ? t("buildingCatalogNextLevelCost", {
                level: formatNumber(liveLevel + 1),
                points: formatNumber(nextLevelCost.totalCost)
              })
            : t("buildingCatalogNextLevelCostUnavailable");
      const numericCost = liveLevel < definition.maxLevel && nextLevelCost.status === "ok";
      const visibleCostLabel = numericCost
        ? t("buildingCatalogNextLevelCostCompact", {
            level: formatNumber(liveLevel + 1),
            points: formatNumber(nextLevelCost.totalCost)
          })
        : costLabel;
      const costId = `mwi-building-next-cost-${definition.iconSymbolId}`;
      const actionLabel = atMaxLevel ? t("buildingTileMaxLabel", { building: label }) : accessibleLabel;
      const tileLabel = currentTrial ? `${actionLabel} · ${trialLabel}` : actionLabel;
      return `<button class="mwi-building-tile" data-role="building-tile" data-building-hrid="${escapeHtml(definition.hrid)}" data-category="${definition.category}" data-planned="${String(Boolean(plan))}" data-current-trial="${String(Boolean(currentTrial))}" data-level-known="${String(levelKnown)}" data-current-level="${liveLevel}" data-building-search="${escapeHtml(searchText)}" aria-label="${escapeHtml(tileLabel)}" aria-describedby="${escapeHtml(costId)}" title="${escapeHtml(tileLabel)}" type="button"${atMaxLevel ? " disabled" : ""}>${guildBuildingIconMarkup(definition, spriteBaseHref)}<span class="mwi-building-tile-copy"><span class="mwi-building-tile-name">${escapeHtml(label)}</span><span class="mwi-building-tile-level">${escapeHtml(t(plan ? (levelKnown ? "buildingCatalogPlannedLevel" : "buildingCatalogUnknownPlannedLevel") : levelKnown ? "buildingCatalogCurrentLevel" : "buildingCatalogUnknownLevel", { current: currentLabel, target: plan ? formatNumber(plan.targetLevel) : "" }))}</span><span class="mwi-building-tile-cost" data-numeric-cost="${String(numericCost)}" title="${escapeHtml(costLabel)}" id="${escapeHtml(costId)}">${escapeHtml(visibleCostLabel)}</span></span></button>`;
    }

    function renderGuildBuildingPicker(definitions, levels, plansByHrid, spriteBaseHref) {
      const weeklyBuildings = currentTrialBuildings();
      const categories = ["all", "core", "life", "combat", "shrine"]
        .map(
          (category) =>
            `<button data-role="building-category" data-category="${category}" data-active="${String(category === state.buildingCategory)}" aria-pressed="${String(category === state.buildingCategory)}" type="button">${escapeHtml(constructionCategoryLabel(category))}</button>`
        )
        .join("");
      const tiles = buildingDataApi
        .sortCatalogDefinitions(definitions, state.guildBuildingDetails, state.guildShrineDetails)
        .map((definition) =>
          renderGuildBuildingTile(
            definition,
            plansByHrid.get(definition.hrid),
            levels.levels.get(definition.hrid),
            levels.knownHrids.has(definition.hrid),
            spriteBaseHref,
            definition.category === "life" && weeklyBuildings.has(definition.hrid)
          )
        )
        .join("");
      const status = t("buildingLevelsCoverage", {
        known: formatNumber(levels.knownCount),
        total: formatNumber(levels.totalCount)
      });
      return `<section class="mwi-building-picker" data-open="${String(constructionUi.pickerOpen)}"><button class="mwi-building-picker-toggle" data-role="toggle-building-picker" type="button" aria-expanded="${String(constructionUi.pickerOpen)}" aria-controls="mwi-building-picker-body"><span class="mwi-building-picker-plus" aria-hidden="true">${constructionIcon("add")}</span><span><strong>${escapeHtml(constructionUi.pickerOpen ? t("closeBuildingPicker") : t("addBuilding"))}</strong><small class="mwi-building-level-status" data-known-count="${levels.knownCount}" data-total-count="${levels.totalCount}" data-complete="${String(levels.knownCount === levels.totalCount)}">${escapeHtml(status)}</small></span><span class="mwi-building-picker-chevron" aria-hidden="true">${constructionIcon("chevron")}</span></button><div id="mwi-building-picker-body" class="mwi-building-picker-body"${constructionUi.pickerOpen ? "" : " hidden"}><div class="mwi-building-pane-heading"><span><h4>${escapeHtml(t("buildingCatalog"))}</h4></span><input data-role="building-search" type="search" placeholder="${escapeHtml(t("searchBuildings"))}" aria-label="${escapeHtml(t("searchBuildings"))}" value="${escapeHtml(state.buildingSearch)}"></div><div class="mwi-building-categories" role="group" aria-label="${escapeHtml(t("buildingCategoryFilter"))}">${categories}</div><div class="mwi-building-grid">${tiles}</div><div class="mwi-empty" data-role="building-filter-empty" role="status" aria-live="polite" aria-atomic="true" hidden></div></div></section>`;
    }

    function renderGuildConstructionActions(plan) {
      const disabled = plan.steps.length ? "" : " disabled";
      return `<div class="mwi-construction-actions"><button data-role="copy-building-plan" type="button"${disabled}>${escapeHtml(t("copyBuildingPlan"))}</button><button data-role="export-building-plan" type="button"${disabled}>${escapeHtml(t("exportBuildingCsv"))}</button><details class="mwi-construction-more"${plan.steps.length ? "" : " hidden"}><summary aria-label="${escapeHtml(t("moreConstructionActions"))}" title="${escapeHtml(t("moreConstructionActions"))}">${constructionIcon("more")}</summary><div><button class="mwi-clear-building-plans" data-role="clear-building-plans" type="button">${escapeHtml(t("clearBuildingPlans"))}</button></div></details></div>`;
    }

    function renderGuildConstructionQueue(plan, definitions, spriteBaseHref) {
      const byHrid = definitionsByHrid(definitions);
      const groups = plan.plans.map((buildingPlan, planIndex) => {
        const definition = byHrid.get(buildingPlan.buildingHrid);
        const label = guildBuildingLabel(definition);
        const expanded = constructionUi.expandedBuildingHrids.has(buildingPlan.buildingHrid);
        const stepsId = `mwi-building-steps-${String(buildingPlan.buildingHrid)
          .split("/")
          .pop()
          .replace(/[^a-z0-9_-]/gi, "-")}`;
        const options = Array.from(
          { length: definition.maxLevel - buildingPlan.startLevel },
          (_, index) => buildingPlan.startLevel + index + 1
        )
          .map(
            (level) =>
              `<option value="${level}"${level === buildingPlan.targetLevel ? " selected" : ""}>${escapeHtml(t("level", { level: formatNumber(level) }))}</option>`
          )
          .join("");
        const cutoffInGroup = buildingPlan.steps.some((step) => step.globalIndex === plan.firstOverBudgetIndex);
        const cutoff = cutoffInGroup
          ? `<div class="mwi-budget-cutoff"><span>${escapeHtml(
              t("constructionGroupBudgetCutoff", {
                level: formatNumber(buildingPlan.affordableTargetLevel),
                count: formatNumber(buildingPlan.nextStepShortfall || 0)
              })
            )}</span></div>`
          : "";
        const budgetStateKey =
          {
            unbudgeted: "constructionBudgetUnbudgeted",
            within: "constructionWithinBudget",
            partial: "constructionPartiallyWithinBudget",
            outside: "constructionOverBudget"
          }[buildingPlan.budgetState] || "constructionBudgetUnbudgeted";
        const steps = buildingPlan.steps
          .map(
            (step) =>
              `<div class="mwi-construction-step" data-over-budget="${String(step.fitsBudget === false)}"><span class="mwi-construction-step-index">${formatNumber(step.globalIndex + 1)}</span><span class="mwi-construction-step-copy"><small>${formatNumber(step.fromLevel)} → ${formatNumber(step.toLevel)} · ${escapeHtml(step.fitsBudget === false ? t("constructionOverBudget") : t("constructionWithinBudget"))}</small></span><span class="mwi-construction-step-cost">${formatNumber(step.cost)}</span></div>`
          )
          .join("");
        return `<li class="mwi-construction-group" data-sort-key="${escapeHtml(buildingPlan.buildingHrid)}" data-building-hrid="${escapeHtml(buildingPlan.buildingHrid)}" data-budget-state="${buildingPlan.budgetState}" data-expanded="${String(expanded)}" aria-posinset="${planIndex + 1}" aria-setsize="${plan.plans.length}"><div class="mwi-construction-row"><button class="mwi-construction-drag-handle" data-role="construction-drag-handle" data-building-hrid="${escapeHtml(buildingPlan.buildingHrid)}" type="button" aria-label="${escapeHtml(t("dragConstructionPlan", { building: label }))}" title="${escapeHtml(t("dragConstructionPlan", { building: label }))}"><span aria-hidden="true"></span></button><span class="mwi-construction-building-icon">${guildBuildingIconMarkup(definition, spriteBaseHref)}</span><span class="mwi-construction-identity"><strong title="${escapeHtml(label)}">${escapeHtml(label)}</strong><small>${escapeHtml(t("constructionPlanRowMeta", { position: formatNumber(planIndex + 1), start: formatNumber(buildingPlan.startLevel), target: formatNumber(buildingPlan.targetLevel), count: formatNumber(buildingPlan.steps.length) }))}</small></span><span class="mwi-construction-cost"><small>${escapeHtml(t("buildingPlanCost"))}</small><strong>${formatNumber(buildingPlan.totalCost)}</strong><em>${escapeHtml(t(budgetStateKey))}</em></span><div class="mwi-construction-row-actions"><label class="mwi-construction-target"><span>${escapeHtml(t("targetLevel"))}</span><select data-role="building-target" data-building-hrid="${escapeHtml(buildingPlan.buildingHrid)}" aria-label="${escapeHtml(t("buildingTargetLabel", { building: label }))}">${options}</select></label><button class="mwi-construction-level-button" data-role="adjust-building-target" data-building-hrid="${escapeHtml(buildingPlan.buildingHrid)}" data-delta="1" type="button" aria-label="${escapeHtml(t("increaseBuildingTarget", { building: label, count: formatNumber(1) }))}" title="${escapeHtml(t("increaseBuildingTarget", { building: label, count: formatNumber(1) }))}"${buildingPlan.targetLevel >= definition.maxLevel ? " disabled" : ""}>+1</button><button class="mwi-construction-level-button" data-role="adjust-building-target" data-building-hrid="${escapeHtml(buildingPlan.buildingHrid)}" data-delta="5" type="button" aria-label="${escapeHtml(t("increaseBuildingTarget", { building: label, count: formatNumber(5) }))}" title="${escapeHtml(t("increaseBuildingTarget", { building: label, count: formatNumber(5) }))}"${buildingPlan.targetLevel >= definition.maxLevel ? " disabled" : ""}>+5</button><span class="mwi-construction-order-actions"><button class="mwi-icon-button mwi-icon-up" data-role="move-building-plan" data-building-hrid="${escapeHtml(buildingPlan.buildingHrid)}" data-direction="-1" type="button" aria-label="${escapeHtml(t("movePlanUp", { building: label }))}" title="${escapeHtml(t("movePlanUp", { building: label }))}"${planIndex <= 0 ? " disabled" : ""}>${constructionIcon("up")}</button><button class="mwi-icon-button mwi-icon-down" data-role="move-building-plan" data-building-hrid="${escapeHtml(buildingPlan.buildingHrid)}" data-direction="1" type="button" aria-label="${escapeHtml(t("movePlanDown", { building: label }))}" title="${escapeHtml(t("movePlanDown", { building: label }))}"${planIndex >= plan.plans.length - 1 ? " disabled" : ""}>${constructionIcon("down")}</button></span><button class="mwi-construction-expand" data-role="toggle-building-steps" data-building-hrid="${escapeHtml(buildingPlan.buildingHrid)}" type="button" aria-expanded="${String(expanded)}" aria-controls="${stepsId}" aria-label="${escapeHtml(t(expanded ? "collapseBuildingSteps" : "expandBuildingSteps", { building: label }))}" title="${escapeHtml(t(expanded ? "collapseBuildingSteps" : "expandBuildingSteps", { building: label }))}">${constructionIcon("chevron")}</button><button class="mwi-construction-remove" data-role="remove-building-plan" data-building-hrid="${escapeHtml(buildingPlan.buildingHrid)}" type="button" aria-label="${escapeHtml(t("removeBuildingFromPlan", { building: label }))}" title="${escapeHtml(t("removeBuildingFromPlan", { building: label }))}">${constructionIcon("close")}</button></div></div>${cutoff}<div id="${stepsId}" class="mwi-construction-group-steps"${expanded ? "" : " hidden"}>${steps}</div></li>`;
      });
      return `<section class="mwi-construction-queue" aria-label="${escapeHtml(t("constructionQueue"))}"><div class="mwi-construction-queue-heading"><span><h4>${escapeHtml(t("constructionQueue"))}</h4></span><span class="mwi-construction-queue-meta"><small>${escapeHtml(t("constructionSummary", { buildings: formatNumber(plan.plans.length), steps: formatNumber(plan.steps.length) }))}</small>${renderGuildConstructionActions(plan)}</span></div>${groups.length ? `<ol class="mwi-construction-rail" data-role="construction-sort-list">${groups.join("")}</ol>` : `<div class="mwi-construction-empty"><strong>${escapeHtml(t("constructionQueueEmptyTitle"))}</strong></div>`}</section>`;
    }

    function renderGuildPointPlanning(plan, definitions, historySummary) {
      const currentPoints = state.guildPointSummary ? formatNumber(state.guildPointSummary.availablePoints) : "-";
      return `<section class="mwi-guild-point-planning" aria-label="${escapeHtml(t("guildPointPlanningHeading"))}"><div class="mwi-construction-planning-heading"><h4>${escapeHtml(t("guildPointPlanningHeading"))}</h4><span><small>${escapeHtml(t("currentAvailableGuildPoints"))}</small><strong data-role="current-available-guild-points">${currentPoints}</strong></span></div><div class="mwi-construction-planning-body">${renderGuildPointForecastControls(plan)}<div class="mwi-construction-outcome">${renderGuildBuildingBudget(plan, definitions)}${renderGuildPointEta(plan, historySummary)}</div></div></section>`;
    }

    function renderGuildConstruction(plan, definitions, historySummary) {
      const plansByHrid = new Map(state.buildingPlans.map((entry) => [entry.buildingHrid, entry]));
      const levels = guildBuildingLevelSnapshot(definitions);
      const spriteBaseHref = guildBuildingSpriteBaseHref();
      const budget = renderGuildPointPlanning(plan, definitions, historySummary);
      return `${budget}<div class="mwi-construction-layout" data-picker-open="${String(constructionUi.pickerOpen)}"><div class="mwi-construction-queue-pane">${renderGuildConstructionQueue(plan, definitions, spriteBaseHref)}</div>${renderGuildBuildingPicker(definitions, levels, plansByHrid, spriteBaseHref)}</div>${renderGuildPointForecast(historySummary)}`;
    }

    function applyGuildBuildingFilters(results) {
      if (!results) return 0;
      const normalizedSearch = state.buildingSearch.trim().toLocaleLowerCase(ui().locale);
      let visibleCount = 0;
      for (const tile of results.querySelectorAll(".mwi-building-tile")) {
        const matchesCategory = state.buildingCategory === "all" || tile.dataset.category === state.buildingCategory;
        const matchesSearch = !normalizedSearch || String(tile.dataset.buildingSearch || "").includes(normalizedSearch);
        tile.hidden = !(matchesCategory && matchesSearch);
        if (!tile.hidden) visibleCount += 1;
      }
      for (const button of results.querySelectorAll('[data-role="building-category"]')) {
        const active = button.dataset.category === state.buildingCategory;
        button.dataset.active = String(active);
        button.setAttribute("aria-pressed", String(active));
      }
      const empty = results.querySelector('[data-role="building-filter-empty"]');
      if (empty) {
        empty.textContent = visibleCount === 0 ? t("noBuildingMatches") : "";
        empty.hidden = visibleCount !== 0;
      }
      return visibleCount;
    }

    function refreshGuildConstructionBudgetPreview(panel) {
      const results = panel && panel.querySelector('[data-role="construction-results"]');
      if (!results) return;
      const definitions = guildBuildingDefinitions();
      const historySummary = guildPointForecastBasis(guildPointHistorySummary());
      const plan = guildBuildingPlan(definitions, historySummary);
      const budget = results.querySelector(".mwi-construction-budget");
      if (budget) {
        const hasBudget = plan.availableGuildPoints !== null;
        const remaining = plan.remainingGuildPoints;
        budget.dataset.overBudget = String(Boolean(plan.overBudget));
        const spend = budget.querySelector('[data-role="construction-planned-spend"]');
        const affordableLabel = budget.querySelector('[data-role="construction-affordable-label"]');
        const affordable = budget.querySelector('[data-role="construction-affordable"]');
        const balanceLabel = budget.querySelector('[data-role="construction-balance-label"]');
        const balance = budget.querySelector('[data-role="construction-balance"]');
        const balanceMetric = budget.querySelector('[data-role="construction-balance-metric"]');
        const summary = budget.querySelector('[data-role="construction-budget-summary"]');
        if (spend) spend.textContent = formatNumber(plan.totalCost);
        if (affordableLabel) affordableLabel.textContent = hasBudget ? t("affordableUpgrades") : t("plannedUpgrades");
        if (affordable)
          affordable.textContent = hasBudget
            ? `${formatNumber(plan.affordableStepCount)} / ${formatNumber(plan.steps.length)}`
            : formatNumber(plan.steps.length);
        if (balanceLabel)
          balanceLabel.textContent = hasBudget && remaining < 0 ? t("overBudgetBy") : t("remainingPoints");
        if (balance) balance.textContent = hasBudget ? formatNumber(Math.abs(remaining)) : "-";
        if (balanceMetric) balanceMetric.dataset.state = hasBudget && remaining < 0 ? "danger" : "safe";
        if (summary) summary.textContent = guildConstructionBudgetSummary(plan, definitions);
      }
      const queuePane = results.querySelector(".mwi-construction-queue-pane");
      if (queuePane)
        updateRenderedMarkup(queuePane, renderGuildConstructionQueue(plan, definitions, guildBuildingSpriteBaseHref()));
      const eta = results.querySelector(".mwi-guild-point-eta");
      if (eta) eta.outerHTML = renderGuildPointEta(plan, historySummary);
      const planningSummary = results.querySelector('[data-role="guild-point-planning-summary"]');
      if (planningSummary) {
        planningSummary.textContent = guildPointPlanningSummary(plan.planning);
        planningSummary.dataset.state =
          plan.planning.basePoints === null || (plan.planning.weeks > 0 && !plan.planning.canProject)
            ? "warning"
            : "ready";
      }
    }

    function applyGuildPlannerState(saved) {
      const next = saved && typeof saved === "object" ? saved : {};
      discardGuildBuildingClearUndo();
      constructionUi.trackedGuildPointEditWeekStarts.clear();
      constructionUi.trackedGuildPointEditWarning = null;
      const plans = Array.isArray(next.plans)
        ? next.plans.map((plan, index) => ({ id: `building-plan-${index + 1}`, ...plan }))
        : [];
      state.buildingPlans = plans;
      state.nextBuildingPlanId = plans.length + 1;
      state.manualGuildPoints = next.manualGuildPoints ?? null;
      state.guildPointHistory = next.guildPointHistory || {
        guildId: String(state.guildId || ""),
        lastObservation: null,
        weeks: [],
        manualWeeks: []
      };
      state.buildingCategory = next.category || "all";
      state.buildingSearch = next.search || "";
      state.guildPointForecastStartAt = next.guildPointSettings?.guildPointForecastStartAt ?? guildTrialFirstStartAt;
      state.guildPointPlanningWeeks = next.guildPointSettings?.guildPointPlanningWeeks ?? 0;
      state.guildPointForecastSaveFailed = next.guildPointSettings?.guildPointForecastSaveFailed === true;
      state.buildingPlanNotice = "";
      constructionUi.pickerOpen = next.constructionUi?.pickerOpen ?? plans.length === 0;
      constructionUi.guildPointHistoryOpen = next.constructionUi?.guildPointHistoryOpen === true;
      constructionUi.expandedBuildingHrids = new Set(next.constructionUi?.expandedBuildingHrids || []);
    }

    function refreshGuildConstruction(panel) {
      hydrateBridgeData();
      extractItemDetailsFromReact();
      hydrateLocalInitData();
      const status = panel.querySelector('[data-role="construction-status"]');
      const results = panel.querySelector('[data-role="construction-results"]');
      const statusText = status && status.querySelector('[data-role="construction-status-text"]');
      const undoButton = status && status.querySelector('[data-role="undo-clear-building-plans"]');
      if (state.guildStatus === "none") {
        if (statusText) statusText.textContent = "";
        else if (status) status.textContent = "";
        if (undoButton) undoButton.hidden = true;
        if (status) status.hidden = true;
        updateRenderedMarkup(
          results,
          `<div class="mwi-empty" data-role="construction-no-guild">${escapeHtml(t("constructionNoGuild"))}</div>`
        );
        return;
      }
      const definitions = guildBuildingDefinitions();
      const historySummary = guildPointForecastBasis(syncGuildPointHistory());
      const plan = guildBuildingPlan(definitions, historySummary);
      if (statusText) statusText.textContent = state.buildingPlanNotice || "";
      else if (status) status.textContent = state.buildingPlanNotice || "";
      if (undoButton) undoButton.hidden = !hasGuildBuildingClearUndo();
      if (status) status.hidden = !state.buildingPlanNotice && !hasGuildBuildingClearUndo();
      updateRenderedMarkup(results, renderGuildConstruction(plan, definitions, historySummary));
      applyGuildBuildingFilters(results);
    }

    function guildConstructionText(plan, definitions) {
      const byHrid = definitionsByHrid(definitions);
      const budget = plan.availableGuildPoints === null ? "-" : formatNumber(plan.availableGuildPoints);
      const remaining = plan.remainingGuildPoints === null ? "-" : formatNumber(plan.remainingGuildPoints);
      return [
        t("guildConstruction"),
        `${t("guildPointBudget")}: ${budget}`,
        `${t("plannedSpend")}: ${formatNumber(plan.totalCost)}`,
        `${t("remainingPoints")}: ${remaining}`,
        "",
        ...plan.steps.map(
          (step, index) =>
            `${formatNumber(index + 1)}. ${guildBuildingLabel(byHrid.get(step.buildingHrid))} ${formatNumber(step.fromLevel)} → ${formatNumber(step.toLevel)} · ${formatNumber(step.cost)}`
        )
      ].join("\n");
    }

    async function copyGuildConstructionPlan(panel) {
      const definitions = guildBuildingDefinitions();
      const plan = guildBuildingPlan(definitions);
      const text = guildConstructionText(plan, definitions);
      try {
        if (
          !pageWindow.navigator ||
          !pageWindow.navigator.clipboard ||
          typeof pageWindow.navigator.clipboard.writeText !== "function"
        )
          throw new Error("clipboard unavailable");
        await pageWindow.navigator.clipboard.writeText(text);
        state.buildingPlanNotice = t("buildingPlanCopied");
      } catch (_) {
        state.buildingPlanNotice = t("buildingPlanCopyFailed");
      }
      const status = panel && panel.querySelector('[data-role="construction-status"]');
      const statusText = status && status.querySelector('[data-role="construction-status-text"]');
      const undoButton = status && status.querySelector('[data-role="undo-clear-building-plans"]');
      if (statusText) statusText.textContent = state.buildingPlanNotice || "";
      else if (status) status.textContent = state.buildingPlanNotice || "";
      if (undoButton) undoButton.hidden = !hasGuildBuildingClearUndo();
      if (status) status.hidden = !state.buildingPlanNotice && !hasGuildBuildingClearUndo();
    }

    function exportGuildConstructionCsv() {
      const definitions = guildBuildingDefinitions();
      const plan = guildBuildingPlan(definitions);
      const byHrid = definitionsByHrid(definitions);
      const escapeCsv = (value) => `"${String(value).replaceAll('"', '""')}"`;
      const rows = [
        [
          t("constructionOrder"),
          t("guildConstruction"),
          "HRID",
          t("fromLevel"),
          t("toLevel"),
          t("stepCost"),
          t("cumulativeCost"),
          t("constructionWithinBudget")
        ]
      ];
      for (let index = 0; index < plan.steps.length; index += 1) {
        const step = plan.steps[index];
        rows.push([
          index + 1,
          guildBuildingLabel(byHrid.get(step.buildingHrid)),
          step.buildingHrid,
          step.fromLevel,
          step.toLevel,
          step.cost,
          step.cumulativeCost,
          step.fitsBudget === false ? t("constructionOverBudget") : t("constructionWithinBudget")
        ]);
      }
      const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n")}`;
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = t("buildingCsvFileName");
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      pageWindow.setTimeout(() => URL.revokeObjectURL(url), 0);
    }

    function guildPointHistoryCsv() {
      const history = guildPointHistorySummary();
      const escapeCsv = (value) => `"${String(value).replaceAll('"', '""')}"`;
      const rows = [[t("guildPointCsvWeekStart"), t("guildPointCsvEarned"), t("guildPointCsvStatus")]];
      const exported = new Map(history.trackedWeeks.map((record) => [record.weekStartAt, record]));
      const rawByWeek = new Map();
      for (const raw of state.guildPointHistory?.weeks || []) {
        if (!rawByWeek.has(raw.weekStartAt)) rawByWeek.set(raw.weekStartAt, raw);
        if (raw.source !== "estimated" && !exported.has(raw.weekStartAt)) exported.set(raw.weekStartAt, raw);
      }
      for (const entry of [...exported.values()].sort((left, right) => left.weekStartAt - right.weekStartAt)) {
        const raw = rawByWeek.get(entry.weekStartAt);
        const partial =
          raw &&
          raw.source !== "estimated" &&
          raw.weekStartAt < history.currentWeekStartAt &&
          raw.coverage !== "verified" &&
          entry.source !== "manual";
        const record = partial ? raw : entry;
        rows.push([
          new Date(record.weekStartAt).toISOString(),
          record.earnedPoints,
          t(
            partial
              ? "guildPointCsvPartial"
              : record.complete
                ? record.source === "manual"
                  ? "guildPointCsvManual"
                  : record.source === "estimated"
                    ? "guildPointCsvEstimated"
                    : "guildPointCsvComplete"
                : "guildPointCsvTracking"
          )
        ]);
      }
      return `\uFEFF${rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n")}`;
    }

    function exportGuildPointHistoryCsv() {
      const history = guildPointHistorySummary();
      if (!history.trackedWeeks.length) return false;
      const url = URL.createObjectURL(new Blob([guildPointHistoryCsv()], { type: "text/csv;charset=utf-8" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = t("guildPointCsvFileName");
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      pageWindow.setTimeout(() => URL.revokeObjectURL(url), 0);
      return true;
    }

    function saveManualGuildPointWeek(weekStartAt, earnedPoints) {
      const result = core.setManualGuildPointWeek(
        state.guildPointHistory,
        weekStartAt,
        earnedPoints,
        Date.now(),
        guildTrialFirstStartAt
      );
      state.buildingPlanNotice = t(
        result.status === "saved"
          ? "manualGuildPointWeekSaved"
          : result.status === "tracked"
            ? "manualGuildPointWeekTracked"
            : "manualGuildPointWeekInvalid"
      );
      if (result.status !== "saved") return result;
      state.guildPointHistory = result.history;
      persistGuildBuildingPlannerState();
      return result;
    }

    function saveManualGuildPointHistory(entries) {
      const originalHistory = state.guildPointHistory;
      let nextHistory = originalHistory;
      const trackedByWeek = new Map();
      for (const record of originalHistory?.weeks || []) {
        if (record.complete && !trackedByWeek.has(record.weekStartAt)) trackedByWeek.set(record.weekStartAt, record);
      }
      const manualByWeek = new Map();
      for (const record of originalHistory?.manualWeeks || []) {
        if (!manualByWeek.has(record.weekStartAt)) manualByWeek.set(record.weekStartAt, record);
      }
      for (const entry of Array.isArray(entries) ? entries : []) {
        const weekStartAt = Number(entry && entry.weekStartAt);
        const rawPoints = String((entry && entry.earnedPoints) ?? "").trim();
        const trackedRecord = trackedByWeek.get(weekStartAt);
        const existingManualRecord = manualByWeek.get(weekStartAt);
        if (rawPoints === "") {
          nextHistory = core.removeManualGuildPointWeek(nextHistory, weekStartAt, {
            discardZeroTracked:
              Boolean(existingManualRecord) || constructionUi.trackedGuildPointEditWeekStarts.has(weekStartAt)
          }).history;
          continue;
        }
        if (
          trackedRecord &&
          !existingManualRecord &&
          Number(rawPoints) === trackedRecord.earnedPoints &&
          !constructionUi.trackedGuildPointEditWeekStarts.has(weekStartAt)
        )
          continue;
        const result = core.setManualGuildPointWeek(
          nextHistory,
          weekStartAt,
          Number(rawPoints),
          Date.now(),
          guildTrialFirstStartAt,
          {
            allowTrackedOverride:
              Boolean(existingManualRecord) || constructionUi.trackedGuildPointEditWeekStarts.has(weekStartAt)
          }
        );
        if (result.status !== "saved") {
          state.buildingPlanNotice = t(
            result.status === "tracked" ? "manualGuildPointWeekTracked" : "manualGuildPointWeekInvalid"
          );
          return { ...result, weekStartAt };
        }
        nextHistory = result.history;
      }
      constructionUi.trackedGuildPointEditWeekStarts.clear();
      state.guildPointHistory = nextHistory;
      state.buildingPlanNotice = t("manualGuildPointHistorySaved");
      persistGuildBuildingPlannerState();
      return { status: "saved", history: nextHistory };
    }

    function removeManualGuildPointWeek(weekStartAt) {
      const result = core.removeManualGuildPointWeek(state.guildPointHistory, weekStartAt);
      if (!result.changed) return false;
      state.guildPointHistory = result.history;
      state.buildingPlanNotice = t("manualGuildPointWeekRemoved");
      persistGuildBuildingPlannerState();
      return true;
    }

    function resetGuildPointHistory(panel) {
      if (typeof pageWindow.confirm !== "function" || !pageWindow.confirm(t("resetGuildPointHistoryConfirm")))
        return false;
      state.guildPointHistory = { guildId: "", lastObservation: null, weeks: [] };
      if (state.guildPointSummary) syncGuildPointHistory();
      else persistGuildBuildingPlannerState();
      state.buildingPlanNotice = t("guildPointHistoryReset");
      if (panel) refreshGuildConstruction(panel);
      return true;
    }

    function dispose() {
      if (trialWeekTimer !== null) pageWindow.clearTimeout(trialWeekTimer);
      trialWeekTimer = null;
      trialWeekExpiresAt = null;
      discardGuildBuildingClearUndo();
    }

    return {
      guildBuildingDefinitions,
      currentGuildBuildingLevel,
      addGuildBuildingPlan,
      setGuildBuildingTarget,
      removeGuildBuildingPlan,
      moveGuildBuildingPlan,
      reorderGuildBuildingPlan,
      setGuildBuildingPickerOpen,
      setGuildPointHistoryOpen,
      openTrackedGuildPointEditWarning,
      cancelTrackedGuildPointEditWarning,
      confirmTrackedGuildPointEditWarning,
      toggleGuildBuildingSteps,
      clearGuildBuildingPlans,
      undoClearGuildBuildingPlans,
      hasGuildBuildingClearUndo,
      applyGuildBuildingFilters,
      guildPointHistorySummary,
      setGuildPointForecastStartWeek,
      guildPointPlanningBudget,
      guildPointEta,
      renderGuildPointForecast,
      renderGuildPointPlanning,
      syncGuildPointHistory,
      refreshGuildConstructionBudgetPreview,
      refreshGuildConstruction,
      copyGuildConstructionPlan,
      exportGuildConstructionCsv,
      guildPointHistoryCsv,
      exportGuildPointHistoryCsv,
      saveManualGuildPointWeek,
      saveManualGuildPointHistory,
      removeManualGuildPointWeek,
      resetGuildPointHistory,
      applyGuildPlannerState,
      dispose
    };
  }

  return { createConstructionView };
});
