import { beforeEach, describe, expect, it, vi } from "vitest";
import * as deadlockApi from "../deadlockApi";

const okJson = (data: unknown) =>
  new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

describe("deadlockApi compatibility exports", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("keeps the public API surface used by the app", () => {
    expect(deadlockApi.getHeroes).toEqual(expect.any(Function));
    expect(deadlockApi.getItems).toEqual(expect.any(Function));
    expect(deadlockApi.getHeroStats).toEqual(expect.any(Function));
    expect(deadlockApi.getPlayerMatchHistory).toEqual(expect.any(Function));
    expect(deadlockApi.getCacheKey).toEqual(expect.any(Function));
    expect(deadlockApi.clearAllCache).toEqual(expect.any(Function));
    expect(deadlockApi.getApiVersion).toEqual(expect.any(Function));

    // New API Methods
    expect(deadlockApi.getHeroBanStats).toEqual(expect.any(Function));
    expect(deadlockApi.getHeroBuildStats).toEqual(expect.any(Function));
    expect(deadlockApi.getHeroCombStats).toEqual(expect.any(Function));
    expect(deadlockApi.getItemPermutationStats).toEqual(expect.any(Function));
    expect(deadlockApi.getBadgeDistribution).toEqual(expect.any(Function));
    expect(deadlockApi.getGameStats).toEqual(expect.any(Function));
    expect(deadlockApi.getPlayerRankPredict).toEqual(expect.any(Function));
    expect(deadlockApi.getPlayerRankPredictImageUrl).toEqual(expect.any(Function));
    expect(deadlockApi.getPlayerAccountStats).toEqual(expect.any(Function));
    expect(deadlockApi.getPlayerCard).toEqual(expect.any(Function));
    expect(deadlockApi.getPlayerHeroMMRHistory).toEqual(expect.any(Function));
    expect(deadlockApi.getHeroMMRDistribution).toEqual(expect.any(Function));
    expect(deadlockApi.getPatchesBigDays).toEqual(expect.any(Function));
  });

  it("prefers webp assets for hero and item images", () => {
    expect(
      deadlockApi.getHeroImageUrl({
        images: {
          icon_hero_card: "hero.png",
          icon_hero_card_webp: "hero.webp",
        },
      })
    ).toBe("hero.webp");
    expect(
      deadlockApi.getItemImageUrl({
        image: "item.png",
        image_webp: "item.webp",
      })
    ).toBe("item.webp");
  });

  it("builds asset URLs with default language", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => okJson([]));
    vi.stubGlobal("fetch", fetchMock);

    await deadlockApi.getHeroes({ skipCache: true });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://assets.deadlock-api.com/v2/heroes?language=english",
      expect.objectContaining({ headers: expect.any(Headers) })
    );
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get("Accept")).toBe(
      "application/json"
    );
  });

  it("merges option params and encodes path params", async () => {
    const fetchMock = vi.fn(async () => okJson([]));
    vi.stubGlobal("fetch", fetchMock);

    await deadlockApi.getPlayerMatchHistory("steam/id", {
      skipCache: true,
      params: { limit: 3, empty: undefined },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.deadlock-api.com/v1/players/steam%2Fid/match-history?limit=3",
      expect.any(Object)
    );
  });
});
