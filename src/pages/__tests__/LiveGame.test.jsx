import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import LiveGame from "../LiveGame";

const liveGameState = vi.hoisted(() => ({
  current: {
    steamId: "",
    saveSteamId: vi.fn(),
    gameState: "idle",
    matchData: null,
    error: null,
    lastUpdated: null,
    refresh: vi.fn(),
    getElapsedTime: vi.fn(() => null),
    getGamePhase: vi.fn(() => "early"),
    isInGame: false,
    isSearching: false,
    counterStats: [],
    abilityOrderStats: [],
    heroItemStats: [],
    notifications: [],
    addNotification: vi.fn(),
    dismissNotification: vi.fn(),
    getRecentMatches: vi.fn(() => []),
    audioEnabled: true,
    toggleAudio: vi.fn(),
    spectatingMatchId: null,
    setSpectatingMatchId: vi.fn(),
    setCoachedHeroId: vi.fn(),
    activeMatches: [],
    loadingActiveMatches: false,
    fetchActiveMatches: vi.fn(),
  },
}));

vi.mock("../../hooks/useLiveGame", () => ({
  useLiveGame: () => liveGameState.current,
}));

vi.mock("../../context/DataContext", () => ({
  useData: () => ({
    heroMap: {
      1: { id: 1, name: "Haze" },
      2: { id: 2, name: "Abrams" },
    },
    heroStats: [],
    itemMap: {
      10: { id: 10, name: "Healbane", description: "Healing reduction" },
    },
    heroesLoading: false,
    itemsLoading: false,
  }),
}));

vi.mock("../../hooks/useFavorites", () => ({
  useFavorites: () => ({
    playerProfiles: [],
    addPlayerProfile: vi.fn(),
    removePlayerProfile: vi.fn(),
    isPlayerFavorite: vi.fn(() => false),
  }),
}));

describe("LiveGame", () => {
  it("renders the Coach V2 idle experience", () => {
    liveGameState.current = {
      ...liveGameState.current,
      steamId: "",
      gameState: "idle",
      matchData: null,
      isInGame: false,
    };

    render(
      <MemoryRouter>
        <LiveGame />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "Juego en Directo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tu cuenta de Steam" })).toBeInTheDocument();
    expect(screen.getByText("Configura tu cuenta para empezar")).toBeInTheDocument();
  });

  it("renders the live coach plan when a match is active", () => {
    liveGameState.current = {
      ...liveGameState.current,
      steamId: "400239835",
      gameState: "in_game",
      isInGame: true,
      getElapsedTime: vi.fn(() => "3:20"),
      getGamePhase: vi.fn(() => "early"),
      matchData: {
        matchId: 99,
        playerTeam: "amber",
        playerHeroId: 1,
        duration: 200,
        players: [
          { account_id: 1, hero_id: 1, team: "amber", is_local: true, assigned_lane: 1 },
          { account_id: 2, hero_id: 2, team: "sapphire", assigned_lane: 1 },
        ],
      },
      heroItemStats: [{ item_id: 10, wins: 60, matches: 100 }],
    };

    render(
      <MemoryRouter>
        <LiveGame />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "Haze" })).toBeInTheDocument();
    expect(screen.getByText("Qué hacer ahora")).toBeInTheDocument();
    expect(screen.getByText("Equipos y línea")).toBeInTheDocument();
    expect(screen.getByText("Cómo se gana esto")).toBeInTheDocument();
    expect(screen.getByText("Siguiente objetivo")).toBeInTheDocument();
  });
});
