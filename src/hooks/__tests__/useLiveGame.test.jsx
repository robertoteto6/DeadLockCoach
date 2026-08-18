import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getAbilityOrderStats: vi.fn(),
  getActiveMatches: vi.fn(),
  getHeroCounterStats: vi.fn(),
  getItemStats: vi.fn(),
  getMatchMetadata: vi.fn(),
  searchSteamPlayer: vi.fn(),
}));

const audio = vi.hoisted(() => ({
  enabled: false,
  toggle: vi.fn(),
  playMatchStart: vi.fn(),
  playPhaseChange: vi.fn(),
  playGameEnd: vi.fn(),
}));

vi.mock("../../api/deadlockApi", () => api);
vi.mock("../../utils/audioAlerts", () => ({ useAudioAlerts: () => audio }));

import { useLiveGame } from "../useLiveGame";

describe("useLiveGame", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    api.getActiveMatches.mockResolvedValue([]);
    api.getHeroCounterStats.mockResolvedValue([]);
    api.getAbilityOrderStats.mockResolvedValue([]);
    api.getItemStats.mockResolvedValue([]);
    api.getMatchMetadata.mockResolvedValue({ match_info: { players: [] } });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not persist an unresolved Steam name", async () => {
    api.searchSteamPlayer.mockRejectedValue(new Error("No encontrado"));
    const { result, unmount } = renderHook(() => useLiveGame());

    let saved;
    await act(async () => {
      saved = await result.current.saveSteamId("usuario-inexistente");
    });

    expect(saved).toBe(false);
    expect(localStorage.getItem("deadlockcoach_steam_id")).toBeNull();
    expect(localStorage.getItem("deadlockcoach_resolved_steam_id")).toBeNull();
    expect(result.current.steamId).toBe("");
    expect(result.current.gameState).toBe("error");
    unmount();
  });

  it("unwraps current metadata fields and team ids for an active account", async () => {
    localStorage.setItem("deadlockcoach_steam_id", "400239835");
    localStorage.setItem("deadlockcoach_resolved_steam_id", "400239835");
    api.getActiveMatches.mockImplementation(async (params) =>
      params?.account_id
        ? [
            {
              match_id: 99,
              start_time: 1_700_000_000,
              duration_s: 120,
              players: [{ account_id: 400239835, hero_id: 1, team: 0 }],
            },
          ]
        : []
    );
    api.getMatchMetadata.mockResolvedValue({
      match_info: {
        match_id: 99,
        start_time: 1_700_000_000,
        duration_s: 125,
        match_outcome: 0,
        players: [
          { account_id: 400239835, hero_id: 1, team: 0, player_slot: 2 },
          { account_id: 123, hero_id: 2, team: 1, player_slot: 7 },
        ],
        teams: [{ team: 0 }, { team: 1 }],
      },
    });

    const { result, unmount } = renderHook(() => useLiveGame());

    await waitFor(() => expect(result.current.gameState).toBe("in_game"));
    expect(result.current.matchData).toMatchObject({
      matchId: 99,
      duration: 125,
      playerTeam: "amber",
      playerHeroId: 1,
      playerSlot: 2,
    });
    expect(result.current.matchData.players[0].is_local).toBe(true);
    expect(result.current.matchData.players[1].is_local).toBe(false);
    unmount();
  });

  it("converts a SteamID64 to the account id before persisting", async () => {
    const { result, unmount } = renderHook(() => useLiveGame());

    await act(async () => {
      await result.current.saveSteamId("76561198360505680");
    });

    expect(localStorage.getItem("deadlockcoach_steam_id")).toBe("76561198360505680");
    expect(localStorage.getItem("deadlockcoach_resolved_steam_id")).toBe("400239952");
    expect(api.searchSteamPlayer).not.toHaveBeenCalled();
    unmount();
  });

  it("does not poll active matches while the document is hidden", async () => {
    vi.useFakeTimers();
    api.getActiveMatches.mockClear();
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });

    const { unmount } = renderHook(() => useLiveGame());

    // Initial mount still fetches once
    await act(async () => {
      await Promise.resolve();
    });
    const callsAfterMount = api.getActiveMatches.mock.calls.length;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(90_000);
    });

    // Hidden scheduler skips network work on the interval ticks
    expect(api.getActiveMatches.mock.calls.length).toBe(callsAfterMount);
    unmount();
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
  });

  it("keeps an in-progress match after a single empty active-match poll", async () => {
    localStorage.setItem("deadlockcoach_steam_id", "400239835");
    localStorage.setItem("deadlockcoach_resolved_steam_id", "400239835");
    let accountPolls = 0;
    api.getActiveMatches.mockImplementation(async (params) => {
      if (!params?.account_id) return [];
      accountPolls += 1;
      if (accountPolls === 1) {
        return [
          {
            match_id: 77,
            start_time: 1_700_000_000,
            duration_s: 80,
            players: [{ account_id: 400239835, hero_id: 1, team: 0 }],
          },
        ];
      }
      return [];
    });
    api.getMatchMetadata.mockResolvedValue({
      match_info: {
        match_id: 77,
        start_time: 1_700_000_000,
        duration_s: 80,
        match_outcome: 0,
        players: [{ account_id: 400239835, hero_id: 1, team: 0 }],
      },
    });

    const { result, unmount } = renderHook(() => useLiveGame());
    await waitFor(() => expect(result.current.gameState).toBe("in_game"));

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.gameState).toBe("in_game");
    expect(result.current.matchData?.matchId).toBe(77);
    unmount();
  });

  it("keeps the session when match metadata returns 404", async () => {
    localStorage.setItem("deadlockcoach_steam_id", "400239835");
    localStorage.setItem("deadlockcoach_resolved_steam_id", "400239835");
    api.getActiveMatches.mockImplementation(async (params) =>
      params?.account_id
        ? [
            {
              match_id: 88,
              start_time: 1_700_000_000,
              duration_s: 40,
              players: [{ account_id: 400239835, hero_id: 1, team: 0 }],
            },
          ]
        : []
    );
    api.getMatchMetadata.mockRejectedValue({ status: 404, message: "Not found" });

    const { result, unmount } = renderHook(() => useLiveGame());
    await waitFor(() => expect(result.current.gameState).toBe("in_game"));
    expect(result.current.matchData?.matchId).toBe(88);
    expect(result.current.matchData?.playerHeroId).toBe(1);
    unmount();
  });
});
