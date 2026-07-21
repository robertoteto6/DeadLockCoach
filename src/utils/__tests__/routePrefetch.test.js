import { afterEach, describe, expect, it, vi } from "vitest";

describe("routePrefetch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("exposes known route importer names", async () => {
    const { getRouteImporterNames } = await import("../routePrefetch");
    const names = getRouteImporterNames();
    expect(names).toContain("heroes");
    expect(names).toContain("liveGame");
    expect(names).toContain("leaderboard");
  });

  it("deduplicates prefetch attempts for the same route", async () => {
    const { getPrefetchedRoutes, prefetchRoute } = await import("../routePrefetch");
    prefetchRoute("heroes");
    prefetchRoute("heroes");
    expect(getPrefetchedRoutes().filter((name) => name === "heroes")).toEqual(["heroes"]);
  });

  it("schedules idle prefetch with requestIdleCallback when available", async () => {
    const ric = vi.fn((cb) => {
      cb({ timeRemaining: () => 50, didTimeout: false });
      return 1;
    });
    window.requestIdleCallback = ric;

    const { getPrefetchedRoutes, scheduleIdlePrefetch } = await import("../routePrefetch");
    scheduleIdlePrefetch(["heroes", "items"]);

    expect(ric).toHaveBeenCalled();
    expect(getPrefetchedRoutes()).toEqual(expect.arrayContaining(["heroes"]));
  });

  it("ignores unknown route names", async () => {
    const { getPrefetchedRoutes, prefetchRoute } = await import("../routePrefetch");
    const before = getPrefetchedRoutes().length;
    prefetchRoute("not-a-real-route");
    expect(getPrefetchedRoutes().length).toBe(before);
  });
});
