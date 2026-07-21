import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CounterPick from "../CounterPick";

const mocks = vi.hoisted(() => ({
  useApiCallCount: 0,
  navigate: vi.fn(),
  success: vi.fn(),
  trackCounterPickUse: vi.fn(),
}));

const heroes = {
  1: { id: 1, name: "Haze", images: {} },
  2: { id: 2, name: "Seven", images: {} },
  3: { id: 3, name: "Kelvin", images: {} },
  4: { id: 4, name: "Warden", images: {} },
};

const counters = [
  { hero_id: 3, enemy_hero_id: 1, wins: 360, matches_played: 600 },
  { hero_id: 3, enemy_hero_id: 2, wins: 232, matches_played: 400 },
  { hero_id: 4, enemy_hero_id: 1, wins: 42, matches_played: 60 },
  { hero_id: 4, enemy_hero_id: 2, wins: 27, matches_played: 60 },
];

const banStats = [
  { hero_id: 3, ban_rate: 0.08 },
  { hero_id: 4, ban_rate: 0.03 },
];

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
  };
});

vi.mock("../../hooks/useApi", () => ({
  useApi: vi.fn(() => {
    const response =
      mocks.useApiCallCount % 2 === 0
        ? { data: counters, loading: false, error: null, refetch: vi.fn() }
        : { data: banStats, loading: false, error: null, refetch: vi.fn() };
    mocks.useApiCallCount += 1;
    return response;
  }),
}));

vi.mock("../../context/DataContext", () => ({
  useData: vi.fn(() => ({
    heroes: Object.values(heroes),
    heroesList: Object.values(heroes),
    heroMap: heroes,
    heroesLoading: false,
    heroesError: null,
    refetchHeroes: vi.fn(),
    heroStats: [
      { hero_id: 3, matches: 1200 },
      { hero_id: 4, matches: 900 },
    ],
    heroStatsList: [
      { hero_id: 3, matches: 1200 },
      { hero_id: 4, matches: 900 },
    ],
  })),
}));

vi.mock("../../components/common/Toast", () => ({
  useToast: () => ({ success: mocks.success, error: vi.fn() }),
}));

vi.mock("../../hooks/useAchievements", () => ({
  useAchievements: () => ({ trackCounterPickUse: mocks.trackCounterPickUse }),
}));

vi.mock("../../components/common/LoadingSkeleton", () => ({
  PageLoader: () => <div>Loading</div>,
}));

vi.mock("../../components/common/ErrorMessage", () => ({
  default: ({ error }) => <div>{String(error)}</div>,
}));

vi.mock("../../components/common/Breadcrumb", () => ({
  default: () => <nav aria-label="Navegación de migas de pan" />,
}));

vi.mock("../../components/common/ImageWithFallback", () => ({
  default: ({ alt, className }) => <img alt={alt} className={className} />,
}));

vi.mock("../../components/common/StatBar", () => ({
  WinRateIndicator: ({ winRate }) => <span>{winRate.toFixed(1)}%</span>,
}));

function renderCounterPick() {
  return render(
    <MemoryRouter>
      <CounterPick />
    </MemoryRouter>
  );
}

describe("CounterPick", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.useApiCallCount = 0;
    mocks.navigate.mockClear();
    mocks.success.mockClear();
    mocks.trackCounterPickUse.mockClear();
  });

  it("ranks recommendations by weighted matchup strength and confidence", async () => {
    renderCounterPick();

    fireEvent.click(screen.getByLabelText("Seleccionar Haze"));
    fireEvent.click(screen.getByLabelText("Seleccionar Seven"));

    const firstResult = document.querySelector(".cp-result-row");

    expect(firstResult).toHaveTextContent("Kelvin");
    expect(firstResult).toHaveTextContent("2/2 matchups");
    expect(firstResult).toHaveTextContent("Confianza Alta");
    expect(firstResult).toHaveTextContent("Mejor vs Haze");
    expect(firstResult).toHaveTextContent("Muy disputado");
    await waitFor(() => expect(mocks.trackCounterPickUse).toHaveBeenCalled());
  });
});
