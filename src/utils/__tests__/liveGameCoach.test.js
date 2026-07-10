import { describe, expect, it } from "vitest";
import {
  buildCounterAnalysis,
  buildItemRecommendations,
  buildLiveGameCoachModel,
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
