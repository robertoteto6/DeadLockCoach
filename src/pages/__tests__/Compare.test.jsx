import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Compare from "../Compare";

const mockSearchParams = {
  get: vi.fn(),
  toString: vi.fn(() => ""),
};
const mockSetSearchParams = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useSearchParams: () => [mockSearchParams, mockSetSearchParams],
  };
});

const heroes = {
  1: { id: 1, name: "Haze", images: {} },
  2: { id: 2, name: "Seven", images: {} },
  3: { id: 3, name: "Kelvin", images: {} },
};

const stats = {
  1: { hero_id: 1, matches: 100, wins: 55, total_kills: 500, total_deaths: 400, total_assists: 300, total_player_damage: 10000, total_last_hits: 150 },
  2: { hero_id: 2, matches: 100, wins: 50, total_kills: 400, total_deaths: 400, total_assists: 400, total_player_damage: 12000, total_last_hits: 200 },
  3: { hero_id: 3, matches: 100, wins: 45, total_kills: 300, total_deaths: 400, total_assists: 500, total_player_damage: 8000, total_last_hits: 100 },
};

vi.mock("../../context/DataContext", () => ({
  useData: vi.fn(() => ({
    heroes: Object.values(heroes),
    heroesList: Object.values(heroes),
    heroMap: heroes,
    heroStats: Object.values(stats),
    heroStatsList: Object.values(stats),
    statsMap: stats,
    heroesLoading: false,
    statsLoading: false,
    heroesError: null,
    statsError: null,
    refetchHeroes: vi.fn(),
    refetchStats: vi.fn(),
  })),
}));

vi.mock("../../components/common/Toast", () => ({
  useToast: () => ({ error: vi.fn(), success: vi.fn(), info: vi.fn() }),
}));

vi.mock("../../hooks/useAchievements", () => ({
  useAchievements: () => ({ trackComparison: vi.fn() }),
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

function renderCompare() {
  return render(
    <MemoryRouter>
      <Compare />
    </MemoryRouter>
  );
}

describe("Compare Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams.get.mockImplementation(() => null);
  });

  it("renders the list of heroes to select", () => {
    renderCompare();
    expect(screen.getByText("Haze")).toBeInTheDocument();
    expect(screen.getByText("Seven")).toBeInTheDocument();
    expect(screen.getByText("Kelvin")).toBeInTheDocument();
  });

  it("updates search parameters when clicking a hero to compare", () => {
    mockSearchParams.get.mockImplementation((key) => {
      if (key === "heroes") return null;
      return null;
    });

    renderCompare();
    fireEvent.click(screen.getByText("Haze"));
    expect(mockSetSearchParams).toHaveBeenCalledWith({ heroes: "1" }, { replace: true });
  });

  it("correctly computes best and worst values when multiple heroes are compared", () => {
    mockSearchParams.get.mockImplementation((key) => {
      if (key === "heroes") return "1,2";
      return null;
    });

    renderCompare();

    // Haze (1) has 55% win rate (best), Seven (2) has 50% (worst)
    // In our component, we render WinRateIndicator as text: 55.0% and 50.0%
    expect(screen.getByText("55.0%")).toBeInTheDocument();
    expect(screen.getByText("50.0%")).toBeInTheDocument();

    const bestCells = document.querySelectorAll(".compare-best");
    const worstCells = document.querySelectorAll(".compare-worst");

    expect(bestCells.length).toBeGreaterThan(0);
    expect(worstCells.length).toBeGreaterThan(0);
  });

  it("keeps selected heroes without stats in the comparison table", () => {
    mockSearchParams.get.mockImplementation((key) => {
      if (key === "heroes") return "1,99";
      return null;
    });

    renderCompare();

    expect(screen.getAllByText("Haze").length).toBeGreaterThan(0);
    expect(screen.getByText("Héroe #99")).toBeInTheDocument();
    expect(screen.getByText("Sin estadísticas")).toBeInTheDocument();
  });
});
