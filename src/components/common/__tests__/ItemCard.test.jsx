import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ItemCard from "../ItemCard";

vi.mock("../../../api/deadlockApi", () => ({
  getItemImageUrl: vi.fn(() => "/item.png"),
}));

vi.mock("../ImageWithFallback", () => ({
  default: ({ alt, className }) => <img alt={alt} className={className} />,
}));

vi.mock("../StatBar", () => ({
  WinRateIndicator: ({ winRate }) => <span>{winRate.toFixed(1)}%</span>,
}));

const item = {
  id: 10,
  name: "Headshot Booster",
  item_slot_type: 0,
  cost: 500,
  item_tier: 1,
};

describe("ItemCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders category from numeric slot types", () => {
    render(<ItemCard item={item} stats={{ matches: 100, wins: 55 }} />);

    expect(document.querySelector(".item-card--weapon")).toBeInTheDocument();
    expect(screen.getByText("Arma")).toBeInTheDocument();
    expect(screen.getByText("Tasa de victoria")).toBeInTheDocument();
    expect(screen.getByText("55.0%")).toBeInTheDocument();
  });

  it("keeps favorite clicks isolated from the card action", () => {
    const onClick = vi.fn();
    const onToggleFavorite = vi.fn();
    render(
      <ItemCard
        item={item}
        onClick={onClick}
        showFavorite
        isFavorite={false}
        onToggleFavorite={onToggleFavorite}
      />
    );

    fireEvent.click(screen.getByLabelText("Añadir Headshot Booster a favoritos"));

    expect(onToggleFavorite).toHaveBeenCalledWith(10);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("shows empty stats when match data is missing", () => {
    render(<ItemCard item={item} />);

    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
    expect(screen.queryByText("%")).not.toBeInTheDocument();
  });
});
