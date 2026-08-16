import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import HeroCard from "../HeroCard";

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  info: vi.fn(),
  toggleHero: vi.fn(),
  isHeroFavorite: vi.fn(() => false),
  getHeroStats: vi.fn(() => Promise.resolve([])),
}));

vi.mock("../../../api/deadlockApi", () => ({
  getHeroImageUrl: vi.fn(() => "/hero.png"),
  getHeroStats: mocks.getHeroStats,
}));

vi.mock("../../../hooks/useFavorites", () => ({
  useFavorites: () => ({
    isHeroFavorite: mocks.isHeroFavorite,
    toggleHero: mocks.toggleHero,
  }),
}));

vi.mock("../Toast", () => ({
  useToast: () => ({
    success: mocks.success,
    info: mocks.info,
  }),
}));

vi.mock("../ImageWithFallback", () => ({
  default: ({ alt, className }) => <img alt={alt} className={className} />,
}));

const hero = { id: 1, name: "Haze", images: {} };
const stats = {
  hero_id: 1,
  wins: 55,
  matches: 100,
  total_kills: 800,
  total_deaths: 400,
  total_assists: 600,
};

describe("HeroCard", () => {
  beforeEach(() => {
    mocks.success.mockClear();
    mocks.info.mockClear();
    mocks.toggleHero.mockClear();
    mocks.isHeroFavorite.mockReturnValue(false);
    mocks.getHeroStats.mockClear();
  });

  it("opens the hero in normal mode", () => {
    const onClick = vi.fn();
    const onCompareToggle = vi.fn();
    render(
      <HeroCard hero={hero} stats={stats} onClick={onClick} onCompareToggle={onCompareToggle} />
    );

    // Activation lives on the inner main button (article is not the interactive target).
    fireEvent.click(screen.getByRole("button", { name: "Ver detalles de Haze" }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onCompareToggle).not.toHaveBeenCalled();
  });

  it("toggles compare selection instead of opening the hero in compare mode", () => {
    const onClick = vi.fn();
    const onCompareToggle = vi.fn();
    render(
      <HeroCard
        hero={hero}
        stats={stats}
        onClick={onClick}
        compareMode
        selected
        onCompareToggle={onCompareToggle}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Deseleccionar Haze para comparar" }));

    expect(onCompareToggle).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("applies the cinematic role accent class", () => {
    render(<HeroCard hero={hero} stats={stats} />);
    expect(document.querySelector(".hero-card--carries")).toBeInTheDocument();
    expect(screen.getByText("Carry")).toBeInTheDocument();
    expect(screen.getByText("55.0%")).toBeInTheDocument();
  });

  it("keeps favorite clicks isolated while compare mode is active", () => {
    const onCompareToggle = vi.fn();
    render(
      <HeroCard
        hero={hero}
        stats={stats}
        showFavorite
        compareMode
        onCompareToggle={onCompareToggle}
      />
    );

    fireEvent.click(screen.getByLabelText("Añadir Haze a favoritos"));

    expect(mocks.toggleHero).toHaveBeenCalledWith(hero.id);
    expect(onCompareToggle).not.toHaveBeenCalled();
  });

  it("applies the compact class and tag button when requested", () => {
    const onManageTags = vi.fn();
    render(<HeroCard hero={hero} stats={stats} compact onManageTags={onManageTags} />);

    expect(document.querySelector(".hero-card--compact")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Gestionar etiquetas de Haze"));
    expect(onManageTags).toHaveBeenCalledWith(hero.id);
  });
});
