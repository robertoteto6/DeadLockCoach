import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Leaderboard from "../Leaderboard";

const mocks = vi.hoisted(() => ({
  useApi: vi.fn(),
}));

vi.mock("../../hooks/useApi", () => ({
  useApi: (...args) => mocks.useApi(...args),
}));

vi.mock("../../context/DataContext", () => ({
  useData: () => ({
    heroes: [
      { id: 1, name: "Haze", images: {} },
      { id: 2, name: "Seven", images: {} },
    ],
    heroesList: [
      { id: 1, name: "Haze", images: {} },
      { id: 2, name: "Seven", images: {} },
    ],
    heroMap: {
      1: { id: 1, name: "Haze", images: {} },
      2: { id: 2, name: "Seven", images: {} },
    },
    heroesLoading: false,
  }),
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

vi.mock("../../components/common/ImageWithFallback", () => ({
  default: ({ alt }) => <img alt={alt || ""} />,
}));

vi.mock("../../utils/exportData", () => ({
  exportLeaderboard: vi.fn(),
}));

const leaderboardRows = [
  {
    account_name: "ProPlayer",
    account_id: 111,
    rank: 1,
    badge_level: 10,
    ranked_rank: "Oracle",
    ranked_subrank: 3,
    top_hero_ids: [1],
  },
  {
    account_name: "Rookie",
    account_id: 222,
    rank: 2,
    badge_level: 4,
    ranked_rank: "Alchemist",
    top_hero_ids: [2],
  },
];

describe("Leaderboard page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useApi.mockImplementation((_fn, _deps, options = {}) => {
      if (options.enabled === false) {
        return { data: null, loading: false, error: null, refetch: vi.fn() };
      }
      return {
        data: leaderboardRows,
        loading: false,
        error: null,
        refetch: vi.fn(),
      };
    });
  });

  it("renders players and links to profile deep links", () => {
    render(
      <MemoryRouter>
        <Leaderboard />
      </MemoryRouter>
    );

    expect(screen.getByText("ProPlayer")).toBeInTheDocument();
    expect(screen.getByText("Rookie")).toBeInTheDocument();

    const link = screen.getByRole("link", { name: "ProPlayer" });
    expect(link.getAttribute("href")).toContain("/profile?id=111");
  });

  it("filters players by search text", async () => {
    render(
      <MemoryRouter>
        <Leaderboard />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText("Buscar jugador en el leaderboard"), {
      target: { value: "rook" },
    });

    await waitFor(() => {
      expect(screen.getByText("Rookie")).toBeInTheDocument();
      expect(screen.queryByText("ProPlayer")).not.toBeInTheDocument();
    });
  });
});
