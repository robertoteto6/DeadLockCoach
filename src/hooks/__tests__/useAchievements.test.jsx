import { renderHook, act } from "@testing-library/react";
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { useAchievements } from "../useAchievements";

describe("useAchievements", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-07-01T12:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should initialize with default empty achievements and initial stats", () => {
    const { result } = renderHook(() => useAchievements());

    expect(result.current.achievements).toEqual([]);
    expect(result.current.stats.totalSearches).toBe(0);
    expect(result.current.stats.totalFavorites).toBe(0);
    expect(result.current.stats.sessionsStarted).toBe(1); // Auto-started on mount
  });

  it("should track search and unlock first_search achievement on first search", () => {
    const { result } = renderHook(() => useAchievements());

    act(() => {
      result.current.trackSearch();
    });

    expect(result.current.stats.totalSearches).toBe(1);
    expect(result.current.achievements).toContain("first_search");
    expect(result.current.newAchievement.id).toBe("first_search");

    // Dismis new achievement
    act(() => {
      result.current.dismissNewAchievement();
    });
    expect(result.current.newAchievement).toBeNull();
  });

  it("should track favorite and unlock first_favorite achievement", () => {
    const { result } = renderHook(() => useAchievements());

    act(() => {
      result.current.trackFavorite();
    });

    expect(result.current.stats.totalFavorites).toBe(1);
    expect(result.current.achievements).toContain("first_favorite");
    expect(result.current.newAchievement.id).toBe("first_favorite");
  });

  it("should track unique hero views", () => {
    const { result } = renderHook(() => useAchievements());

    act(() => {
      result.current.trackHeroView("abrams");
    });
    expect(result.current.stats.uniqueHeroesViewed).toBe(1);

    // Viewing the same hero twice shouldn't increase unique count
    act(() => {
      result.current.trackHeroView("abrams");
    });
    expect(result.current.stats.uniqueHeroesViewed).toBe(1);

    act(() => {
      result.current.trackHeroView("bebop");
    });
    expect(result.current.stats.uniqueHeroesViewed).toBe(2);
  });

  it("should continue session streaks across consecutive days", () => {
    localStorage.setItem(
      "deadlockcoach_stats",
      JSON.stringify({
        lastSession: "2025-06-30T12:00:00.000Z",
        sessionStreak: 6,
      })
    );

    const { result } = renderHook(() => useAchievements());

    expect(result.current.stats.sessionStreak).toBe(7);
    expect(result.current.achievements).toContain("session_streak");
  });

  it("should return correct progress for achievements", () => {
    const { result } = renderHook(() => useAchievements());

    act(() => {
      result.current.trackSearch();
    });

    const searchProgress = result.current.getAchievementProgress("first_search");
    expect(searchProgress).toEqual({
      current: 1,
      target: 1,
      percentage: 100,
    });

    const masterSearchProgress = result.current.getAchievementProgress("search_master");
    expect(masterSearchProgress).toEqual({
      current: 1,
      target: 50,
      percentage: 2,
    });
  });

  it("should compute correct completion percentage", () => {
    const { result } = renderHook(() => useAchievements());

    expect(result.current.getCompletionPercentage()).toBe(0);

    act(() => {
      result.current.trackSearch();
    });

    // 1 achievement unlocked out of 17 total
    expect(result.current.getCompletionPercentage()).toBe((1 / 17) * 100);
  });

  it("unlocks hero_master against the live roster size", () => {
    localStorage.setItem(
      "deadlockcoach_stats",
      JSON.stringify({
        viewedHeroes: [1, 2, 3],
      })
    );

    const { result } = renderHook(() => useAchievements({ heroCount: 3 }));

    expect(result.current.getAchievementProgress("hero_master")).toEqual({
      current: 3,
      target: 3,
      percentage: 100,
    });
    expect(result.current.achievements).toContain("hero_master");
  });
});
