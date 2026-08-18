import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Heroes from "../Heroes";

const mockSearchParams = {
  get: vi.fn(() => null),
  toString: vi.fn(() => ""),
};
const mockSetSearchParams = vi.fn();
const mockNavigate = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useSearchParams: () => [mockSearchParams, mockSetSearchParams],
    useNavigate: () => mockNavigate,
  };
});

const heroes = [
  { id: 1, name: "Haze", images: {} },
  { id: 2, name: "Abrams", images: {} },
  { id: 3, name: "Lash", images: {} },
];

const statsMap = {
  1: { hero_id: 1, matches: 200, wins: 110, total_kills: 400, total_deaths: 200, total_assists: 300 },
  2: { hero_id: 2, matches: 180, wins: 90, total_kills: 200, total_deaths: 180, total_assists: 250 },
  3: { hero_id: 3, matches: 150, wins: 80, total_kills: 300, total_deaths: 150, total_assists: 100 },
};

vi.mock("../../context/DataContext", () => ({
  useData: () => ({
    heroes,
    heroesList: heroes,
    heroStats: Object.values(statsMap),
    statsMap,
    heroesLoading: false,
    statsLoading: false,
    heroesError: null,
    statsError: null,
    refetchHeroes: vi.fn(),
    refetchStats: vi.fn(),
  }),
}));

vi.mock("../../hooks/useFavorites", () => ({
  useFavorites: () => ({
    favorites: { heroes: [], builds: [], items: [] },
    isHeroFavorite: () => false,
  }),
}));

vi.mock("../../hooks/useCustomTags", () => ({
  useCustomTags: () => ({
    addTag: vi.fn(),
    removeTag: vi.fn(),
    getItemTags: () => [],
    getAllTags: () => [],
  }),
}));

vi.mock("../../hooks/useAchievements", () => ({
  useAchievements: () => ({ trackPresetCreated: vi.fn() }),
}));

vi.mock("../../components/common/Toast", () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() }),
}));

vi.mock("../../hooks/useKeyboardShortcuts", () => ({
  default: () => {},
}));

vi.mock("../../hooks/useModalTransition", () => ({
  default: () => ({ visible: false, entered: false }),
}));

vi.mock("../../components/common/HeroCard", () => ({
  default: ({ hero, onClick }) => (
    <button type="button" onClick={onClick}>
      {hero.name}
    </button>
  ),
}));

vi.mock("../../components/common/LoadingSkeleton", () => ({
  HeroCardSkeleton: () => <div>skeleton</div>,
}));

vi.mock("../../components/common/ErrorMessage", () => ({
  default: ({ error }) => <div>{String(error)}</div>,
}));

vi.mock("../../components/common/Breadcrumb", () => ({
  default: () => <nav aria-label="breadcrumb" />,
}));

vi.mock("../../components/common/Pagination", () => ({
  default: () => null,
}));

vi.mock("../../components/common/Confetti", () => ({
  default: () => null,
}));

vi.mock("../../utils/exportData", () => ({
  exportHeroes: vi.fn(),
  exportHeroesJSON: vi.fn(),
}));

function renderHeroes() {
  return render(
    <MemoryRouter>
      <Heroes />
    </MemoryRouter>
  );
}

describe("Heroes page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams.get.mockReturnValue(null);
    mockSearchParams.toString.mockReturnValue("");
    localStorage.clear();
  });

  it("renders heroes from context", () => {
    renderHeroes();
    expect(screen.getByRole("heading", { name: /Héroes/i })).toBeInTheDocument();
    expect(screen.getByText("Haze")).toBeInTheDocument();
    expect(screen.getByText("Abrams")).toBeInTheDocument();
    expect(screen.getByText("Lash")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Carry" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tanque" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Asesino" })).toBeInTheDocument();
  });

  it("navigates to hero detail when a card is clicked", () => {
    renderHeroes();
    fireEvent.click(screen.getByText("Haze"));
    expect(mockNavigate).toHaveBeenCalledWith("/heroes/1");
  });

  it("shows empty state with assassin quick filter when nothing matches", async () => {
    renderHeroes();
    const search = screen.getByLabelText(/buscar héroe/i);
    fireEvent.change(search, { target: { value: "zzzz-no-existe" } });

    await waitFor(() => {
      expect(screen.getByText(/No se encontraron héroes/i)).toBeInTheDocument();
    });

    const emptyState = screen.getByText(/No se encontraron héroes/i).closest(".empty-state");
    expect(emptyState).toBeTruthy();
    fireEvent.click(within(emptyState).getByRole("button", { name: /Asesino/i }));

    await waitFor(() => {
      expect(screen.getByText("Lash")).toBeInTheDocument();
    });
  });

  it("marks the grid view toggle as pressed", () => {
    renderHeroes();
    expect(screen.getByRole("button", { name: /Vista de cuadrícula/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });
});
