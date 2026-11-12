import { describe, expect, it } from "vitest";
import { t } from "../../i18n";
import {
  buildCoachCallouts,
  buildCounterAnalysis,
  buildFocusTargets,
  buildItemRecommendations,
  buildLiveGameCoachModel,
  buildMatchRecap,
  buildNextObjective,
  buildPlayerForm,
  buildRolePhaseGoals,
  buildScoreboard,
  buildWinCondition,
  extractPurchasedItemIds,
  inferLaneAssignments,
  mergeLivePlayers,
  normalizeLivePlayers,
} from "../liveGameCoach";

const heroMap = {
  1: { id: 1, name: "Haze" },
  2: { id: 2, name: "Abrams" },
  3: { id: 3, name: "Kelvin" },
  4: { id: 4, name: "Seven" },
};

const itemMap = {
  10: { id: 10, name: "Healbane", description: "Healing reduction", class: "weapon" },
  11: { id: 11, name: "Spirit Armor", description: "Spirit resist", class: "vitality" },
  12: { id: 12, name: "Sprint Boots", description: "Move faster", class: "weapon" },
};

const matchData = {
  matchId: 99,
  playerTeam: "amber",
  playerHeroId: 1,
  duration: 180,
  players: [
    { account_id: 101, hero_id: 1, team: "amber", is_local: true },
    { account_id: 102, hero_id: 3, team: 2 },
    { account_id: 201, hero_id: 2, team: "sapphire" },
    { account_id: 202, hero_id: 4, team: 3 },
  ],
};

describe("normalizeLivePlayers", () => {
  it("normalizes teams, hero names, roles and enemy flag", () => {
    const players = normalizeLivePlayers(matchData.players, heroMap, "amber");

    expect(players[0]).toMatchObject({
      team: "amber",
      isEnemy: false,
      heroName: "Haze",
      heroRole: "carries",
    });
    expect(players[2]).toMatchObject({
      team: "sapphire",
      isEnemy: true,
      heroName: "Abrams",
    });
  });
});

describe("buildCounterAnalysis", () => {
  it("returns neutral counters when statistics are missing", () => {
    const counters = buildCounterAnalysis({ matchData, heroMap, counterStats: [] });

    expect(counters).toHaveLength(2);
    expect(counters[0].threat).toBe("neutral");
    expect(counters[0].winRate).toBe("50.0");
  });

  it("marks dangerous and favorable matchups from hero statistics", () => {
    const counters = buildCounterAnalysis({
      matchData,
      heroMap,
      counterStats: [
        { hero_id: 1, enemy_hero_id: 2, wins: 20, matches: 100 },
        { hero_id: 1, enemy_hero_id: 4, wins: 70, matches: 100 },
      ],
    });

    expect(counters.find((counter) => counter.enemyName === "Abrams").threat).toBe("danger");
    expect(counters.find((counter) => counter.enemyName === "Seven").threat).toBe("advantage");
    expect(counters.find((counter) => counter.enemyName === "Abrams").advice).toMatch(/Abrams/);
  });
});

describe("buildItemRecommendations", () => {
  const heroItemStats = [
    { item_id: 10, wins: 55, matches: 100 },
    { item_id: 11, wins: 70, matches: 100 },
    { item_id: 12, wins: 52, matches: 100 },
  ];

  it("boosts reactive items based on selected lane opponents", () => {
    const recommendations = buildItemRecommendations({
      heroItemStats,
      itemMap,
      phase: "early",
      laneOpponents: ["Abrams"],
    });

    expect(recommendations[0].item.name).toBe("Healbane");
    expect(recommendations[0].reactiveTag).toBe("Anti-curacion");
  });

  it("filters by category and deprioritizes purchased items", () => {
    const recommendations = buildItemRecommendations({
      heroItemStats,
      itemMap,
      phase: "early",
      purchasedItems: [10],
      itemCategory: "weapon",
    });

    expect(recommendations.every((entry) => entry.category === "weapon")).toBe(true);
    expect(recommendations[0].item.id).toBe(12);
  });

  it("handles current asset descriptions and string slot categories", () => {
    const recommendations = buildItemRecommendations({
      heroItemStats: [
        { item_id: 20, wins: 60, matches: 100 },
        { item_id: 21, wins: 55, matches: 100 },
        { item_id: 22, wins: 52, matches: 100 },
      ],
      itemMap: {
        20: {
          id: 20,
          name: "Healbane",
          description: { desc: "Applies healing reduction" },
          item_slot_type: "spirit",
        },
        21: {
          id: 21,
          name: "Extra Health",
          description: null,
          item_slot_type: "vitality",
        },
        22: {
          id: 22,
          name: "Monster Rounds",
          description: ["Bonus", "damage"],
          item_slot_type: "weapon",
        },
      },
      laneOpponents: ["Abrams"],
    });

    expect(recommendations).toHaveLength(3);
    expect(recommendations.find((entry) => entry.item.id === 20)).toMatchObject({
      category: "spirit",
      reactiveTag: "Anti-curacion",
    });
    expect(recommendations.find((entry) => entry.item.id === 21)?.category).toBe("vitality");
    expect(recommendations.find((entry) => entry.item.id === 22)?.category).toBe("weapon");
  });

  it("normalizes current API team ids", () => {
    const players = normalizeLivePlayers(
      [
        { hero_id: 1, team: 0 },
        { hero_id: 2, team: 1 },
      ],
      heroMap,
      0
    );

    expect(players[0]).toMatchObject({ team: "amber", isEnemy: false });
    expect(players[1]).toMatchObject({ team: "sapphire", isEnemy: true });
  });
});

describe("buildLiveGameCoachModel", () => {
  it("returns a stable empty model without match data", () => {
    const model = buildLiveGameCoachModel({ matchData: null, heroMap, itemMap });

    expect(model.hasMatch).toBe(false);
    expect(model.playerHero).toBeNull();
    expect(model.itemRecommendations).toEqual([]);
    expect(model.priorityAction.title).toBe("Selecciona tu heroe objetivo");
  });

  it("builds coach state for an active own match", () => {
    const model = buildLiveGameCoachModel({
      matchData,
      heroMap,
      itemMap,
      counterStats: [{ hero_id: 1, enemy_hero_id: 2, wins: 20, matches: 100 }],
      heroItemStats: [{ item_id: 10, wins: 55, matches: 100 }],
      laneOpponents: ["Abrams"],
      lanePartner: "Kelvin",
    });

    expect(model.hasMatch).toBe(true);
    expect(model.phase).toBe("early");
    expect(model.playerHero.name).toBe("Haze");
    expect(model.teamCompositions.amber).toHaveLength(2);
    expect(model.teamCompositions.sapphire).toHaveLength(2);
    expect(model.laneTips[0].opponentName).toBe("Abrams");
    expect(model.duoTip).toContain("Kelvin");
    expect(model.priorityAction.tone).toBe("danger");
    expect(model.actionPlan.length).toBeGreaterThanOrEqual(2);
    expect(model.laneSource).toBe("manual");
    expect(model.winCondition?.title).toBeTruthy();
    expect(model.nextObjective?.title).toBeTruthy();
    expect(model.focusTargets.respect?.heroName).toBe("Abrams");
    expect(model.callouts.length).toBeGreaterThan(0);
  });

  it("infers lane, items and scoreboard from live match fields", () => {
    const model = buildLiveGameCoachModel({
      matchData: {
        ...matchData,
        players: [
          {
            account_id: 101,
            hero_id: 1,
            team: "amber",
            is_local: true,
            assigned_lane: 1,
            player_slot: 0,
            kills: 2,
            deaths: 1,
            assists: 3,
            net_worth: 8000,
            items: [{ item_id: 10 }],
          },
          {
            account_id: 102,
            hero_id: 3,
            team: "amber",
            assigned_lane: 1,
            player_slot: 1,
            kills: 1,
            deaths: 0,
            net_worth: 7000,
          },
          {
            account_id: 201,
            hero_id: 2,
            team: "sapphire",
            assigned_lane: 1,
            player_slot: 6,
            kills: 4,
            deaths: 2,
            net_worth: 11000,
          },
          {
            account_id: 202,
            hero_id: 4,
            team: "sapphire",
            assigned_lane: 2,
            player_slot: 8,
            kills: 0,
            deaths: 1,
            net_worth: 5000,
          },
        ],
      },
      heroMap,
      itemMap,
      heroItemStats: [{ item_id: 10, wins: 55, matches: 100 }],
      preferInferredLane: true,
    });

    expect(model.laneSource).toBe("auto");
    expect(model.laneOpponents).toEqual(["Abrams"]);
    expect(model.lanePartner).toBe("Kelvin");
    expect(model.purchasedItems.map(String)).toContain("10");
    expect(model.scoreboard).toMatchObject({
      hasCombat: true,
      hasEconomy: true,
      myKills: 3,
      enemyKills: 4,
    });
    expect(model.itemRecommendations[0].why).toBeTruthy();
  });

  it("supports spectator-focused match data without changing API shape", () => {
    const model = buildLiveGameCoachModel({
      matchData: { ...matchData, isSpectating: true, playerHeroId: 4, playerTeam: "sapphire" },
      heroMap,
      itemMap,
    });

    expect(model.playerHero.name).toBe("Seven");
    expect(model.playerTeam).toBe("sapphire");
    expect(model.enemyTeam).toBe("amber");
  });
});

describe("inferLaneAssignments", () => {
  it("pairs teammates and enemies that share assigned_lane", () => {
    const players = normalizeLivePlayers(
      [
        { hero_id: 1, team: "amber", assigned_lane: 2, is_local: true },
        { hero_id: 3, team: "amber", assigned_lane: 2 },
        { hero_id: 2, team: "sapphire", assigned_lane: 2 },
        { hero_id: 4, team: "sapphire", assigned_lane: 3 },
      ],
      heroMap,
      "amber"
    );

    expect(inferLaneAssignments(players, 1)).toMatchObject({
      source: "lane",
      partnerName: "Kelvin",
      opponentNames: ["Abrams"],
    });
  });

  it("falls back to player_slot pairs when lane is missing", () => {
    const players = normalizeLivePlayers(
      [
        { hero_id: 1, team: "amber", player_slot: 0, is_local: true },
        { hero_id: 3, team: "amber", player_slot: 1 },
        { hero_id: 2, team: "sapphire", player_slot: 6 },
        { hero_id: 4, team: "sapphire", player_slot: 8 },
      ],
      heroMap,
      "amber"
    );

    expect(inferLaneAssignments(players, 1)).toMatchObject({
      source: "slot",
      partnerName: "Kelvin",
      opponentNames: ["Abrams"],
    });
  });
});

describe("extractPurchasedItemIds", () => {
  it("reads item ids from nested inventory shapes", () => {
    const ids = extractPurchasedItemIds(
      [{ hero_id: 1, is_local: true, items: [{ item_id: 10 }, 12], inventory: [{ id: 11 }] }],
      1
    );

    expect(ids.map(String).sort()).toEqual(["10", "11", "12"]);
  });
});

describe("mergeLivePlayers", () => {
  it("keeps previous combat stats when a later poll omits them", () => {
    const merged = mergeLivePlayers(
      [{ account_id: 101, hero_id: 1, team: 0 }],
      [{ account_id: 101, hero_id: 1, team: 0, kills: 5, net_worth: 9000 }]
    );

    expect(merged[0]).toMatchObject({
      kills: 5,
      netWorth: 9000,
    });
  });
});

describe("buildScoreboard", () => {
  it("returns null without live combat or economy data", () => {
    expect(buildScoreboard(normalizeLivePlayers(matchData.players, heroMap, "amber"), "amber")).toBeNull();
  });
});

describe("role goals, objectives and focus", () => {
  it("returns role-specific early goals for a carry", () => {
    expect(buildRolePhaseGoals("carries", "early")[0]).toMatch(/last-hits/i);
  });

  it("picks the next objective from elapsed time", () => {
    expect(buildNextObjective(120, "early").id).toBe("guardians");
    expect(buildNextObjective(600, "mid").id).toBe("urn");
    expect(buildNextObjective(1300, "late").id).toBe("patron");
  });

  it("marks a dangerous matchup as respect and a favorable one as hunt", () => {
    const players = normalizeLivePlayers(matchData.players, heroMap, "amber");
    const focus = buildFocusTargets({
      players,
      phase: "mid",
      counterAnalysis: [
        { enemyHeroId: 2, enemyName: "Abrams", threat: "danger", winRate: "20.0" },
        { enemyHeroId: 4, enemyName: "Seven", threat: "advantage", winRate: "70.0" },
      ],
    });

    expect(focus.respect.heroName).toBe("Abrams");
    expect(focus.hunt.heroName).toBe("Seven");
  });

  it("flags a feeding local player", () => {
    const form = buildPlayerForm([
      { is_local: true, kills: 1, deaths: 6, assists: 1 },
    ]);
    expect(form.tone).toBe("warning");
  });

  it("builds a late losing win condition around picks", () => {
    const wincon = buildWinCondition({
      phase: "late",
      playerHero: { name: "Haze" },
      prediction: { winChance: 38 },
    });
    expect(wincon.title).toMatch(/pick/i);
  });

  it("uses the tank composition code instead of translated copy", () => {
    const wincon = buildWinCondition({
      phase: "mid",
      playerHero: { name: "Haze" },
      prediction: { winChance: 50 },
      teamCompAnalysis: {
        insights: [{ code: "tanks", type: "warning", text: "frontliners everywhere" }],
      },
    });
    expect(wincon.title).toBe(t("coaching.live.breakFrontlineTitle"));
  });

  it("creates a recap from a live model", () => {
    const model = buildLiveGameCoachModel({
      matchData,
      heroMap,
      itemMap,
      laneOpponents: ["Abrams"],
    });
    const recap = buildMatchRecap(model, matchData);
    expect(recap.heroName).toBe("Haze");
    expect(recap.takeaways.length).toBeGreaterThan(0);
    expect(buildCoachCallouts({ priorityAction: model.priorityAction }).length).toBeGreaterThan(0);
  });
});
