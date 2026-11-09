/* exported runTrialHistoryAudit */
/* global searchParams, english, sidebarWidth, waitFor, elementIsVisible, auditTrialSignupWarnings, lowWorkHasIcon, lowWorkTextIsRed */
async function runTrialHistoryAudit() {
  // The game places captions below tables; the overview must explicitly override it.
  const gameCaptionStyle = document.createElement("style");
  gameCaptionStyle.textContent = "caption { caption-side: bottom; }";
  document.head.append(gameCaptionStyle);
  document.getElementById("close-exchange-modal").click();
  const panel = await waitFor(() => document.getElementById("mwi-credit-optimizer"));
  document.querySelector('#test-tabs [data-mwi-credit-tab="true"]').click();
  panel.querySelector('[data-role="view-trials"]').click();
  const host = panel.querySelector('[data-role="trials-view"]');
  const empty = !host.querySelector('[data-role="trial-week"]');
  const send = (message) =>
    window.dispatchEvent(new CustomEvent("__mwiGuildCreditSocketMessageV1", { detail: JSON.stringify(message) }));
  const skills = ["milking", "foraging", "woodcutting", "brewing"].map((name) => `/guild_skilling/${name}`);
  const combats = ["hedgehog", "badger"].map((name) => `/guild_combat/${name}`);
  const milk = skills[0];
  const guild = {
    id: "fixture-guild",
    name: "测试公会 / Test Guild",
    currentWeekStartAt: "2026-09-14T00:00:00Z",
    currentTrialsData: JSON.stringify({
      skilling: {
        parties: Object.fromEntries(
          skills.map((hrid) => [hrid, { done: true, highestTier: 4, nextTierProgress: 0.66987 }])
        )
      },
      combat: {
        parties: Object.fromEntries(combats.map((hrid) => [hrid, { done: true, highestTier: 6, nextTierProgress: 0 }]))
      },
      points: Object.fromEntries([...skills, ...combats].map((hrid) => [hrid, 120]))
    })
  };
  const cosmeticStyles = document.createElement("style");
  cosmeticStyles.textContent = `
        .CharacterName_characterName__fixture .CharacterName_name__fixture.CharacterName_custom_fixture__fixture {color:transparent;-webkit-text-fill-color:transparent;background-image:linear-gradient(90deg,#ffd080,#af90ff);background-clip:text;text-shadow:0 1px 2px #965500}
        .CharacterName_characterName__fixture .CharacterName_name__fixture.CharacterName_custom_fixture__fixture::before {content:attr(data-name);position:absolute;opacity:.2;pointer-events:none}
      `;
  document.head.append(cosmeticStyles);
  const members = {
    101: {
      name: "长名字测试成员 Alpha",
      chatIconHrid: "/chat_icons/milking",
      nameColorHrid: "/name_colors/custom_fixture"
    },
    102: { name: "<b>原样显示</b>", nameColorHrid: "/name_colors/custom_fixture" }
  };
  const message = {
    type: "guild_trial_stats_updated",
    guildId: guild.id,
    guildTrialStatList: [
      ...skills.flatMap((trialHrid) => [
        { trialHrid, characterId: 102, workDone: 0 },
        { trialHrid, characterId: 101, workDone: 123456789.125, additionalStatistic: 7 }
      ]),
      ...combats.flatMap((trialHrid) => [
        {
          trialHrid,
          characterId: 101,
          damageDealt: 987654321.25,
          healingDone: 8000,
          premitigatedDamageTaken: 123456
        },
        { trialHrid, characterId: 102, damageDealt: 0 }
      ])
    ]
  };
  const gameRoot = document.createElement("div");
  gameRoot.id = "root";
  gameRoot.innerHTML =
    '<svg hidden aria-hidden="true"><use href="/assets/chat_icons_sprite.svg#milking"></use><use href="/assets/skills_sprite.svg#milking"></use><use href="/assets/combat_monsters_sprite.svg#trial_badger"></use><use href="/assets/abilities_sprite.svg#ice_spear"></use><use href="/assets/items_sprite.svg#holy_brush"></use></svg>';
  document.body.append(gameRoot);
  send({ type: "guild_updated", guild });
  send({ type: "guild_characters_updated", guildSharableCharacterMap: members });
  send(message);
  await waitFor(() => host.querySelectorAll("[data-trial-record]").length === 6);
  const saved = () =>
    Object.keys(localStorage)
      .filter((key) => key.startsWith("mwi-guild-trial-history-v1:"))
      .sort()
      .map((key) => JSON.parse(window.MwiGuildStorageCodec.decode(localStorage.getItem(key))));
  send(message);
  const repeatCount = saved().length;
  send({ ...message, guildTrialStatList: [] });
  const emptyResponseCount = saved().length;
  // Model the existing native controller and its already-established socket.
  const profileFrames = [];
  const nativeProfile = document.createElement("dialog");
  nativeProfile.dataset.testProfile = "true";
  document.body.append(nativeProfile);
  const existingSocket = { send: (frame) => profileFrames.push(JSON.parse(frame)) };
  let deferProfile = false;
  const profileReplies = [];
  const profileController = {
    state: {},
    setState(update) {
      Object.assign(this.state, update);
      if (update.sharableProfile) {
        nativeProfile.textContent = update.sharableProfile.sharableCharacter.name;
        nativeProfile.showModal();
      }
    },
    handleViewProfile(characterName) {
      existingSocket.send(JSON.stringify({ type: "view_profile", viewProfileData: { characterName } }));
      const reply = () =>
        this.setState({
          sharableProfile: {
            sharableCharacter: {
              name: characterName,
              id: characterName === members[101].name ? 101 : 102,
              actionType: "/action_types/cheesesmithing",
              isOnline: true,
              hideOnlineStatus: false
            },
            guildName: "Profile Guild",
            combatLevel: 112.80000000000001,
            totalTaskPoints: 904,
            labyrinthPoints: 104,
            labyrinthHighestFloor: 3,
            collectionPoints: 591,
            bestiaryPoints: 32,
            famePoints: 10,
            guildBuffLevelMap: {
              "/guild_buffs/tempo_skilling": 3,
              "/guild_buffs/tempo_combat": 0,
              "/guild_buffs/spirit_skilling": null
            },
            characterSkills: [
              { skillHrid: "/skills/milking", level: 143, experience: 2347754 },
              { skillHrid: "/skills/enhancing", level: 138 },
              { skillHrid: "/skills/magic", level: 98 },
              { skillHrid: "/skills/total_level", level: 1800 }
            ],
            characterHouseRoomMap: {
              "/house_rooms/dairy_barn": { level: 8 },
              "/house_rooms/garden": { level: 0 },
              "/house_rooms/observatory": { level: 7 },
              "/house_rooms/dining_room": { level: 3 },
              "/house_rooms/library": { level: 2 },
              "/house_rooms/dojo": { level: 4 },
              "/house_rooms/armory": { level: 5 },
              "/house_rooms/gym": { level: 6 },
              "/house_rooms/archery_range": { level: 1 },
              "/house_rooms/mystical_study": { level: 8 }
            },
            wearableItemMap: {
              milkingTool: {
                itemHrid: "/items/holy_brush",
                itemLocationHrid: "/item_locations/milking_tool",
                enhancementLevel: 8
              },
              hands: {
                itemHrid: "/items/enchanted_gloves",
                itemLocationHrid: "/item_locations/hands",
                enhancementLevel: 5
              },
              back: {
                itemHrid: "/items/artificer_cape",
                itemLocationHrid: "/item_locations/back",
                enhancementLevel: 0
              }
            },
            equippedAbilities: [
              { abilityHrid: "/abilities/puncture", level: 40, experience: 414669, slotNumber: 2 },
              { abilityHrid: "/abilities/ice_spear", level: 5, experience: 1200, slotNumber: 1 },
              { abilityHrid: "/abilities/heal", level: 31, experience: 10000, slotNumber: 3 },
              { abilityHrid: "/abilities/fireball", level: 30, experience: 9000, slotNumber: 4 },
              { abilityHrid: "/abilities/toxic_pollen", level: 65, experience: 414669, slotNumber: 5 }
            ]
          },
          sharableGuildProfile: null
        });
      if (deferProfile) profileReplies.push(reply);
      else reply();
    }
  };
  gameRoot.__reactContainer$trialAudit = { current: { child: { stateNode: profileController } } };
  const signupChecks = await auditTrialSignupWarnings();
  const checks = {
    ...signupChecks,
    lowWorkNames:
      host.querySelectorAll('[data-mwi-trial-low-work="true"]').length === 4 &&
      [...host.querySelectorAll('[data-mwi-trial-low-work="true"]')].every(
        (node) =>
          node.textContent === members[102].name &&
          node.title.includes("0.9%") &&
          getComputedStyle(node).color === "rgb(255, 167, 181)" &&
          lowWorkTextIsRed(node) &&
          lowWorkHasIcon(node) &&
          getComputedStyle(node.closest("tr")).backgroundColor === "rgb(82, 45, 61)" &&
          node.getAttribute("aria-description") === node.title
      ),
    combatNamesUnmarked: !host.querySelector('[data-trial-group="combat"] [data-mwi-trial-low-work]'),
    fourthTab: panel.querySelectorAll(".mwi-view-tab").length === 4,
    emptyState: empty,
    allCompletedTrials: saved().length === 6,
    repeatDeduplicated: repeatCount === 6,
    emptyPreservesRecords: emptyResponseCount === 6,
    noAnalysisControls: !host.querySelector('[data-role="trial-analytics"], [data-analysis]'),
    fourSkilling: host.querySelectorAll('[data-trial-group="skilling"] .mwi-trial-column').length === 4,
    weeklyGameOrder:
      [...host.querySelectorAll('[data-trial-group="skilling"] [data-trial-project]')]
        .map((el) => JSON.parse(el.dataset.trialProject)[1])
        .join(",") === [skills[0], skills[1], skills[2], skills[3]].join(","),
    twoCombat: host.querySelectorAll('[data-trial-group="combat"] .mwi-trial-column').length === 2,
    sixMemberTables: host.querySelectorAll('[data-role="trial-stats-table"]').length === 6,
    weeklyProjectHeadingIcons:
      host.querySelectorAll("[data-trial-project] h4 .mwi-trial-project-icon").length === 6 &&
      [...host.querySelectorAll("[data-trial-project] h4 button")].every((button) =>
        button.firstElementChild?.matches('svg.mwi-trial-project-icon[aria-hidden="true"]')
      ),
    allMemberRows: host.querySelectorAll('[data-role="trial-stats-table"] tbody tr').length === 12,
    rawPrecisionPreserved:
      host.textContent.includes("123456789.125") &&
      saved().some((record) => record.rows.some((row) => row.additionalStatistic === 7)),
    workDescending: [...host.querySelectorAll('[data-trial-group="skilling"] tbody')].every(
      (body) =>
        [...body.querySelectorAll('[data-trial-field="workDone"]')].map((cell) => cell.textContent).join(",") ===
        "123456789.125,0"
    ),
    storedSourceOrder: saved()
      .filter((record) => record.kind === "skilling")
      .every((record) => record.rows.map((row) => row.characterId).join(",") === "102,101"),
    memberNamesEscaped: !host.querySelector("tbody b"),
    officialOmittedZero: [...host.querySelectorAll('[data-trial-group="combat"] tbody tr:last-child')].every((row) =>
      [...row.querySelectorAll('td:not([data-trial-field="level"])')].every((td) => td.textContent === "0")
    ),
    recordRawDisclosuresRemoved: !host.querySelector("[data-trial-record] [data-trial-raw]"),
    lifeAboveCombat:
      host.querySelector('[data-trial-group="skilling"]').getBoundingClientRect().top <
      host.querySelector('[data-trial-group="combat"]').getBoundingClientRect().top,
    parallelLife:
      new Set(
        [...host.querySelectorAll('[data-trial-group="skilling"] .mwi-trial-column')].map((el) =>
          Math.round(el.getBoundingClientRect().top)
        )
      ).size === 1,
    parallelCombat:
      new Set(
        [...host.querySelectorAll('[data-trial-group="combat"] .mwi-trial-column')].map((el) =>
          Math.round(el.getBoundingClientRect().top)
        )
      ).size === 1
  };
  const simpleNamesToggle = () => host.querySelector("[data-trial-simple-names]");
  const decoratedName = () => host.querySelector(".mwi-trial-name-text.CharacterName_custom_fixture__fixture");
  const cosmeticsBefore = JSON.stringify(saved());
  const cosmeticRequests = profileFrames.length;
  checks.personalizedNamesDefault =
    simpleNamesToggle().getAttribute("aria-pressed") === "false" &&
    Boolean(decoratedName()) &&
    host.querySelectorAll(".mwi-trial-name-icon").length === 6;
  // Same selector used by the installed MWITools ranking overlay. Every
  // personalized name must be discoverable, not just custom-colored ones.
  const ordinaryRenderer = window.MwiGuildTrialPlayerView.createMemberNameRenderer({
    document,
    escapeHtml: (value) => String(value),
    formatMemberName: (member) => member.name,
    isPlain: () => false,
    gameIcon: () => ""
  });
  ordinaryRenderer.refresh([]);
  const ordinaryHost = document.createElement("div");
  ordinaryHost.innerHTML = ordinaryRenderer({ id: "999", name: "Lyronyia" });
  const trialNames = [
    ...host.querySelectorAll(".mwi-trial-name-text"),
    ordinaryHost.querySelector(".mwi-trial-name-text")
  ];
  checks.rankingOverlayNames =
    trialNames.length > 0 &&
    trialNames.some((name) => !name.classList.contains("CharacterName_custom_fixture__fixture")) &&
    trialNames.every(
      (name) =>
        name.matches('[class*="CharacterName_name"][data-name]') &&
        name.dataset.name === name.textContent &&
        name.parentElement.className.includes("CharacterName_characterName")
    );
  checks.nativeNameGradient = getComputedStyle(decoratedName()).backgroundImage.includes("linear-gradient");
  const decoratedImage = window.MwiGuildTrialScreenshot.snapshot(host, document, window);
  checks.personalizedNameScreenshot =
    decoratedImage.svg.includes("linear-gradient") &&
    decoratedImage.svg.includes("text-shadow:") &&
    decoratedImage.svg.includes("chat_icons_sprite") &&
    decoratedImage.svg.includes('aria-hidden="true" style=');
  simpleNamesToggle().click();
  checks.simpleNamesPlain =
    simpleNamesToggle().getAttribute("aria-pressed") === "true" &&
    !host.querySelector(".mwi-trial-name-icon,[data-name]") &&
    host.textContent.includes(members[101].name);
  checks.simpleNamesFocus = document.activeElement === simpleNamesToggle();
  simpleNamesToggle().click();
  checks.personalizedNamesRestored =
    Boolean(decoratedName()) &&
    profileFrames.length === cosmeticRequests &&
    JSON.stringify(saved()) === cosmeticsBefore;
  const controlsStacked = () => {
    const modes = [...host.querySelectorAll("[data-trial-mode]")];
    const choice = host.querySelector(".mwi-trial-choice-field");
    return (
      modes.length === 3 &&
      new Set(modes.map((el) => Math.round(el.getBoundingClientRect().top))).size === 1 &&
      choice.getBoundingClientRect().top >= host.querySelector(".mwi-trial-mode").getBoundingClientRect().bottom
    );
  };
  checks.weekControlsTwoRows = controlsStacked();
  host.querySelector('[data-trial-mode="player"]').click();
  checks.playerModeNoQueryUntilSelected =
    profileFrames.length === 0 && !host.querySelector("[data-trial-player-title]");
  checks.playerChoicesUnique = host.querySelectorAll('[data-trial-choice="player"]').length === 2;
  checks.playerControlsTwoRows = controlsStacked();
  checks.playerChoicesEscaped = !host.querySelector('[data-role="trial-player"] b');
  const rankedRows = (column) => [
    ...host.querySelectorAll(`[data-trial-ranking-column="${column}"] [data-trial-ranking-row]`)
  ];
  const rankingStoredBefore = JSON.stringify(saved());
  const rankingColumns = [...host.querySelectorAll("[data-trial-ranking-column]")];
  checks.rankingsAllParallel =
    rankingColumns.length === 8 &&
    new Set(rankingColumns.map((el) => Math.round(el.getBoundingClientRect().top))).size === 1;
  checks.rankingNamesPersonalized = Boolean(host.querySelector("[data-trial-ranking-player] .mwi-trial-name-icon"));
  checks.rankingNamesNotLinkGreen = [...host.querySelectorAll("[data-trial-ranking-player]")].every(
    (button) => getComputedStyle(button).color === getComputedStyle(host.querySelector(".mwi-trial-member-name")).color
  );
  checks.combatMetricRankingsPresent = ["combat", "damageDealt", "healingDone", "premitigatedDamageTaken"].every(
    (scope) => host.querySelector(`[data-trial-ranking-column="${scope}"] tbody`)
  );
  checks.rankingSwitchesAbsent = !host.querySelector("[data-trial-ranking-metric], [data-trial-ranking-scope]");
  checks.rankingSampleHeaders = rankingColumns
    .filter((column) => !["participations", "joinedAt"].includes(column.dataset.trialRankingColumn))
    .every(
      (column) =>
        column.querySelector("thead th:last-child").textContent ===
        (new URLSearchParams(location.search).get("locale") === "en" ? "Samples" : "样本数")
    );
  checks.rankingParticipationCounts =
    rankedRows("participations").length === 2 &&
    rankedRows("participations").every(
      (row) =>
        row.querySelector("[data-trial-ranking-value]").textContent === "6" && row.firstElementChild.textContent === "1"
    );
  for (const [scope, count] of [
    ["skilling", "1"],
    ["combat", "1"],
    ["all", "2"]
  ]) {
    checks[`ranking${scope}Averages`] =
      rankedRows(scope)
        .map((row) => row.querySelector("[data-trial-ranking-value]").textContent)
        .join(",") === (scope === "skilling" ? "1.00×,0.00×" : scope === "combat" ? "2.00×,-1.00×" : "3.00×,-1.00×") &&
      rankedRows(scope).every((row) => row.querySelector("[data-trial-ranking-samples]").textContent === count);
  }
  const rankingHighlights = () => [...host.querySelectorAll(".mwi-trial-member-highlight")];
  const rankingName = rankedRows("participations")[0].querySelector("[data-trial-ranking-player]");
  const otherRankingName = rankedRows("combat")
    .find((row) => row.dataset.trialRankingRow !== rankingName.dataset.trialRankingPlayer)
    .querySelector("[data-trial-ranking-player]");
  const highlightsPlayer = (button) =>
    rankingHighlights().length ===
      host.querySelectorAll(`[data-trial-ranking-row="${CSS.escape(button.dataset.trialRankingPlayer)}"]`).length &&
    rankingHighlights().every((row) => row.dataset.trialRankingRow === button.dataset.trialRankingPlayer);
  rankingName.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.rankingHoverAcrossColumns = highlightsPlayer(rankingName);
  rankingName.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: otherRankingName }));
  checks.rankingHoverSwitchesPlayer = highlightsPlayer(otherRankingName);
  otherRankingName.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: host }));
  checks.rankingHoverClears = rankingHighlights().length === 0;
  rankingName.focus();
  checks.rankingFocusAcrossColumns = highlightsPlayer(rankingName);
  otherRankingName.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.rankingHoverOverridesFocus = highlightsPlayer(otherRankingName);
  otherRankingName.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: host }));
  checks.rankingFocusRestoredAfterHover = highlightsPlayer(rankingName);
  rankingName.blur();
  checks.rankingBlurClears = rankingHighlights().length === 0;
  rankingName.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  host.querySelector('[data-trial-mode="player"]').click();
  checks.rankingRefreshClearsHighlight = rankingHighlights().length === 0;
  const rankingRail = host.querySelector("#mwi-trial-rail-player-rankings");
  checks.rankingContained =
    panel.scrollWidth <= panel.clientWidth &&
    rankingRail.getBoundingClientRect().right <= host.getBoundingClientRect().right + 1;
  host.querySelector('[data-trial-scroll="player-rankings"][data-step="1"]').click();
  checks.rankingScrollRight =
    rankingRail.scrollWidth > rankingRail.clientWidth
      ? rankingRail.scrollLeft > 0
      : host.querySelector('[data-trial-scroll="player-rankings"][data-step="1"]').disabled;
  host.querySelector('[data-trial-scroll="player-rankings"][data-step="-1"]').click();
  checks.rankingScrollLeft = rankingRail.scrollLeft === 0;
  checks.rankingHelpMovedToSettings = !host.querySelector("[data-trial-ranking-help], [data-trial-ranking-order-hint]");
  checks.rankingNamesEscaped = !host.querySelector(".mwi-trial-ranking-table b");
  checks.rankingNoQueriesOrWrites = profileFrames.length === 0 && JSON.stringify(saved()) === rankingStoredBefore;
  const rankingOrder = () =>
    [...host.querySelectorAll("[data-trial-ranking-column]")].map((el) => el.dataset.trialRankingColumn);
  const originalRankingOrder = rankingOrder();
  checks.rankingDefaultOrder =
    originalRankingOrder.join() ===
    "joinedAt,participations,skilling,combat,all,damageDealt,healingDone,premitigatedDamageTaken";
  host.querySelector('[data-trial-ranking-move="joinedAt"][data-direction="1"]').click();
  checks.rankingOrderButtons =
    rankingOrder()[1] === "joinedAt" && document.activeElement.dataset.trialRankingDrag === "joinedAt";
  host
    .querySelector('[data-trial-ranking-drag="joinedAt"]')
    .dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", altKey: true, bubbles: true, cancelable: true }));
  checks.rankingOrderKeyboard = rankingOrder().join() === originalRankingOrder.join();
  const dragRanking = (cancel = false) => {
    const handle = host.querySelector('[data-trial-ranking-drag="participations"]');
    const target = host.querySelector('[data-trial-ranking-column="skilling"]');
    const start = handle.getBoundingClientRect(),
      end = target.getBoundingClientRect();
    handle.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerId: 42,
        isPrimary: true,
        button: 0,
        clientX: start.left + 8,
        clientY: start.top + 8
      })
    );
    handle.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        cancelable: true,
        pointerId: 42,
        clientX: end.right - 1,
        clientY: start.top + 8
      })
    );
    handle.dispatchEvent(new PointerEvent(cancel ? "pointercancel" : "pointerup", { bubbles: true, pointerId: 42 }));
  };
  dragRanking(true);
  checks.rankingDragCancel = rankingOrder().join() === originalRankingOrder.join();
  dragRanking();
  checks.rankingPointerDrag = rankingOrder()[2] === "participations";
  const orderKey = Object.keys(localStorage).find((key) => key.endsWith(":ranking-order"));
  checks.rankingOrderPersisted = JSON.parse(localStorage.getItem(orderKey)).join() === rankingOrder().join();
  host.querySelector('[data-trial-mode="week"]').click();
  host.querySelector('[data-trial-mode="player"]').click();
  checks.rankingOrderAfterRefresh = rankingOrder()[2] === "participations";
  host.querySelector('[data-trial-ranking-move="participations"][data-direction="-1"]').click();
  checks.rankingReorderReadOnly = profileFrames.length === 0 && JSON.stringify(saved()) === rankingStoredBefore;
  const searchInput = () => host.querySelector("[data-trial-player-search]");
  const searchResults = () => [...host.querySelectorAll('[data-trial-choice="player"]')];
  const setPlayerSearch = (query) => {
    searchInput().value = query;
    searchInput().dispatchEvent(new Event("input", { bubbles: true }));
  };
  const searchPicker = host.querySelector(".mwi-trial-player-picker");
  searchPicker.open = true;
  searchPicker.dispatchEvent(new Event("toggle"));
  checks.playerSearchVisible = elementIsVisible(searchInput());
  const allSearchResults = searchResults().length;
  setPlayerSearch("  ALPHA  ");
  checks.playerSearchPartialCaseInsensitive =
    searchResults().length === 1 && searchResults()[0].textContent.includes(members[101].name);
  searchInput().dispatchEvent(new Event("compositionstart", { bubbles: true }));
  setPlayerSearch("原样");
  checks.playerSearchWaitsForComposition = searchResults()[0].textContent.includes(members[101].name);
  searchInput().dispatchEvent(new Event("compositionend", { bubbles: true }));
  checks.playerSearchChineseAndEscaped =
    searchResults().length === 1 &&
    searchResults()[0].textContent.includes(members[102].name) &&
    !host.querySelector('[data-role="trial-player"] b');
  searchInput().value = "no-matching-player";
  host
    .querySelector("[data-trial-player-search-form]")
    .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  checks.playerSearchEmptyMessage =
    searchResults().length === 0 && Boolean(host.querySelector("#mwi-trial-player-results .mwi-trial-empty"));
  host.querySelector("[data-trial-player-search-clear]").click();
  checks.playerSearchClearRestores =
    searchInput().value === "" &&
    searchResults().length === allSearchResults &&
    document.activeElement === searchInput();
  checks.playerSearchReadOnly = profileFrames.length === 0 && JSON.stringify(saved()) === rankingStoredBefore;
  searchPicker.open = false;
  searchPicker.dispatchEvent(new Event("toggle"));

  host.querySelector('[data-trial-mode="project"]').click();
  checks.projectControlsTwoRows = controlsStacked();
  host.querySelector('[data-trial-mode="week"]').click();
  checks.profileNoAutomaticQuery = profileFrames.length === 0;
  host.querySelector("[data-trial-profile]").click();
  checks.weekProfileSingleQuery =
    profileFrames.length === 1 &&
    profileFrames[0].type === "view_profile" &&
    profileFrames[0].viewProfileData.characterName === members[101].name &&
    !nativeProfile.open &&
    host.querySelector("[data-trial-profile-content]").textContent.includes("1800");
  checks.profileTitlePersonalized = Boolean(host.querySelector("[data-trial-player-title] .mwi-trial-name-icon"));
  const overviewRows = () => [...host.querySelectorAll("[data-trial-overview-project]")];
  const overviewCounts = () =>
    overviewRows().map((row) => row.querySelector("[data-trial-overview-count]").textContent);
  const overviewValues = () =>
    overviewRows().map((row) => row.querySelector("[data-trial-overview-average]").textContent);
  checks.playerOverviewAllProjects =
    overviewRows().length === 15 &&
    overviewRows().filter((row) => row.dataset.trialOverviewProject.startsWith("/guild_skilling/")).length === 10;
  checks.playerOverviewCountsAndAverages =
    overviewCounts().filter((value) => value === "1").length === 6 &&
    overviewValues().filter((value) => value === "1.00×").length === 4 &&
    overviewValues().filter((value) => value === "3.00×").length === 2 &&
    overviewCounts().filter((value) => value === "0").length === 9 &&
    overviewValues().filter((value) => value === "—").length === 9;
  checks.playerOverviewTotals = overviewRows().every(
    (row) =>
      row.querySelector("[data-trial-overview-total]").textContent ===
      row.querySelector("[data-trial-overview-average]").textContent
  );
  checks.playerOverviewCategorySummaries = ["skilling", "combat"].every((kind) => {
    const row = host.querySelector(`[data-trial-overview-summary="${kind}"]`);
    return (
      row &&
      row.parentElement.tagName === "TFOOT" &&
      row.querySelector("[data-trial-overview-count]").textContent === (kind === "skilling" ? "4" : "2") &&
      row.querySelector("[data-trial-overview-average]").textContent === (kind === "skilling" ? "1.00×" : "3.00×") &&
      row.querySelector("[data-trial-overview-total]").textContent === (kind === "skilling" ? "4.00×" : "6.00×")
    );
  });
  checks.playerOverviewTitlesAboveHeaders = [...host.querySelectorAll(".mwi-trial-player-overview")].every(
    (table) =>
      getComputedStyle(table.caption).captionSide === "top" &&
      table.caption.getBoundingClientRect().bottom <= table.tHead.getBoundingClientRect().top + 1 &&
      table.tHead.rows[0].cells.length === 4 &&
      table.tFoot.getBoundingClientRect().top >= table.tBodies[0].getBoundingClientRect().bottom - 1
  );
  checks.playerOverviewAverageHeadingSingleLine = [...host.querySelectorAll(".mwi-trial-player-overview")].every(
    (table) => {
      const heading = table.tHead.rows[0].cells[2];
      const range = document.createRange();
      range.selectNodeContents(heading);
      const lines = [...range.getClientRects()];
      return lines.length === 1 && heading.scrollWidth <= heading.clientWidth + 1;
    }
  );
  checks.playerOverviewBeforeSkills = Boolean(
    host
      .querySelector('[data-trial-profile-section="overview"]')
      .compareDocumentPosition(host.querySelector('[data-trial-profile-section="skills"]')) &
    Node.DOCUMENT_POSITION_FOLLOWING
  );
  checks.playerOverviewContained = [...host.querySelectorAll(".mwi-trial-player-overview")].every(
    (table) =>
      table.scrollWidth <= table.clientWidth &&
      table.getBoundingClientRect().right <= host.getBoundingClientRect().right + 1 &&
      [...table.querySelectorAll("th, td")].every((cell) => cell.scrollWidth <= cell.clientWidth + 1)
  );
  const skillIcons = [...host.querySelectorAll(".mwi-trial-skill-grid .mwi-trial-profile-icon use")];
  checks.profileNativeSkillIcons =
    skillIcons.map((el) => el.getAttribute("href").split("#")[1]).join(",") ===
      "milking,foraging,woodcutting,cheesesmithing,crafting,tailoring,cooking,brewing,alchemy,enhancing,stamina,intelligence,attack,defense,melee,ranged,magic" &&
    skillIcons.every((el) => el.getAttribute("href").includes("skills_sprite"));
  const equipmentItems = [
    ...host.querySelectorAll(".mwi-trial-equipment-grid [data-equipment-slot]:not(.mwi-trial-equipment-empty)")
  ];
  checks.profileNativeEquipmentIcons =
    equipmentItems.map((el) => el.querySelector("use")?.getAttribute("href").split("#")[1]).join(",") ===
      "artificer_cape,enchanted_gloves,holy_brush" &&
    equipmentItems.every((el) => el.querySelector("use").getAttribute("href").includes("items_sprite"));
  checks.profileEnhancementPreserved =
    host.querySelector('[data-equipment-slot="milking_tool"]').textContent.includes("+8") &&
    host.querySelector('[data-equipment-slot="hands"]').textContent.includes("+5") &&
    !host.querySelector('[data-equipment-slot="back"]').textContent.includes("+0");
  checks.profileNativeSlots =
    host.querySelectorAll("[data-equipment-slot]").length === 24 &&
    host.querySelectorAll(".mwi-trial-equipment-empty").length === 21 &&
    host.querySelector('[data-equipment-slot="milking_tool"]').style.gridRow === "7" &&
    host.querySelector('[data-equipment-slot="neck"]').style.gridColumn === "5";
  checks.profileAbilitySlots =
    [...host.querySelectorAll(".mwi-trial-profile-abilities use")]
      .map((el) => el.getAttribute("href").split("#")[1])
      .join(",") === "ice_spear,puncture,heal,fireball,toxic_pollen" &&
    host.querySelector(".mwi-trial-profile-abilities").textContent.includes("Lv.40");
  checks.profileEquipmentNamesAccessible = equipmentItems.every(
    (el) => el.getAttribute("title") && el.getAttribute("aria-label") === el.getAttribute("title") && el.tabIndex === 0
  );
  checks.profileSkillLevelsPreserved =
    ["milking", "enhancing", "magic"]
      .map((key) => host.querySelector(`[data-profile-skill="${key}"] .mwi-trial-equipment-level`).textContent)
      .join(",") === "Lv.143,Lv.138,Lv.98";
  const skillTiles = [...host.querySelectorAll("[data-profile-skill]")];
  checks.profileMissingSkillsUnknown =
    skillTiles.filter((tile) => tile.querySelector(".mwi-trial-equipment-level").textContent === "Lv.—").length === 14;
  checks.profileHouseLevels =
    ["milking", "foraging", "enhancing", "stamina", "intelligence", "attack", "defense", "melee", "ranged", "magic"]
      .map((key) => host.querySelector(`[data-profile-skill="${key}"] .mwi-trial-skill-house`).textContent)
      .join(",") === "8,0,7,3,2,4,5,6,1,8";
  checks.profileUnknownHouseLevels = host.querySelectorAll('.mwi-trial-skill-house[data-unknown="true"]').length === 7;
  checks.profileHouseBadgePlacement = skillTiles.every((tile) => {
    const badge = tile.querySelector(".mwi-trial-skill-house");
    const box = tile.getBoundingClientRect();
    const bounds = badge.getBoundingClientRect();
    const skill = tile.querySelector(".mwi-trial-equipment-level").getBoundingClientRect();
    return (
      bounds.right <= box.right &&
      box.right - bounds.right <= 4 &&
      bounds.bottom <= box.bottom &&
      box.bottom - bounds.bottom <= 4 &&
      bounds.left >= box.left &&
      bounds.top >= skill.bottom &&
      badge.scrollWidth <= badge.clientWidth
    );
  });
  checks.profileHouseAccessible = skillTiles.every((tile) =>
    tile
      .getAttribute("aria-label")
      .includes(new URLSearchParams(location.search).get("locale") === "en" ? "House level:" : "房屋等级：")
  );
  checks.profileSkillRows =
    [1, 2, 3, 4].map((row) => skillTiles.filter((tile) => tile.style.gridRow === String(row)).length).join() ===
    "5,5,4,3";
  checks.profileSkillRowsRendered = [1, 2, 3, 4].every(
    (row) =>
      new Set(
        skillTiles
          .filter((tile) => tile.style.gridRow === String(row))
          .map((tile) => Math.round(tile.getBoundingClientRect().top))
      ).size === 1
  );
  const equipmentBounds = host.querySelector('[data-equipment-slot="back"]').getBoundingClientRect();
  const abilityTiles = [...host.querySelectorAll(".mwi-trial-ability-slot")];
  checks.profileAbilitiesFiveEqualSlots =
    abilityTiles.length === 5 &&
    new Set(abilityTiles.map((tile) => Math.round(tile.getBoundingClientRect().top))).size === 1 &&
    abilityTiles.every((tile) => {
      const bounds = tile.getBoundingClientRect();
      return Math.abs(bounds.width - equipmentBounds.width) < 1 && Math.abs(bounds.height - equipmentBounds.height) < 1;
    });
  checks.profileSkillsSameSizeAsEquipment = skillTiles.every((tile) => {
    const bounds = tile.getBoundingClientRect();
    return Math.abs(bounds.width - equipmentBounds.width) < 1 && Math.abs(bounds.height - equipmentBounds.height) < 1;
  });
  checks.profileSkillsAccessible = skillTiles.every(
    (tile) => tile.getAttribute("title") === tile.getAttribute("aria-label") && tile.tabIndex === 0
  );

  checks.profileIconsDecorative = [...host.querySelectorAll(".mwi-trial-profile-icon")].every(
    (el) => el.getAttribute("aria-hidden") === "true"
  );
  const profileFacts = host.querySelector(".mwi-trial-profile-facts");
  const tooltipBridge = window.__mwiGuildCreditBridge;
  const originalTooltipRenderer = tooltipBridge.renderProfileTooltip;
  const tooltipCalls = [];
  // Native formula forwarding is unit-tested separately; this fixture checks
  // pointer/focus lifecycle and viewport geometry without live game modules.
  tooltipBridge.renderProfileTooltip = (container, profile, kind, record) => {
    tooltipCalls.push({ kind, record });
    container.textContent = `${kind}: ${JSON.stringify(record)}`;
    return true;
  };
  const tooltipRequestsBefore = profileFrames.length;
  const tooltipSavedBefore = JSON.stringify(saved());
  const tooltip = () => document.getElementById("mwi-trial-profile-tooltip");
  const cachedShrineDefinitions = tooltipBridge.guildBuffDetails;
  tooltipBridge.guildBuffDetails = null;
  const shrineTile = host.querySelector('[data-trial-shrine="life-tempo"]');
  shrineTile.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.profileShrineBonus = tooltip()?.textContent.includes("+1.5%") === true;
  checks.profileShrineUnifiedSection =
    host.querySelectorAll('[data-trial-profile-section="shrines"]').length === 1 &&
    host.querySelectorAll('[data-trial-profile-section="shrines"] [data-trial-shrine]').length === 10 &&
    !host.querySelector(".mwi-trial-shrine-group h4");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  checks.profileShrineOmittedLifeZero = host
    .querySelector('[data-trial-shrine="life-rarity"]')
    .getAttribute("aria-label")
    .endsWith("Lv.0");
  checks.profileShrineZero = ["combat-tempo", "combat-spirit"].every((key) => {
    const tile = host.querySelector(`[data-trial-shrine="${key}"]`);
    tile.focus({ preventScroll: true });
    const correct =
      tile.querySelector(".mwi-trial-equipment-level").textContent === "Lv.0" &&
      tile.getAttribute("aria-label").endsWith("Lv.0") &&
      tooltip()?.textContent.includes("Lv.0") &&
      tooltip()?.textContent.includes("+0%");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return correct;
  });
  host.querySelector('[data-trial-shrine="life-spirit"]').focus({ preventScroll: true });
  checks.profileShrineUnknown =
    Boolean(tooltip()) &&
    tooltip().textContent.includes(english ? "level" : "级") &&
    !tooltip().textContent.includes("NaN") &&
    !tooltip().textContent.includes("+0%");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  tooltipBridge.guildBuffDetails = cachedShrineDefinitions;
  const tooltipSkill = host.querySelector('[data-profile-skill="milking"]');
  tooltipSkill.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.profileTooltipSkillExperience = tooltip()?.textContent.includes("2347754") === true;
  checks.profileTooltipAccessible =
    tooltipSkill.getAttribute("aria-describedby") === tooltip()?.id && tooltip()?.getAttribute("role") === "tooltip";
  const tooltipBounds = tooltip().getBoundingClientRect();
  checks.profileTooltipContained =
    tooltipBounds.left >= 0 &&
    tooltipBounds.right <= innerWidth &&
    tooltipBounds.top >= 0 &&
    tooltipBounds.bottom <= innerHeight;
  tooltipSkill.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: tooltip() }));
  checks.profileTooltipHoverable = Boolean(tooltip());
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  checks.profileTooltipEscapeCloses =
    !tooltip() && !tooltipSkill.hasAttribute("aria-describedby") && tooltipSkill.hasAttribute("title");
  abilityTiles[4].focus({ preventScroll: true });
  checks.profileTooltipAbilityFocus =
    tooltip()?.textContent.includes("toxic_pollen") === true && tooltip()?.textContent.includes("414669") === true;
  abilityTiles[4].blur();
  checks.profileTooltipBlurCloses = !tooltip();
  equipmentItems[1].dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.profileTooltipEquipmentEnhancement =
    tooltipCalls.at(-1)?.record.enhancementLevel === 5 && tooltipCalls.at(-1)?.kind === "item";
  host.dispatchEvent(new Event("scroll"));
  checks.profileTooltipScrollCloses = !tooltip();
  const missingXp = host.querySelector('[data-profile-skill="magic"]');
  const callsBeforeMissing = tooltipCalls.length;
  missingXp.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.profileTooltipMissingXpNotInvented = Boolean(tooltip()) && tooltipCalls.length === callsBeforeMissing;
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  tooltipBridge.renderProfileTooltip = originalTooltipRenderer;
  tooltipSkill.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.profileTooltipUnavailableFallback = Boolean(tooltip()) && !tooltip().textContent.includes("NaN");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  checks.profileTooltipsReadOnly =
    profileFrames.length === tooltipRequestsBefore && JSON.stringify(saved()) === tooltipSavedBefore;
  checks.profileActivityAboveLevels =
    profileFacts.children[0].matches("[data-trial-profile-activity]") &&
    profileFacts.children[0].querySelector("dd").textContent === (english ? "Cheesesmithing" : "奶酪锻造") &&
    profileFacts.children[1].matches('[data-trial-profile-presence="online"]') &&
    profileFacts.children[1].querySelector("dd").textContent === (english ? "Online" : "在线");
  checks.profileObservationMovedToHelp = !host.querySelector(".mwi-trial-profile-observation");
  checks.profileActivityContained = [
    ...profileFacts.querySelectorAll("[data-trial-profile-activity] dd, [data-trial-profile-presence] dd")
  ].every((node) => {
    const cell = node.getBoundingClientRect();
    const row = node.parentElement.getBoundingClientRect();
    const label = node.previousElementSibling.getBoundingClientRect();
    return cell.left >= label.right && cell.right <= row.right + 1 && node.scrollWidth <= node.clientWidth;
  });
  checks.profileLevelAndMembershipFacts =
    profileFacts.children.length === 5 &&
    [...profileFacts.querySelectorAll("dd")]
      .slice(2, 4)
      .map((el) => el.textContent)
      .join(",") === "1800,112.8" &&
    profileFacts.lastElementChild.matches("[data-trial-profile-joined-at]");
  checks.profileUnknownJoiningTime =
    profileFacts.lastElementChild.querySelector("dd").textContent === (english ? "Unknown" : "未知") &&
    !profileFacts.lastElementChild.querySelector("time");
  const profileStoredBefore = JSON.stringify(saved());
  const profileRequestsBefore = profileFrames.length;
  const profileSection = (key) => host.querySelector(`[data-trial-profile-section="${key}"]`);
  checks.profileSectionsDefaultOpen =
    profileSection("overview").open && profileSection("skills").open && profileSection("equipment").open;
  profileSection("overview").querySelector("summary").click();
  checks.playerOverviewCollapseIndependent =
    !profileSection("overview").open &&
    !overviewRows()[0].checkVisibility() &&
    profileSection("skills").open &&
    profileSection("equipment").open;
  profileSection("skills").querySelector("summary").click();
  checks.profileSkillsCollapseIndependent =
    !profileSection("skills").open &&
    !host.querySelector("[data-profile-skill]").checkVisibility() &&
    profileSection("equipment").open &&
    host.querySelector("[data-equipment-slot]").checkVisibility();
  profileSection("equipment").querySelector("summary").click();
  checks.profileEquipmentCollapsesAbilities =
    !profileSection("equipment").open &&
    !host.querySelector("[data-equipment-slot]").checkVisibility() &&
    !host.querySelector(".mwi-trial-profile-abilities").checkVisibility();
  checks.profileShrinesIndependent = profileSection("shrines").open && shrineTile.checkVisibility();
  profileSection("shrines").querySelector("summary").click();
  checks.profileShrinesCollapse = !profileSection("shrines").open && !shrineTile.checkVisibility();
  host.querySelector("[data-trial-display]").dispatchEvent(new Event("change", { bubbles: true }));
  checks.profileShrinesCollapseRetained = !profileSection("shrines").open;
  checks.profileCollapseSurvivesRender =
    !profileSection("overview").open && !profileSection("skills").open && !profileSection("equipment").open;
  for (const key of ["overview", "skills", "equipment", "shrines"])
    profileSection(key).querySelector("summary").click();
  checks.profileSectionsReopen =
    host.querySelector("[data-profile-skill]").checkVisibility() &&
    host.querySelector("[data-equipment-slot]").checkVisibility() &&
    host.querySelector(".mwi-trial-profile-abilities").checkVisibility();
  checks.profileCollapseNoRequestsOrWrites =
    profileFrames.length === profileRequestsBefore && JSON.stringify(saved()) === profileStoredBefore;
  checks.playerAllProjects = host.querySelectorAll("[data-trial-selected-member]").length === 6;
  checks.playerIncludesOtherNames = host
    .querySelector(".mwi-trial-player-history")
    .textContent.includes(members[102].name);
  checks.playerCompleteMemberTables = host.querySelectorAll('[data-role="trial-stats-table"] tbody tr').length === 12;
  checks.playerGroupsVertical =
    host.querySelector('[data-trial-group="player-skilling"]').getBoundingClientRect().bottom <=
    host.querySelector('[data-trial-group="player-combat"]').getBoundingClientRect().top;
  checks.playerColumnsHorizontal =
    new Set(
      [...host.querySelectorAll('[data-trial-group="player-skilling"] [data-trial-player-column]')].map((el) =>
        Math.round(el.getBoundingClientRect().top)
      )
    ).size === 1;
  checks.memberTablesUseOuterRail = [...host.querySelectorAll(".mwi-trial-table-scroll")].every((wrapper) => {
    const style = getComputedStyle(wrapper);
    wrapper.scrollLeft = 20;
    return style.overflowX === "visible" && style.overflowY === "visible" && wrapper.scrollLeft === 0;
  });
  checks.playerTablesNoVerticalLimit = [...host.querySelectorAll(".mwi-trial-table-scroll")].every(
    (el) => el.scrollHeight <= el.clientHeight + 1
  );
  checks.playerPanelContained = panel.scrollWidth <= panel.clientWidth;
  const profileBounds = host.querySelector(".mwi-trial-player-profile").getBoundingClientRect();
  const historyBounds = host.querySelector(".mwi-trial-player-history").getBoundingClientRect();
  checks.playerResponsiveLayout =
    host.clientWidth > 760 ? profileBounds.right <= historyBounds.left : profileBounds.bottom <= historyBounds.top;
  host.querySelector("[data-trial-player-back]").click();
  checks.unknownLevels = [...host.querySelectorAll('[data-trial-field="level"]')].every(
    (cell) => cell.textContent === "—"
  );
  const signups = Object.fromEntries(
    [101, 102].map((id) => [
      id,
      {
        signupWeekStartAt: guild.currentWeekStartAt,
        signedUpSkillingTrialHrid: milk,
        signedUpCombatTrialHrid: combats[0]
      }
    ])
  );
  send({
    type: "guild_characters_updated",
    guildSharableCharacterMap: members,
    guildCharacterMap: signups,
    guildTrialSignupLevelMap: { 101: { skillingTrialLevel: 143, combatLevel: 97.25 } }
  });
  const levelFor = (hrid) =>
    host.querySelector(
      `[data-trial-record='${JSON.stringify([guild.id, Date.parse(guild.currentWeekStartAt), hrid])}'] [data-trial-field="level"]`
    )?.textContent;
  checks.lateLevelsCaptured =
    levelFor(milk) === "143" &&
    levelFor(combats[0]) === "97.25" &&
    saved().filter((record) => record.memberLevels?.[101] != null).length === 2;
  checks.levelBeforeWork = [...host.querySelectorAll('[data-trial-group="skilling"] tbody tr')].every(
    (row) => row.querySelector('[data-trial-field="level"]').nextElementSibling?.dataset.trialField === "workDone"
  );
  send({
    type: "guild_trial_signup_updated",
    characterId: 101,
    ...signups[101],
    trialSignupLevels: { skillingTrialLevel: 180, combatLevel: 110 }
  });
  send(message);
  checks.savedLevelNotReplaced = levelFor(milk) === "143" && levelFor(combats[0]) === "97.25";
  const originalRecords = JSON.stringify(saved());
  send({ type: "guild_characters_updated", guildSharableCharacterMap: { 101: { name: "Renamed" } } });
  checks.absentMemberIcons = host.querySelectorAll(".mwi-trial-member-absent").length === 6;
  checks.originalMemberNames = [...host.querySelectorAll("tbody th")].every(
    (cell) => cell.textContent.trim() === members[101].name || cell.textContent.trim() === members[102].name
  );
  checks.absentMemberLabel = [...host.querySelectorAll(".mwi-trial-member-absent")].every(
    (icon) =>
      icon.dataset.explanation ===
        (new URLSearchParams(location.search).get("locale") === "en" ? "Has left the guild" : "已退出工会") &&
      !icon.hasAttribute("title") &&
      icon.getAttribute("aria-label") === icon.dataset.explanation &&
      icon.tabIndex === 0
  );
  checks.membershipDoesNotAlterRecords = JSON.stringify(saved()) === originalRecords;
  send({ type: "guild_updated", guild: { id: "other-guild" } });
  checks.otherGuildNotCompared = !host.querySelector(".mwi-trial-member-absent");
  send({ type: "guild_updated", guild });
  checks.unloadedRosterNotCompared = !host.querySelector(".mwi-trial-member-absent");
  send({ type: "guild_characters_updated", guildSharableCharacterMap: members });
  checks.returningMemberClearsIcon = !host.querySelector(".mwi-trial-member-absent");
  for (const [week, value] of [
    ["2026-09-07T00:00:00Z", 222.5],
    ["2026-08-31T00:00:00Z", 111.25]
  ]) {
    send({ type: "guild_updated", guild: { ...guild, currentWeekStartAt: week } });
    send({ ...message, guildTrialStatList: [{ trialHrid: milk, characterId: 101, workDone: value }] });
  }
  const choose = (role, value) => {
    const group = host.querySelector(`[data-role="${role}"]`);
    [...group.querySelectorAll("button")].find((button) => button.value === value).click();
  };
  choose("trial-week", "9");
  checks.weekSelection =
    host.querySelectorAll("[data-trial-record]").length === 1 &&
    host.querySelector('tbody [data-trial-field="workDone"]').textContent === "222.5";
  checks.missingSlots = host.querySelectorAll("[data-trial-empty]").length === 5;
  checks.directWeekChoices =
    host.querySelectorAll('[data-role="trial-week"] button').length === 3 && !host.querySelector("select");
  checks.weekFocus = document.activeElement === host.querySelector('[data-role="trial-week"] [aria-pressed="true"]');
  host.querySelector('[data-trial-mode="project"]').click();
  choose("trial-project", JSON.stringify(["skilling", milk]));
  checks.newestToOldest =
    [...host.querySelectorAll("[data-trial-week]")].map((el) => el.dataset.trialWeek).join(",") === "10,9,8";
  checks.timelineExactValues =
    [...host.querySelectorAll('[data-trial-week] tbody tr:first-child [data-trial-field="workDone"]')]
      .map((el) => el.textContent)
      .join(",") === "123456789.125,222.5,111.25";
  const nameCells = [...host.querySelectorAll("[data-trial-member]")];
  const highlighted = () => [...host.querySelectorAll(".mwi-trial-member-highlight")];
  checks.noMemberIdTooltip = !host.querySelector('tbody th[title^="ID "]');
  nameCells[0].dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.memberHoverAcrossWeeks =
    highlighted().length === 3 &&
    highlighted().every((row) => row.querySelector("th").textContent === members[101].name);
  nameCells[0].dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: nameCells[1] }));
  checks.memberHoverSwitch =
    highlighted().length === 1 && highlighted()[0].querySelector("th").textContent === members[102].name;
  nameCells[1].dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: host }));
  checks.memberHoverClears = highlighted().length === 0;
  nameCells[0].querySelector("button").focus();
  checks.memberFocusAcrossWeeks = highlighted().length === 3;
  host.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.memberFocusSurvivesPointerAway = highlighted().length === 3;
  nameCells[0].querySelector("button").blur();
  checks.memberBlurClears = highlighted().length === 0;
  checks.highlightDoesNotQuery = profileFrames.length === 1;
  nameCells[0].querySelector("button").click();
  checks.projectProfileCache = profileFrames.length === 1 && !nativeProfile.open;
  checks.playerEveryWeek =
    new Set([...host.querySelectorAll("[data-trial-player-column]")].map((el) => el.dataset.trialWeek)).size === 3 &&
    host.querySelectorAll("[data-trial-selected-member]").length === 8;
  const playerWeeks = [...host.querySelectorAll('[data-trial-group="player-skilling"] [data-trial-jump-week]')].map(
    (el) => el.dataset.trialJumpWeek
  );
  checks.playerWeeksNewestFirst = playerWeeks.join(",") === "10,10,10,10,9,8";
  const playerRail = host.querySelector("#mwi-trial-rail-player-skilling");
  host.querySelector('[data-trial-scroll="player-skilling"][data-step="1"]').click();
  checks.playerScrollsOlder = playerRail.scrollLeft > 0;
  const savedPlayerLeft = playerRail.scrollLeft;
  host.querySelector('[data-trial-sort="member"]').click();
  checks.playerSortPreservesScroll =
    host.querySelector("#mwi-trial-rail-player-skilling").scrollLeft === savedPlayerLeft;
  checks.playerSelectionSurvivesSort = host.querySelectorAll("[data-trial-selected-member]").length === 8;
  host.querySelector('[data-trial-sort="workDone"]').click();
  delete gameRoot.__reactContainer$trialAudit;
  host.querySelector("[data-trial-profile-refresh]").click();
  checks.profileUnavailableFeedback =
    profileFrames.length === 1 && Boolean(host.querySelector('[data-trial-profile-content] [role="status"]'));
  gameRoot.__reactContainer$trialAudit = { current: { child: { stateNode: profileController } } };
  host.querySelector("[data-trial-profile-refresh]").click();
  checks.profileRefreshOneQuery = profileFrames.length === 2 && !nativeProfile.open;
  host.querySelector("[data-trial-player-back]").click();
  const timeline = host.querySelector("#mwi-trial-rail-timeline");
  const beforeScroll = timeline.scrollLeft;
  host.querySelector('[data-trial-scroll="timeline"][data-step="1"]').click();
  checks.scrollTowardOlder = timeline.scrollWidth <= timeline.clientWidth || timeline.scrollLeft > beforeScroll;
  checks.keyboardFocusableScroller = timeline.tabIndex === 0;
  const gestureSelection = () => host.querySelector('[data-trial-choice][aria-pressed="true"]')?.value;
  const wheelAt = (element, dx, dy = 0) => {
    const event = new WheelEvent("wheel", { deltaX: dx, deltaY: dy, bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    return event.defaultPrevented;
  };
  for (const viewMode of ["week", "project"]) {
    host.querySelector(`[data-trial-mode="${viewMode}"]`).click();
    const previousSelection = gestureSelection();
    host.querySelector(`[data-trial-choice="${viewMode}"]`).click();
    const options = [...host.querySelectorAll(`[data-trial-choice="${viewMode}"]`)].map((el) => el.value);
    const railSelector = viewMode === "week" ? ".mwi-trial-rail" : "#mwi-trial-rail-timeline";
    const getRail = () => host.querySelector(railSelector);
    await new Promise((resolve) => {
      setTimeout(resolve, 260);
    });
    let rail = getRail();
    rail.scrollLeft = 0;
    const overflow = rail.scrollWidth > rail.clientWidth + 2;
    if (overflow) {
      wheelAt(rail, 130);
      rail.scrollLeft = rail.scrollWidth;
      wheelAt(rail, 130);
      checks[`${viewMode}ArrivalDoesNotSwitch`] = gestureSelection() === options[0];
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 260);
    });
    rail.scrollLeft = rail.scrollWidth;
    checks[`${viewMode}VerticalWheelUnchanged`] = !wheelAt(rail, 0, 150) && gestureSelection() === options[0];
    await new Promise((resolve) => {
      setTimeout(resolve, 260);
    });
    wheelAt(rail, 40);
    checks[`${viewMode}SmallEdgeWheelUnchanged`] = gestureSelection() === options[0];
    wheelAt(rail, 70);
    checks[`${viewMode}EdgeWheelNext`] = gestureSelection() === options[1];
    rail = getRail();
    rail.scrollLeft = rail.scrollWidth;
    wheelAt(rail, 200);
    checks[`${viewMode}InertiaDoesNotRepeat`] = gestureSelection() === options[1];
    await new Promise((resolve) => {
      setTimeout(resolve, 260);
    });
    rail.scrollLeft = 0;
    wheelAt(rail, -120);
    checks[`${viewMode}EdgeWheelPrevious`] = gestureSelection() === options[0];
    await new Promise((resolve) => {
      setTimeout(resolve, 260);
    });
    rail = getRail();
    rail.scrollLeft = 0;
    checks[`${viewMode}EdgeWheelNoWrap`] = !wheelAt(rail, -120) && gestureSelection() === options[0];
    choose(`trial-${viewMode}`, previousSelection);
  }
  host.querySelector('[data-trial-mode="project"]').click();

  host.querySelector("[data-trial-member]").dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  choose("trial-project", JSON.stringify(["combat", combats[0]]));
  checks.memberHighlightClearsOnProjectSwitch = highlighted().length === 0;
  checks.projectGameOrder =
    [...host.querySelectorAll('[data-trial-choice="project"]')]
      .slice(0, 4)
      .map((el) => JSON.parse(el.value)[1])
      .join(",") === skills.join(",");
  const projectRow = (kind) => host.querySelector(`[data-trial-project-kind="${kind}"]`);
  checks.projectCategoryRows = ["skilling", "combat"].every((kind) =>
    [...projectRow(kind).querySelectorAll("button")].every((button) => JSON.parse(button.value)[0] === kind)
  );
  checks.projectCombatSeparateRow =
    projectRow("combat").getBoundingClientRect().top >= projectRow("skilling").getBoundingClientRect().bottom;
  checks.projectRowsContained = ["skilling", "combat"].every(
    (kind) => projectRow(kind).clientWidth <= host.clientWidth
  );
  const lastSkill = projectRow("skilling").querySelector("button:last-child");
  const firstCombat = projectRow("combat").querySelector("button").value;
  lastSkill.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  checks.projectKeyboardAcrossRows =
    host.querySelector('[data-trial-choice="project"][aria-pressed="true"]').value === firstCombat;
  const combatScrollBefore = projectRow("combat").scrollLeft;
  projectRow("skilling").scrollLeft = projectRow("skilling").scrollWidth;
  checks.projectRowsScrollIndependently = projectRow("combat").scrollLeft === combatScrollBefore;
  checks.directProjectChoices =
    host.querySelectorAll('[data-role="trial-project"] button').length === 6 && !host.querySelector("select");
  checks.projectSwitch =
    host.querySelectorAll("[data-trial-week]").length === 1 && host.querySelectorAll("thead th").length === 5;
  checks.switchResetsScroll = host.querySelector("#mwi-trial-rail-timeline").scrollLeft === 0;
  const before = JSON.stringify(saved());
  host.querySelector('[data-trial-mode="week"]').click();
  checks.weekPreserved = host.querySelector('[data-role="trial-week"] [aria-pressed="true"]').value === "9";
  choose("trial-week", "10");
  host.querySelector("[data-trial-jump-project]").click();
  checks.weekTitleToProject =
    host.querySelector('[data-role="trial-project"] [aria-pressed="true"]').value ===
    JSON.stringify(["skilling", milk]);
  host.querySelector('[data-trial-jump-week="9"]').click();
  checks.projectTitleToWeek = host.querySelector('[data-role="trial-week"] [aria-pressed="true"]').value === "9";
  host.querySelector("[data-trial-profile]").click();
  host.querySelector('[data-trial-jump-week="10"]').click();
  checks.playerWeekJumpAllProjects = host.querySelectorAll("[data-trial-record]").length === 6;
  host.querySelector("[data-trial-profile]").click();
  host.querySelector("[data-trial-jump-project]").click();
  checks.playerProjectJumpAllWeeks = host.querySelectorAll("[data-trial-week]").length === 3;
  deferProfile = true;
  host.querySelector("[data-trial-profile]").click();
  host.querySelector("[data-trial-profile-refresh]").click();
  host.querySelector("[data-trial-player-back]").click();
  host.querySelectorAll("[data-trial-profile]")[1].click();
  checks.profileJoiningTimeAvailableWhileLoading = Boolean(host.querySelector("[data-trial-profile-joined-at]"));
  checks.playerOverviewAvailableWhileLoading =
    overviewRows().length === 15 &&
    overviewCounts().some((value) => Number(value) > 0) &&
    overviewValues().filter((value) => value === "0.00×").length === 6;
  checks.playerLoadingKeepsHistory =
    host.querySelectorAll("[data-trial-selected-member]").length === 6 && !nativeProfile.open;
  profileReplies[0]();
  checks.lateProfileDoesNotReplacePlayer =
    host.querySelector("[data-trial-player-title]").textContent.includes(members[102].name) &&
    !host.querySelector("[data-trial-profile-content]").textContent.includes("1800") &&
    !nativeProfile.open;
  profileReplies[1]();
  checks.secondProfileInline =
    host.querySelector("[data-trial-profile-content]").textContent.includes("1800") && !nativeProfile.open;
  deferProfile = false;
  host.querySelector("[data-trial-player-back]").click();
  host.querySelector('[data-trial-mode="week"]').click();
  choose("trial-week", "10");
  const framesBeforeSort = profileFrames.length;
  const table = (kind, index = 0) => host.querySelectorAll(`[data-trial-group="${kind}"] table`)[index];
  const values = (kind, field, index = 0) =>
    [...table(kind, index).querySelectorAll(`[data-trial-field="${field}"]`)].map((cell) => cell.textContent).join(",");
  const clickSort = (kind, field, index = 0) =>
    table(kind, index).querySelector(`[data-trial-sort="${field}"]`).click();
  checks.allSortHeaders = [...host.querySelectorAll('[data-role="trial-stats-table"]')].every(
    (table) =>
      table.querySelectorAll("thead button[data-trial-sort]").length === table.querySelectorAll("thead th").length
  );
  clickSort("skilling", "workDone");
  checks.workAscending = values("skilling", "workDone") === "0,123456789.125";
  checks.independentTableSort = values("skilling", "workDone", 1) === "123456789.125,0";
  checks.sortFocusRetained = document.activeElement === table("skilling").querySelector('[data-trial-sort="workDone"]');
  checks.sortDirectionAccessible =
    table("skilling").querySelector('[data-trial-sort="workDone"]').closest("th").getAttribute("aria-sort") ===
    "ascending";
  clickSort("skilling", "workDone");
  checks.workDescendingToggle = values("skilling", "workDone") === "123456789.125,0";
  for (const field of ["damageDealt", "healingDone", "premitigatedDamageTaken"]) {
    clickSort("combat", field);
    const descending = [...table("combat").querySelectorAll(`[data-trial-field="${field}"]`)].map((cell) =>
      Number(cell.textContent)
    );
    clickSort("combat", field);
    const ascending = [...table("combat").querySelectorAll(`[data-trial-field="${field}"]`)].map((cell) =>
      Number(cell.textContent)
    );
    checks[`sort_${field}`] =
      descending[0] > descending[1] && ascending.join(",") === [...descending].reverse().join(",");
  }
  clickSort("combat", "level", 1);
  checks.levelUnknownLastDescending = values("combat", "level", 1) === "97.25,—";
  clickSort("combat", "level", 1);
  checks.levelUnknownLastAscending = values("combat", "level", 1) === "97.25,—";
  clickSort("skilling", "member");
  const ascendingNames = [...table("skilling").querySelectorAll("[data-trial-profile]")].map((el) => el.textContent);
  clickSort("skilling", "member");
  checks.memberSortToggle =
    [...table("skilling").querySelectorAll("[data-trial-profile]")].map((el) => el.textContent).join(",") ===
    ascendingNames.reverse().join(",");
  checks.sortNoProfileQueries = profileFrames.length === framesBeforeSort;
  host.querySelector('[data-trial-mode="project"]').click();
  const sortedName = host.querySelector("[data-trial-member] [data-trial-profile]");
  sortedName.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.sortedMemberStillHighlights = host.querySelectorAll(".mwi-trial-member-highlight").length === 3;
  sortedName.click();
  const playerSort = () => host.querySelector('[data-trial-sort="workDone"]');
  playerSort().click();
  const playerValues = () =>
    [...playerSort().closest("table").querySelectorAll('[data-trial-field="workDone"]')].map((cell) =>
      Number(cell.textContent)
    );
  const firstPlayerOrder = playerValues();
  playerSort().click();
  checks.playerSortToggle =
    playerValues().join(",") === [...firstPlayerOrder].reverse().join(",") &&
    firstPlayerOrder[0] !== firstPlayerOrder[1];
  checks.sortedPlayerKeepsAllWeeks =
    new Set([...host.querySelectorAll("[data-trial-player-column]")].map((el) => el.dataset.trialWeek)).size === 3;
  host.querySelector("[data-trial-profile]").closest("table").querySelectorAll("[data-trial-profile]")[1].click();
  checks.playerSwitchKeepsReturnRoute = Boolean(host.querySelector("[data-trial-player-back]"));
  host.querySelector("[data-trial-player-back]").click();
  checks.playerSwitchReturnsToList = Boolean(host.querySelector('[data-trial-mode="project"][aria-pressed="true"]'));
  host.querySelector('[data-trial-mode="week"]').click();
  choose("trial-week", "10");
  checks.sortKeepsAllRows = host.querySelectorAll('[data-role="trial-stats-table"] tbody tr').length === 12;
  const requestsBeforePlayerMode = profileFrames.length;
  host.querySelector('[data-trial-mode="player"]').click();
  checks.playerModeNoBackgroundQuery = profileFrames.length === requestsBeforePlayerMode;
  choose("trial-player", JSON.stringify(["id", "101"]));
  checks.playerChoiceOpensHistory =
    host.querySelectorAll("[data-trial-selected-member]").length === 8 &&
    host.querySelector('[data-trial-mode="player"]').getAttribute("aria-pressed") === "true";
  checks.playerChoiceActive =
    host.querySelector('[data-trial-choice="player"][aria-pressed="true"]').value === JSON.stringify(["id", "101"]);
  checks.playerPickerCollapsesAfterSelection =
    !host.querySelector(".mwi-trial-player-picker").open &&
    document.activeElement === host.querySelector("[data-trial-player-title]");
  host.querySelector(".mwi-trial-player-picker").open = true;
  host.querySelector(".mwi-trial-player-picker").dispatchEvent(new Event("toggle"));
  const framesBeforeKeyboard = profileFrames.length;
  host
    .querySelector('[data-trial-choice="player"][aria-pressed="true"]')
    .dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
  checks.playerKeyboardSelection =
    document.activeElement === host.querySelector('[data-trial-choice="player"]') &&
    profileFrames.length === framesBeforeKeyboard;
  choose("trial-player", JSON.stringify(["id", "102"]));
  checks.playerChoiceSwitchesHistory =
    host.querySelector("[data-trial-player-title]").textContent.includes(members[102].name) &&
    host.querySelectorAll("[data-trial-selected-member]").length === 6;
  host.querySelector('[data-trial-mode="week"]').click();
  checks.playerModeReturnsToWeek =
    !host.querySelector("[data-trial-player-title]") && host.querySelectorAll("[data-trial-record]").length === 6;
  host.querySelector('[data-trial-mode="player"]').click();
  const returnRankingRail = host.querySelector("#mwi-trial-rail-player-rankings");
  returnRankingRail.scrollLeft = returnRankingRail.scrollWidth;
  const rankingScrollBefore = returnRankingRail.scrollLeft;
  const rankingButton = host.querySelector('[data-trial-ranking-column="all"] [data-trial-ranking-player]');
  const rankingKey = rankingButton.dataset.trialRankingPlayer;
  rankingButton.click();
  checks.rankingOpensPlayerDetails =
    Boolean(host.querySelector("[data-trial-player-title]")) && !host.querySelector(".mwi-trial-rankings");
  host.querySelector("[data-trial-player-back]").click();
  checks.rankingReturnsWithFocus =
    Boolean(host.querySelector(".mwi-trial-rankings")) &&
    document.activeElement?.dataset.trialRankingPlayer === rankingKey &&
    document.activeElement?.closest("[data-trial-ranking-column]").dataset.trialRankingColumn === "all";
  checks.rankingReturnsWithScroll =
    host.querySelector("#mwi-trial-rail-player-rankings").scrollLeft === rankingScrollBefore;
  const screenshotStoredBefore = JSON.stringify(saved());
  const screenshotFramesBefore = profileFrames.length;
  const screenshotToggle = () => host.querySelector("[data-trial-screenshot-mode]");
  const screenshotHasNames = () => {
    const text =
      host.textContent +
      [...host.querySelectorAll("[title], [aria-label]")]
        .map((el) => `${el.title || ""} ${el.getAttribute("aria-label") || ""}`)
        .join(" ");
    return Object.values(members).some((member) => text.includes(member.name));
  };
  const rankingValues = () =>
    [...host.querySelectorAll("[data-trial-ranking-value], [data-trial-ranking-samples]")]
      .map((el) => el.textContent)
      .join("|");
  const screenshotScores = rankingValues();
  checks.screenshotModeDefaultOff = screenshotToggle().getAttribute("aria-pressed") === "false";
  setPlayerSearch(members[101].name);
  screenshotToggle().click();
  checks.screenshotClearsNameSearch = searchInput().value === "";
  const anonymousButton = [...host.querySelectorAll("[data-trial-ranking-player]")].find(
    (el) => el.dataset.trialRankingPlayer === rankingKey
  );
  const anonymousLabel = anonymousButton.textContent;
  checks.screenshotRankingsAnonymous =
    !screenshotHasNames() &&
    [...host.querySelectorAll("[data-trial-ranking-player]")]
      .filter((el) => el.dataset.trialRankingPlayer === rankingKey)
      .every((el) => el.textContent === anonymousLabel);
  checks.screenshotCosmeticsHidden = !host.querySelector(".mwi-trial-name-icon,[data-name]");
  checks.screenshotScoresUnchanged = rankingValues() === screenshotScores;
  checks.screenshotToggleNoQueries = profileFrames.length === screenshotFramesBefore;
  checks.screenshotToggleFocus = document.activeElement === screenshotToggle();
  setPlayerSearch(anonymousLabel);
  checks.screenshotSearchByAlias = searchResults().some((button) => button.value === rankingKey);
  setPlayerSearch(members[101].name);
  checks.screenshotSearchExcludesRealNames = searchResults().length === 0;
  setPlayerSearch("");
  anonymousButton.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  checks.screenshotHighlightIdentity =
    [...host.querySelectorAll(".mwi-trial-member-highlight")].length ===
      host.querySelectorAll(`[data-trial-ranking-row="${CSS.escape(rankingKey)}"]`).length &&
    [...host.querySelectorAll(".mwi-trial-member-highlight")].every((el) => el.dataset.trialRankingRow === rankingKey);
  anonymousButton.click();
  checks.screenshotPlayerDetailsAnonymous =
    !screenshotHasNames() &&
    host.querySelector("[data-trial-player-title]").textContent.includes(anonymousLabel) &&
    !host.querySelector(".mwi-trial-raw, [data-trial-profile-tooltip]");
  screenshotToggle().click();
  checks.screenshotDetailsRestored = screenshotHasNames() && Boolean(host.querySelector(".mwi-trial-raw"));
  screenshotToggle().click();
  checks.screenshotReenabledStable = host
    .querySelector("[data-trial-player-title]")
    .textContent.includes(anonymousLabel);
  const checkImageSnapshot = (view) => {
    const before = host.innerHTML;
    const image = window.MwiGuildTrialScreenshot.snapshot(host, document, window);
    const parsed = new DOMParser().parseFromString(image.svg, "image/svg+xml");
    checks[`imageComplete_${view}`] =
      parsed.querySelectorAll("tbody tr").length === host.querySelectorAll("tbody tr").length &&
      [...parsed.querySelectorAll("tbody tr")].map((row) => row.textContent).join("|") ===
        [...host.querySelectorAll("tbody tr")].map((row) => row.textContent).join("|");
    checks[`imageGridColumns_${view}`] = [...parsed.querySelectorAll(".mwi-trial-columns")].every((grid) => {
      const expected = grid.classList.contains("mwi-trial-timeline")
        ? Math.min(5, grid.children.length)
        : grid.dataset.kind === "rankings"
          ? grid.children.length
          : grid.dataset.kind === "combat"
            ? 2
            : 4;
      return grid.style.gridTemplateColumns.trim().split(/\s+/).length === expected;
    });
    checks[`imageAnonymous_${view}`] = !Object.values(members).some((member) =>
      parsed.documentElement.textContent.includes(member.name)
    );
    checks[`imageProfileLabels_${view}`] = [...host.querySelectorAll(".mwi-trial-equipment-slot[aria-label]")].every(
      (slot) =>
        [...parsed.querySelectorAll(".mwi-trial-equipment-slot[aria-label]")].some(
          (copy) => copy.getAttribute("aria-label") === slot.getAttribute("aria-label")
        )
    );
    checks[`imagePreservesIcons_${view}`] =
      parsed.querySelectorAll(".mwi-trial-project-icon,.mwi-trial-profile-icon").length > 0 ||
      host.querySelectorAll(".mwi-trial-project-icon,.mwi-trial-profile-icon").length === 0;
    checks[`imageNoControls_${view}`] = !parsed.querySelector(
      "[data-trial-image],.mwi-trial-raw,.mwi-trial-display-settings"
    );
    checks[`imageNoSideEffects_${view}`] =
      host.innerHTML === before && !document.querySelector("[data-trial-screenshot-stage]");
  };
  checkImageSnapshot("player-detail");
  for (const view of ["week", "project"]) {
    host.querySelector(`[data-trial-mode="${view}"]`).click();
    checkImageSnapshot(view);
    if (view === "project") {
      const sample = host.cloneNode(true);
      host.parentElement.appendChild(sample);
      try {
        const timeline = sample.querySelector(".mwi-trial-timeline");
        while (timeline.children.length < 7) timeline.appendChild(timeline.firstElementChild.cloneNode(true));
        [...timeline.children].forEach((column, index) => (column.dataset.imagePeriod = String(index)));
        const image = window.MwiGuildTrialScreenshot.snapshot(sample, document, window);
        const parsed = new DOMParser().parseFromString(image.svg, "image/svg+xml");
        checks.imageLatestFiveOnly =
          [...parsed.querySelectorAll("[data-image-period]")].map((column) => column.dataset.imagePeriod).join(",") ===
            "0,1,2,3,4" && timeline.children.length === 7;
        checks.imageFivePeriodsOneRow =
          parsed.querySelector(".mwi-trial-timeline").style.gridTemplateColumns.trim().split(/\s+/).length === 5;
      } finally {
        sample.remove();
      }
    }
    checks[`screenshotAnonymous_${view}`] =
      !screenshotHasNames() &&
      !host.querySelector(".mwi-trial-raw") &&
      [...host.querySelectorAll("[data-trial-profile]")]
        .filter((el) => JSON.parse(el.dataset.trialIdentity).id === JSON.parse(rankingKey)[1])
        .every((el) => el.textContent === anonymousLabel);
  }
  host.querySelector('[data-trial-mode="player"]').click();
  checkImageSnapshot("rankings");
  // Exercise a long table beyond the viewport without changing stored fixture records.
  const longHost = host.cloneNode(true);
  host.parentElement.appendChild(longHost);
  try {
    const body = longHost.querySelector("tbody");
    for (let index = 0; index < 80; index++) body.appendChild(body.firstElementChild.cloneNode(true));
    const row = body.lastElementChild;
    row.querySelector("th,td").textContent = "PNG-END-ROW";
    const fixtureIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    fixtureIcon.setAttribute("width", "20");
    fixtureIcon.setAttribute("height", "20");
    fixtureIcon.innerHTML = '<use href="/assets/skills_sprite.svg#milking" width="20" height="20"/>';
    longHost.appendChild(fixtureIcon);
    const snapshot = window.MwiGuildTrialScreenshot.snapshot(longHost, document, window);
    const embedded = await window.MwiGuildTrialScreenshot.embedSprites(snapshot.svg, window);
    const embeddedDoc = new DOMParser().parseFromString(embedded, "image/svg+xml");
    checks.imageIconsSelfContained =
      [...embeddedDoc.querySelectorAll("use")].every((use) => {
        const href = use.getAttribute("href");
        return href?.startsWith("#") && Boolean(embeddedDoc.getElementById(href.slice(1)));
      }) && Boolean(embeddedDoc.querySelector('path[fill="#f49b24"]'));
    const blob = await window.MwiGuildTrialScreenshot.renderPng(longHost, { document, pageWindow: window });
    const bitmap = await createImageBitmap(blob);
    checks.imageLongPng =
      blob.type === "image/png" &&
      blob.size > 10000 &&
      snapshot.height > window.innerHeight &&
      bitmap.width === snapshot.pixelWidth &&
      bitmap.height === snapshot.pixelHeight &&
      snapshot.svg.includes("PNG-END-ROW");
    bitmap.close();
  } finally {
    longHost.remove();
  }
  checks.screenshotSurvivesViewSwitch =
    screenshotToggle().getAttribute("aria-pressed") === "true" && !screenshotHasNames();
  screenshotToggle().click();
  checks.screenshotNamesRestored = screenshotHasNames() && rankingValues() === screenshotScores;
  checks.screenshotStorageUnchanged = JSON.stringify(saved()) === screenshotStoredBefore;
  const beforePlayerTabReturns = JSON.stringify(saved());
  for (const source of ["week", "project", "ranking", "picker"]) {
    host.querySelector(`[data-trial-mode="${source === "week" || source === "project" ? source : "player"}"]`).click();
    const entry =
      source === "ranking"
        ? host.querySelector("[data-trial-ranking-player]")
        : source === "picker"
          ? host.querySelector('[data-trial-choice="player"]')
          : host.querySelector("[data-trial-profile]");
    entry.click();
    checks[`playerTabReturnFrom_${source}`] = Boolean(host.querySelector("[data-trial-player-title]"));
    deferProfile = true;
    host.querySelector("[data-trial-profile-refresh]").click();
    const requestsBeforeReturn = profileFrames.length;
    host.querySelector('[data-trial-mode="player"]').click();
    const playerOverviewVisible = () =>
      !host.querySelector("[data-trial-player-title], [data-trial-profile-content]") &&
      Boolean(host.querySelector(".mwi-trial-rankings")) &&
      host.querySelector(".mwi-trial-player-picker").open &&
      !host.querySelector('[data-trial-choice="player"][aria-pressed="true"]') &&
      document.activeElement === host.querySelector('[data-trial-mode="player"][aria-pressed="true"]');
    checks[`playerTabReturnFrom_${source}`] &&= playerOverviewVisible();
    profileReplies.at(-1)();
    deferProfile = false;
    checks[`playerTabIgnoresLateReply_${source}`] = playerOverviewVisible();
    host.querySelector('[data-trial-mode="player"]').click();
    checks[`playerTabRepeatStable_${source}`] =
      playerOverviewVisible() && profileFrames.length === requestsBeforeReturn;
  }
  checks.playerTabReturnReadOnly = JSON.stringify(saved()) === beforePlayerTabReturns;
  host.querySelector('[data-trial-mode="week"]').click();
  const displayFrames = profileFrames.length;
  const displayTable = () =>
    host.querySelector('.mwi-trial-columns[data-kind="skilling"] [data-role="trial-stats-table"]');
  const setDisplay = (field, checked) => {
    const input = host.querySelector(`[data-trial-display="${field}"]`);
    input.checked = checked;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const milkOverview = () =>
    displayTable().closest("[data-trial-record]").querySelector('[data-trial-overview="workDone"]');
  checks.workOverviewTotal =
    milkOverview().querySelector('[data-trial-aggregate="total"]').textContent === "123456789.13";
  checks.workOverviewAverage =
    milkOverview().querySelector('[data-trial-aggregate="average"]').textContent === "123456789.13";
  checks.workOverviewMedian =
    milkOverview().querySelector('[data-trial-aggregate="median"]').textContent === "61728394.56";
  checks.overviewBeforeTable =
    milkOverview().getBoundingClientRect().bottom <= displayTable().getBoundingClientRect().top;
  const tableFitsContents = (table) =>
    [...table.rows[0].cells].every((header, index) => {
      const needed = Math.max(
        ...[...table.rows].map((row) => {
          const cell = row.cells[index];
          const range = document.createRange();
          range.selectNodeContents(cell);
          const style = getComputedStyle(cell);
          return range.getBoundingClientRect().width + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        })
      );
      return header.getBoundingClientRect().width <= needed + 2;
    });
  for (const view of ["week", "project", "player"]) {
    host.querySelector(`[data-trial-mode="${view}"]`).click();
    if (view === "player") choose("trial-player", JSON.stringify(["id", "101"]));
    let nameOnlyWidth = 0;
    for (let mask = 0; mask < 16; mask++) {
      ["level", "workDone", "workShare", "workMultiple"].forEach((field, bit) =>
        setDisplay(field, Boolean(mask & (1 << bit)))
      );
      const current = displayTable();
      const columnWidth = current.closest(".mwi-trial-column").getBoundingClientRect().width;
      if (mask === 0) nameOnlyWidth = columnWidth;
      if (mask === 15)
        checks[`displayAdaptiveWidth_${view}`] =
          columnWidth > nameOnlyWidth && current.scrollWidth <= current.parentElement.clientWidth + 1;
      checks[`compactColumns_${view}_${mask}`] = tableFitsContents(current);
      const fields = [...current.querySelectorAll("thead [data-trial-sort]")].map((el) => el.dataset.trialSort);
      const expected = [
        "member",
        ...["level", "workDone", "workShare", "workMultiple"].filter((field, bit) => mask & (1 << bit))
      ];
      checks[`displayColumns_${view}_${mask}`] =
        fields.join() === expected.join() &&
        current.querySelectorAll("tbody tr").length === 2 &&
        panel.scrollWidth <= panel.clientWidth;
      if (mask === 8) {
        const multiples = [...current.querySelectorAll('[data-trial-field="workMultiple"]')].map(
          (el) => el.textContent
        );
        checks[`displayMultiples_${view}`] = [...multiples].sort().join() === "0.00×,1.00×";
        current.querySelector('[data-trial-sort="workMultiple"]').click();
        checks[`multipleSort_${view}`] =
          [...displayTable().querySelectorAll('[data-trial-field="workMultiple"]')]
            .map((el) => el.textContent)
            .join() === [...multiples].reverse().join();
      }
      if (mask === 4) {
        const shares = [...current.querySelectorAll('[data-trial-field="workShare"]')].map((el) => el.textContent);
        checks[`displayShares_${view}`] = [...shares].sort().join() === "0.00%,100.00%";
        current.querySelector('[data-trial-sort="workShare"]').click();
        checks[`shareSort_${view}`] =
          [...displayTable().querySelectorAll('[data-trial-field="workShare"]')].map((el) => el.textContent).join() ===
          [...shares].reverse().join();
      }
    }
    for (let summaryMask = 0; summaryMask < 4; summaryMask++) {
      for (const aggregate of ["total", "average", "median"]) {
        setDisplay(`level_${aggregate}`, Boolean(summaryMask & 1));
        setDisplay(`workDone_${aggregate}`, Boolean(summaryMask & 2));
      }
      const record = displayTable().closest("[data-trial-record]");
      checks[`summaryToggle_${view}_${summaryMask}`] =
        Boolean(record.querySelector('[data-trial-overview="level"]')) === Boolean(summaryMask & 1) &&
        Boolean(record.querySelector('[data-trial-overview="workDone"]')) === Boolean(summaryMask & 2) &&
        displayTable().querySelectorAll("tbody tr").length === 2 &&
        (summaryMask !== 0 || !record.querySelector('[data-role="trial-overview"]'));
    }
  }
  for (const view of ["week", "project", "player"]) {
    host.querySelector('[data-trial-mode="week"]').click();
    if (view === "project") host.querySelector('[data-trial-group="combat"] [data-trial-jump-project]').click();
    if (view === "player") host.querySelector('[data-trial-group="combat"] [data-trial-profile]').click();
    const combatTable = () =>
      [...host.querySelectorAll('[data-role="trial-stats-table"]')].find((table) =>
        table.querySelector('[data-trial-sort="damageDealt"]')
      );
    for (let mask = 0; mask < 4; mask++) {
      for (const field of ["damageDealt", "healingDone", "premitigatedDamageTaken"]) {
        setDisplay(`${field}Share`, Boolean(mask & 1));
        setDisplay(`${field}Multiple`, Boolean(mask & 2));
      }
      const table = combatTable();
      checks[`combatColumns_${view}_${mask}`] = ["damageDealt", "healingDone", "premitigatedDamageTaken"].every(
        (field) =>
          Boolean(table.querySelector(`[data-trial-sort="${field}Share"]`)) === Boolean(mask & 1) &&
          Boolean(table.querySelector(`[data-trial-sort="${field}Multiple"]`)) === Boolean(mask & 2)
      );
      if (mask === 3) {
        const rows = [...table.querySelectorAll("tbody tr")];
        checks[`combatRatios_${view}`] = ["damageDealt", "healingDone", "premitigatedDamageTaken"].every((field) => {
          const values = rows.map((row) => Number(row.querySelector(`[data-trial-field="${field}"]`).textContent));
          const total = values.reduce((a, b) => a + b, 0);
          return rows.every(
            (row, index) =>
              row.querySelector(`[data-trial-field="${field}Share"]`).textContent ===
                (total ? `${((values[index] / total) * 100).toFixed(2)}%` : "—") &&
              row.querySelector(`[data-trial-field="${field}Multiple"]`).textContent ===
                (total ? `${(values[index] / (total / values.filter((value) => value > 0).length)).toFixed(2)}×` : "—")
          );
        });
        table.querySelector('[data-trial-sort="damageDealtShare"]').click();
        checks[`combatSort_${view}`] = combatTable()
          .querySelector('[data-trial-sort="damageDealtShare"]')
          .closest("th")
          .hasAttribute("aria-sort");
        const image = window.MwiGuildTrialScreenshot.snapshot(host, document, window);
        checks[`combatImage_${view}`] =
          image.svg.includes('data-trial-field="damageDealtShare"') &&
          image.svg.includes('data-trial-field="healingDoneMultiple"') &&
          image.svg.includes('data-trial-field="premitigatedDamageTakenMultiple"');
      }
    }
  }
  for (const field of ["damageDealt", "healingDone", "premitigatedDamageTaken"]) {
    setDisplay(`${field}Share`, false);
    setDisplay(`${field}Multiple`, false);
  }
  host.querySelector('[data-trial-mode="player"]').click();
  choose("trial-player", JSON.stringify(["id", "101"]));
  checks.recordRawDisclosureRemoved = !displayTable().closest("[data-trial-record]").querySelector("[data-trial-raw]");
  checks.displaySettingsRemainOpen = host.querySelector(".mwi-trial-display-settings").open;
  checks.displayNoProfileQueries = profileFrames.length === displayFrames;
  const savedDisplay = JSON.parse(
    localStorage.getItem(`mwi-guild-trial-display-v1:mwi-guild-building-planner-v1:${location.hostname}:default`)
  );
  checks.displaySettingsPersist =
    savedDisplay.level === true &&
    savedDisplay.workDone === true &&
    savedDisplay.workShare === true &&
    savedDisplay.workMultiple === true &&
    ["level", "workDone"].every((field) =>
      ["total", "average", "median"].every((aggregate) => savedDisplay[`${field}_${aggregate}`] === true)
    );
  // Every column and aggregate is independently configurable in each view.
  for (const view of ["week", "project", "player"]) {
    host.querySelector('[data-trial-mode="week"]').click();
    if (view === "project") host.querySelector('[data-trial-group="combat"] [data-trial-jump-project]').click();
    if (view === "player") host.querySelector('[data-trial-group="combat"] [data-trial-profile]').click();
    host.querySelector('[data-trial-display-preset="all"]').click();
    const table = () => host.querySelector('.mwi-trial-columns[data-kind="combat"] [data-role="trial-stats-table"]');
    const fields = [...table().querySelectorAll("thead [data-trial-sort]")].map((el) => el.dataset.trialSort);
    const rowCount = table().querySelectorAll("tbody tr").length;
    for (const field of fields) {
      setDisplay(field, false);
      const current = table();
      checks[`independentColumn_${view}_${field}`] =
        !current.querySelector(`[data-trial-sort="${field}"]`) &&
        current.querySelectorAll("thead th").length === fields.length - 1 &&
        current.querySelectorAll("tbody tr").length === rowCount;
      checks[`columnFocus_${view}_${field}`] =
        document.activeElement === host.querySelector(`[data-trial-display="${field}"]`);
      setDisplay(field, true);
    }
    for (const aggregate of ["total", "average", "median"]) {
      setDisplay(`level_${aggregate}`, false);
      const overview = table().closest("[data-trial-record]").querySelector('[data-trial-overview="level"]');
      checks[`independentAggregate_${view}_${aggregate}`] =
        !overview.querySelector(`[data-trial-aggregate="${aggregate}"]`) &&
        overview.querySelectorAll("dd").length === 2;
      setDisplay(`level_${aggregate}`, true);
    }
    table().querySelector('[data-trial-sort="healingDone"]').click();
    setDisplay("healingDone", false);
    checks[`hiddenSortCleared_${view}`] = !table().querySelector(
      'th[aria-sort="ascending"],th[aria-sort="descending"]'
    );
    setDisplay("healingDone", true);
    checks[`restoredSortCleared_${view}`] = !table().querySelector(
      'th[aria-sort="ascending"],th[aria-sort="descending"]'
    );
    for (const field of fields) setDisplay(field, false);
    checks[`allColumnsHidden_${view}`] = !table() && Boolean(host.querySelector(".mwi-trial-columns-empty"));
    host.querySelector('[data-trial-display-preset="default"]').click();
    checks[`restoreColumnPreset_${view}`] =
      table().querySelectorAll("thead th").length === 5 &&
      document.activeElement.dataset.trialDisplayPreset === "default";
  }
  host.querySelector('[data-trial-mode="week"]').click();
  checks.viewReadOnly = JSON.stringify(saved()) === before;
  // Late native roster data must enrich existing captures, never manual imports.
  const beforeRosterFrames = profileFrames.length;
  const lateMemberId = "999";
  send({
    type: "guild_characters_updated",
    guildSharableCharacterMap: { ...members, [lateMemberId]: { name: "从未参加的成员" } },
    guildCharacterMap: {
      101: { joinTime: "2026-08-01T00:00:00Z" },
      102: { joinTime: "2026-08-01T00:00:00Z" },
      [lateMemberId]: { joinTime: "2026-08-01T00:00:00Z" }
    }
  });
  checks.lateMembershipSaved = saved()
    .filter((record) => record.schemaVersion === 1)
    .every((record) => record.membershipEvidence?.some((entry) => entry.characterId === lateMemberId));
  checks.manualMembershipUntouched = saved()
    .filter((record) => record.schemaVersion === 2)
    .every((record) => record.membershipEvidence === undefined);
  host.querySelector('[data-trial-mode="player"]').click();
  const neverAttended = rankedRows("skilling").find(
    (row) => JSON.parse(row.dataset.trialRankingRow)[1] === lateMemberId
  );
  checks.knownAbsenceRankedAsZero =
    Boolean(neverAttended) &&
    neverAttended.querySelector("[data-trial-ranking-value]").textContent === "0.00×" &&
    neverAttended.querySelector("[data-trial-ranking-samples]").textContent === "0";
  checks.absenceHasNoSamples = ["skilling", "combat", "all"].every(
    (scope) =>
      rankedRows(scope)
        .find((row) => JSON.parse(row.dataset.trialRankingRow)[1] === lateMemberId)
        ?.querySelector("[data-trial-ranking-samples]").textContent === "0"
  );
  checks.incompleteHistoryHidden =
    rankedRows("skilling").length > 0 && !host.querySelector("[data-trial-ranking-incomplete]");
  checks.joiningRankingIncludesNonParticipant =
    rankedRows("joinedAt").length === 3 &&
    rankedRows("joinedAt").every((row) => row.querySelector("time")?.dateTime === "2026-08-01T00:00:00.000Z");
  checks.membershipPassiveNoProfileQuery = profileFrames.length === beforeRosterFrames;
  neverAttended?.querySelector("[data-trial-ranking-player]").click();
  checks.neverAttendedProfileReachable =
    host.querySelector("[data-trial-player-title]")?.textContent.includes("从未参加的成员") === true;
  host.querySelector('[data-trial-mode="week"]').click();
  // Longer official-stat fixtures verify full rows without nested vertical scrolling.
  const extraMembers = Object.fromEntries(
    Array.from({ length: 58 }, (_, index) => [200 + index, { name: `完整列表成员 ${index + 1}` }])
  );
  send({ type: "guild_updated", guild });
  send({ type: "guild_characters_updated", guildSharableCharacterMap: { ...members, ...extraMembers } });
  send({
    ...message,
    guildTrialStatList: [
      ...message.guildTrialStatList,
      ...Object.keys(extraMembers).flatMap((id) => [
        { trialHrid: milk, characterId: Number(id), workDone: Number(id) },
        {
          trialHrid: combats[0],
          characterId: Number(id),
          damageDealt: Number(id),
          healingDone: 0,
          premitigatedDamageTaken: 1
        }
      ])
    ]
  });
  [...host.querySelectorAll("[data-trial-profile]")]
    .find((button) => JSON.parse(button.dataset.trialIdentity).id === "101")
    .click();
  const joinedFact = host.querySelector("[data-trial-profile-joined-at]");
  checks.profileKnownJoiningTime = joinedFact?.querySelector("time")?.dateTime === "2026-08-01T00:00:00.000Z";
  checks.profileJoiningTimeContained =
    joinedFact &&
    [...joinedFact.querySelectorAll("dt, dd")].every((cell) => {
      const bounds = cell.getBoundingClientRect();
      const profile = host.querySelector(".mwi-trial-player-profile").getBoundingClientRect();
      return bounds.left >= profile.left && bounds.right <= profile.right && cell.scrollWidth <= cell.clientWidth + 1;
    });
  const longTables = [...host.querySelectorAll('[data-role="trial-stats-table"]')].filter(
    (table) => table.querySelectorAll("tbody tr").length === 60
  );
  checks.playerLongFullLists = longTables.length === 2;
  checks.playerLongNoInnerVerticalScroll = longTables.every(
    (table) => table.parentElement.scrollHeight <= table.parentElement.clientHeight + 1
  );
  checks.playerLongCombatBelowLife =
    host.querySelector('[data-trial-group="player-skilling"]').getBoundingClientRect().bottom <=
    host.querySelector('[data-trial-group="player-combat"]').getBoundingClientRect().top;
  checks.playerLongStillHighlighted = host.querySelectorAll("[data-trial-selected-member]").length === 8;
  host.querySelector(".mwi-trial-player-picker").open = true;
  host.querySelector(".mwi-trial-player-picker").dispatchEvent(new Event("toggle"));
  const playerResults = host.querySelector('[data-role="trial-player"]');
  const playerButtons = [...playerResults.querySelectorAll("button")];
  checks.playerPickerFullGrid =
    playerButtons.length === 60 &&
    playerResults.scrollWidth <= playerResults.clientWidth + 1 &&
    new Set(playerButtons.map((button) => Math.round(button.getBoundingClientRect().top))).size > 1;
  host.querySelector(".mwi-trial-player-picker").open = false;
  host.querySelector(".mwi-trial-player-picker").dispatchEvent(new Event("toggle"));

  checks.zeroPanelOverflow = panel.scrollWidth <= panel.clientWidth;
  const rootOverflow = Math.max(0, panel.scrollWidth - panel.clientWidth);
  if (!searchParams.has("keepLongHistory")) {
    host.querySelector("[data-trial-player-back]").click();
    send({ type: "guild_characters_updated", guildSharableCharacterMap: members });
    send(message);
  }
  return { width: sidebarWidth, rootOverflow, checks };
}
if (searchParams.has("trialHistoryAudit")) {
  // Only this isolated fixture origin is cleared, never the game's storage.
  for (const key of Object.keys(localStorage))
    if (key.startsWith("mwi-guild-trial-history-v1:")) localStorage.removeItem(key);
  window.__mwiTrialHistoryAuditReady = runTrialHistoryAudit().then((report) => {
    document.getElementById("layout-audit-output").textContent = JSON.stringify(report);
    document.body.dataset.trialHistoryAuditReady = "true";
    return report;
  });
}
