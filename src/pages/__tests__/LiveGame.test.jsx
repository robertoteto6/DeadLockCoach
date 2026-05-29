import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LiveGame from "../LiveGame";

vi.mock("../../hooks/useLiveGame", () => ({
  useLiveGame: () => ({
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
    dismissNotification: vi.fn(),
    audioEnabled: true,
    toggleAudio: vi.fn(),
    spectatingMatchId: null,
    setSpectatingMatchId: vi.fn(),
    setCoachedHeroId: vi.fn(),
    activeMatches: [],
    loadingActiveMatches: false,
    fetchActiveMatches: vi.fn(),
  }),
}));

vi.mock("../../context/DataContext", () => ({
  useData: () => ({
    heroMap: {},
    heroStats: [],
    itemMap: {},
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
    render(<LiveGame />);

    expect(screen.getByRole("heading", { name: "Juego en Directo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tu cuenta de Steam" })).toBeInTheDocument();
    expect(screen.getByText("Configura tu cuenta para empezar")).toBeInTheDocument();
  });
});
