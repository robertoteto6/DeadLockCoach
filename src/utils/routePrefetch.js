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

/** Popular routes first so idle prefetch prioritizes what users open most. */
const IDLE_PREFETCH_ORDER = [
  "liveGame",
  "heroes",
  "items",
  "counterPick",
  "builds",
  "compare",
  "leaderboard",
  "profile",
  "activeMatches",
  "achievements",
  "dashboard",
  "heroDetail",
];

const prefetchedRoutes = new Set();
let idlePrefetchScheduled = false;

export function prefetchRoute(routeName) {
  if (!routeName || prefetchedRoutes.has(routeName)) return;

  const importer = routeImporters[routeName];
  if (!importer) return;

  prefetchedRoutes.add(routeName);
  importer().catch(() => {
    prefetchedRoutes.delete(routeName);
  });
}

export function prefetchAllRoutes() {
  Object.keys(routeImporters).forEach(prefetchRoute);
}

/**
 * Prefetch route chunks during browser idle time to speed up first navigation.
 * Safe to call multiple times; only schedules once per session.
 */
export function scheduleIdlePrefetch(order = IDLE_PREFETCH_ORDER) {
  if (typeof window === "undefined" || idlePrefetchScheduled) return;
  idlePrefetchScheduled = true;

  const queue = order.filter((name) => routeImporters[name]);
  let index = 0;

  const pump = (deadline) => {
    const hasDeadline = deadline && typeof deadline.timeRemaining === "function";
    while (index < queue.length) {
      if (hasDeadline && deadline.timeRemaining() < 8 && !deadline.didTimeout) break;
      prefetchRoute(queue[index]);
      index += 1;
      // One chunk per idle slice keeps main thread responsive on low-end devices
      if (hasDeadline) break;
    }

    if (index >= queue.length) return;

    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(pump, { timeout: 2500 });
    } else {
      window.setTimeout(() => pump({ timeRemaining: () => 12, didTimeout: false }), 200);
    }
  };

  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(pump, { timeout: 3000 });
  } else {
    window.setTimeout(() => pump({ timeRemaining: () => 12, didTimeout: false }), 400);
  }
}

export function getPrefetchedRoutes() {
  return Array.from(prefetchedRoutes);
}

export function getRouteImporterNames() {
  return Object.keys(routeImporters);
}
