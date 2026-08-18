import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Profile from "../Profile";

const api = vi.hoisted(() => ({
  searchSteamPlayer: vi.fn(),
  getPlayerMatchHistory: vi.fn(),
  getPlayerHeroStats: vi.fn(),
  getSteamProfiles: vi.fn(),
  getPlayerMMRHistory: vi.fn(),
  getMMRDistribution: vi.fn(),
  getPlayerEnemyStats: vi.fn(),
  getPlayerMateStats: vi.fn(),
  getHeroImageUrl: vi.fn(() => null),
  getPlayerRankPredict: vi.fn(),
  getPlayerRankPredictImageUrl: vi.fn(() => ""),
  getPlayerAccountStats: vi.fn(),
  getPlayerCard: vi.fn(),
  getPlayerHeroMMRHistory: vi.fn(),
  getHeroMMRDistribution: vi.fn(),
}));

vi.mock("../../api/deadlockApi", () => api);

vi.mock("../../context/DataContext", () => ({
  useData: () => ({
    heroMap: {
      1: { id: 1, name: "Haze" },
    },
  }),
}));

vi.mock("../../components/common/Toast", () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() }),
}));

vi.mock("../../hooks/useFavorites", () => ({
  useFavorites: () => ({
    addPlayerProfile: vi.fn(),
    removePlayerProfile: vi.fn(),
    isPlayerFavorite: () => false,
    playerProfiles: [],
  }),
}));

vi.mock("../../hooks/useAchievements", () => ({
  useAchievements: () => ({
    trackProfileView: vi.fn(),
    trackComparison: vi.fn(),
  }),
}));

vi.mock("../../components/common/LoadingSkeleton", () => ({
  LoadingSpinner: () => <div>loading-spinner</div>,
}));

vi.mock("../../components/common/Breadcrumb", () => ({
  default: () => <nav aria-label="breadcrumb" />,
}));

vi.mock("../../components/common/ErrorMessage", () => ({
  default: ({ error }) => <div>{String(error)}</div>,
}));

vi.mock("../../components/common/StatBar", () => ({
  WinRateIndicator: ({ winRate }) => <span>{winRate}%</span>,
}));

vi.mock("../../utils/exportData", () => ({
  exportPlayerStats: vi.fn(),
}));

function renderProfile(initialPath = "/profile") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("Profile page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getPlayerMatchHistory.mockResolvedValue([]);
    api.getPlayerHeroStats.mockResolvedValue([
      { hero_id: 1, matches: 20, wins: 12, kills: 40, deaths: 20, assists: 30 },
    ]);
    api.getSteamProfiles.mockResolvedValue([
      { account_id: 12345, personaname: "TestPlayer", avatarfull: "" },
    ]);
    api.getPlayerMMRHistory.mockResolvedValue([{ mmr: 2100, match_time: 1_700_000_000 }]);
    api.getMMRDistribution.mockResolvedValue([]);
    api.getPlayerEnemyStats.mockResolvedValue([]);
    api.getPlayerMateStats.mockResolvedValue([]);
    api.getPlayerRankPredict.mockRejectedValue(new Error("skip"));
    api.getPlayerCard.mockRejectedValue(new Error("skip"));
    api.getPlayerAccountStats.mockRejectedValue(new Error("skip"));
  });

  it("renders the search form", () => {
    renderProfile();
    expect(screen.getByRole("heading", { name: /Perfil del Jugador/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Nombre de Steam o SteamID3/i)).toBeInTheDocument();
  });

  it("loads a player from deep link ?id=", async () => {
    renderProfile("/profile?id=12345");

    await waitFor(() => {
      expect(api.getSteamProfiles).toHaveBeenCalled();
      expect(api.getPlayerHeroStats).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "TestPlayer" })).toBeInTheDocument();
    });
    expect(screen.getByText(/SteamID3:\s*12345/i)).toBeInTheDocument();
  });

  it("loads numeric id from search submit", async () => {
    renderProfile();
    const input = screen.getByPlaceholderText(/Nombre de Steam o SteamID3/i);
    await act(async () => {
      fireEvent.change(input, { target: { value: "99999" } });
      fireEvent.click(screen.getByRole("button", { name: /Buscar/i }));
    });

    await waitFor(() => {
      expect(api.getPlayerMatchHistory).toHaveBeenCalled();
      expect(api.getSteamProfiles).toHaveBeenCalled();
    });
  });

  it("shows Steam name results even when a profile is already loaded", async () => {
    api.searchSteamPlayer.mockResolvedValue([
      { account_id: 777, personaname: "OtroJugador", avatarfull: "" },
    ]);

    renderProfile("/profile?id=12345");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "TestPlayer" })).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText(/Nombre de Steam o SteamID3/i);
    await act(async () => {
      fireEvent.change(input, { target: { value: "Otro" } });
    });

    await waitFor(() => {
      expect(api.searchSteamPlayer).toHaveBeenCalled();
      expect(screen.getByText("OtroJugador")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Nueva búsqueda/i })).toBeInTheDocument();
  });
});
