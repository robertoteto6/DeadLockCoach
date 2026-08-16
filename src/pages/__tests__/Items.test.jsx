import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Items from "../Items";

const mockSearchParams = {
  get: vi.fn(() => null),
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

const items = [
  {
    id: 10,
    name: "Headshot Booster",
    type: "upgrade",
    shopable: true,
    disabled: false,
    item_slot_type: "weapon",
    cost: 500,
  },
  {
    id: 11,
    name: "Extra Health",
    type: "upgrade",
    shopable: true,
    disabled: false,
    item_slot_type: "vitality",
    cost: 500,
  },
  {
    id: 12,
    name: "Spirit Strike",
    type: "upgrade",
    shopable: true,
    disabled: false,
    item_slot_type: "spirit",
    cost: 500,
  },
];

const itemStats = [
  { item_id: 10, matches: 1000, wins: 520 },
  { item_id: 11, matches: 900, wins: 450 },
  { item_id: 12, matches: 800, wins: 420 },
];

vi.mock("../../context/DataContext", () => ({
  useData: () => ({
    items,
    itemsLoading: false,
    itemsError: null,
    refetchItems: vi.fn(),
  }),
}));

vi.mock("../../hooks/useApi", () => ({
  useApi: () => ({
    data: itemStats,
    loading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock("../../hooks/useFavorites", () => ({
  useFavorites: () => ({
    favorites: { heroes: [], builds: [], items: [] },
    toggleItem: vi.fn(),
    isItemFavorite: () => false,
  }),
}));

vi.mock("../../hooks/useRecentItems", () => ({
  useRecentItems: () => ({ addRecentItem: vi.fn() }),
}));

vi.mock("../../components/common/Toast", () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() }),
}));

vi.mock("../../hooks/useKeyboardShortcuts", () => ({
  default: () => {},
}));

vi.mock("../../components/common/LoadingSkeleton", () => ({
  PageLoader: () => <div>Loading</div>,
}));

vi.mock("../../components/common/ErrorMessage", () => ({
  default: ({ error }) => <div>{String(error)}</div>,
}));

vi.mock("../../components/common/Breadcrumb", () => ({
  default: () => <nav aria-label="breadcrumb" />,
}));

vi.mock("../../components/common/Pagination", () => ({
  default: () => <div data-testid="items-pagination">pagination</div>,
}));

vi.mock("../../components/common/ItemCard", () => ({
  default: ({ item }) => <div>{item.name}</div>,
}));

vi.mock("../../components/common/StatBar", () => ({
  WinRateIndicator: ({ winRate }) => <span>{winRate.toFixed(1)}%</span>,
}));

vi.mock("../../api/deadlockApi", () => ({
  getItemStats: vi.fn(),
  getItemImageUrl: () => null,
}));

vi.mock("../../utils/exportItemsData", () => ({
  exportItems: vi.fn(),
  exportItemsJSON: vi.fn(),
}));

function renderItems() {
  return render(
    <MemoryRouter>
      <Items />
    </MemoryRouter>
  );
}

describe("Items page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams.get.mockReturnValue(null);
    mockSearchParams.toString.mockReturnValue("");
    localStorage.clear();
  });

  it("renders virtual table with items", () => {
    renderItems();
    expect(screen.getByRole("heading", { level: 1, name: /Ítems/i })).toBeInTheDocument();
    expect(screen.getByText("Headshot Booster")).toBeInTheDocument();
    expect(screen.getByText("Extra Health")).toBeInTheDocument();
    expect(screen.getByText(/Scroll virtual/i)).toBeInTheDocument();
  });

  it("filters items by search", async () => {
    renderItems();
    const search = screen.getByLabelText(/Buscar ítem/i);
    fireEvent.change(search, { target: { value: "spirit" } });

    await waitFor(() => {
      expect(screen.getByText("Spirit Strike")).toBeInTheDocument();
      expect(screen.queryByText("Headshot Booster")).not.toBeInTheDocument();
    });
  });

  it("shows empty state when no items match and can clear filters", async () => {
    renderItems();
    fireEvent.change(screen.getByLabelText(/Buscar ítem/i), {
      target: { value: "no-match-xyz" },
    });

    await waitFor(() => {
      expect(screen.getByText("No se encontraron ítems")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Ver todos los ítems/i }));
    await waitFor(() => {
      expect(screen.getByText("Headshot Booster")).toBeInTheDocument();
    });
  });

  it("renders grid cards with pagination outside the grid", () => {
    renderItems();
    fireEvent.click(screen.getByRole("button", { name: /Vista de cuadrícula/i }));

    const grid = document.querySelector(".grid-items");
    expect(grid).toBeInTheDocument();
    expect(screen.getByText("Headshot Booster")).toBeInTheDocument();
    expect(grid.querySelector('[data-testid="items-pagination"]')).toBeNull();
  });
});
