import { beforeEach, describe, expect, it } from "vitest";
import {
  asArray,
  asIdMap,
  asNamedEntityList,
  getMatchElapsedSeconds,
  formatDuration,
  getItemCategory,
  isAmberPlayer,
  isPlayerMatchWin,
  isSapphirePlayer,
  ITEM_CATEGORY_LABELS,
  normalizeTeam,
  readStorageJSONMigrated,
  resolvePlayerTeam,
  writeStorageJSON,
} from "../shared";

describe("asArray", () => {
  it("returns arrays as-is", () => {
    expect(asArray([1, 2])).toEqual([1, 2]);
  });

  it("unwraps preferred wrapper keys", () => {
    expect(asArray({ heroes: [{ id: 1 }] })).toEqual([{ id: 1 }]);
    expect(asArray({ stats: [{ hero_id: 2 }] })).toEqual([{ hero_id: 2 }]);
  });

  it("converts entity maps keyed by id", () => {
    const map = {
      1: { id: 1, name: "Haze" },
      2: { id: 2, name: "Seven" },
    };
    expect(asArray(map)).toEqual([
      { id: 1, name: "Haze" },
      { id: 2, name: "Seven" },
    ]);
  });

  it("returns empty array for non-list values", () => {
    expect(asArray(null)).toEqual([]);
    expect(asArray(undefined)).toEqual([]);
    expect(asArray("x")).toEqual([]);
    expect(asArray({ matches: 10, wins: 5 })).toEqual([]);
  });
});

describe("asNamedEntityList", () => {
  it("filters and sorts named entities", () => {
    expect(
      asNamedEntityList([
        { id: 2, name: "Seven" },
        { id: 1, name: "Haze" },
        { id: 3 },
      ])
    ).toEqual([
      { id: 1, name: "Haze" },
      { id: 2, name: "Seven" },
    ]);
  });

  it("drops disabled or in-development heroes", () => {
    expect(
      asNamedEntityList([
        { id: 1, name: "Haze" },
        { id: 2, name: "Apollo", disabled: true },
        { id: 3, name: "Graves", in_development: true },
      ])
    ).toEqual([{ id: 1, name: "Haze" }]);
  });
});

describe("asIdMap", () => {
  it("maps entities by id key", () => {
    expect(asIdMap([{ id: 1, name: "Haze" }, { id: 2, name: "Seven" }])).toEqual({
      1: { id: 1, name: "Haze" },
      2: { id: 2, name: "Seven" },
    });
    expect(asIdMap([{ hero_id: 7, wins: 1 }], "hero_id")).toEqual({
      7: { hero_id: 7, wins: 1 },
    });
  });
});

describe("readStorageJSONMigrated", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("reads the canonical key when present", () => {
    writeStorageJSON("deadlockcoach_itemsFilters", { search: "haze" });
    expect(readStorageJSONMigrated("deadlockcoach_itemsFilters", "itemsFilters", {})).toEqual({
      search: "haze",
    });
  });

  it("migrates a legacy key and removes it", () => {
    localStorage.setItem("itemsFilters", JSON.stringify({ search: "legacy" }));
    const value = readStorageJSONMigrated("deadlockcoach_itemsFilters", "itemsFilters", {});
    expect(value).toEqual({ search: "legacy" });
    expect(localStorage.getItem("deadlockcoach_itemsFilters")).toContain("legacy");
    expect(localStorage.getItem("itemsFilters")).toBeNull();
  });

  it("returns fallback when neither key exists", () => {
    expect(readStorageJSONMigrated("deadlockcoach_missing", "missing", [])).toEqual([]);
  });
});

describe("normalizeTeam / resolvePlayerTeam", () => {
  it("normalizes amber and sapphire identifiers", () => {
    expect(normalizeTeam("amber")).toBe("amber");
    expect(normalizeTeam(0)).toBe("amber");
    expect(normalizeTeam("Team0")).toBe("amber");
    expect(normalizeTeam("sapphire")).toBe("sapphire");
    expect(normalizeTeam(3)).toBe("sapphire");
    expect(normalizeTeam("Team1")).toBe("sapphire");
    expect(normalizeTeam("unknown")).toBeNull();
  });

  it("resolves team from player field variants", () => {
    expect(resolvePlayerTeam({ team: 0 })).toBe("amber");
    expect(resolvePlayerTeam({ team_parsed: "Team1" })).toBe("sapphire");
    expect(resolvePlayerTeam({ team_id: 2 })).toBe("amber");
    expect(isAmberPlayer({ team: "amber" })).toBe(true);
    expect(isSapphirePlayer({ team: 1 })).toBe(true);
    expect(isAmberPlayer({ team: 1 })).toBe(false);
  });
});

describe("isPlayerMatchWin", () => {
  it("prefers explicit won flags", () => {
    expect(isPlayerMatchWin({ won: true, player_team: 0, match_result: 1 })).toBe(true);
    expect(isPlayerMatchWin({ player_won: false, player_team: 0, match_result: 0 })).toBe(false);
  });

  it("compares player team against the winning team", () => {
    expect(isPlayerMatchWin({ player_team: 0, match_result: 0 })).toBe(true);
    expect(isPlayerMatchWin({ player_team: 0, match_result: 1 })).toBe(false);
    expect(isPlayerMatchWin({ player_team: "amber", winning_team: 0 })).toBe(true);
    expect(isPlayerMatchWin({ team: "Team1", winner: 3 })).toBe(true);
  });

  it("returns null when the outcome cannot be resolved", () => {
    expect(isPlayerMatchWin({})).toBeNull();
    expect(isPlayerMatchWin(null)).toBeNull();
  });
});

describe("formatDuration", () => {
  it("formats seconds as m:ss and h:mm:ss", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(3661)).toBe("1:01:01");
    expect(formatDuration(null)).toBe("—");
  });
});

describe("getItemCategory", () => {
  it("normalizes string slot types", () => {
    expect(getItemCategory({ item_slot_type: "weapon" })).toBe("weapon");
    expect(getItemCategory({ item_slot_type: "vitality" })).toBe("vitality");
    expect(getItemCategory({ item_slot_type: "spirit" })).toBe("spirit");
  });

  it("normalizes numeric slot types", () => {
    expect(getItemCategory({ item_slot_type: 0 })).toBe("weapon");
    expect(getItemCategory({ item_slot_type: 1 })).toBe("vitality");
    expect(getItemCategory({ item_slot_type: 2 })).toBe("spirit");
  });

  it("falls back to spirit for unknown or missing values", () => {
    expect(getItemCategory({})).toBe("spirit");
    expect(getItemCategory(null)).toBe("spirit");
    expect(getItemCategory(undefined)).toBe("spirit");
  });

  it("maps category ids to labels", () => {
    expect(ITEM_CATEGORY_LABELS.weapon).toBe("Arma");
    expect(ITEM_CATEGORY_LABELS.vitality).toBe("Vitalidad");
    expect(ITEM_CATEGORY_LABELS.spirit).toBe("Espíritu");
  });
});

describe("getMatchElapsedSeconds", () => {
  it("prefers startTime over a frozen duration snapshot", () => {
    const now = Math.floor(Date.now() / 1000);
    expect(
      getMatchElapsedSeconds({
        startTime: now - 400,
        duration: 10,
      })
    ).toBeGreaterThanOrEqual(399);
  });

  it("falls back to duration when startTime is missing", () => {
    expect(getMatchElapsedSeconds({ duration_s: 125 })).toBe(125);
  });
});
