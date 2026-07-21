import { beforeEach, describe, expect, it } from "vitest";
import {
  asArray,
  asIdMap,
  asNamedEntityList,
  readStorageJSONMigrated,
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
