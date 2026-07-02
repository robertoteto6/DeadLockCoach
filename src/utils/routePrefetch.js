const routeImporters = {
  dashboard: () => import("../pages/Dashboard"),
  heroes: () => import("../pages/Heroes"),
  heroDetail: () => import("../pages/HeroDetail"),
  items: () => import("../pages/Items"),
  builds: () => import("../pages/Builds"),
  counterPick: () => import("../pages/CounterPick"),
  leaderboard: () => import("../pages/Leaderboard"),
  profile: () => import("../pages/Profile"),
  achievements: () => import("../pages/Achievements"),
  compare: () => import("../pages/Compare"),
  liveGame: () => import("../pages/LiveGame"),
  activeMatches: () => import("../pages/ActiveMatches"),
};

const prefetchedRoutes = new Set();

export function prefetchRoute(routeName) {
  if (prefetchedRoutes.has(routeName)) return;
  
  const importer = routeImporters[routeName];
  if (importer) {
    prefetchedRoutes.add(routeName);
    importer().catch(() => {
      prefetchedRoutes.delete(routeName);
    });
  }
}

export function prefetchAllRoutes() {
  Object.keys(routeImporters).forEach(prefetchRoute);
}

export function getPrefetchedRoutes() {
  return Array.from(prefetchedRoutes);
}