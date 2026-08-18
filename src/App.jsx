import { createBrowserRouter, createHashRouter, RouterProvider, Outlet, useNavigation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import Layout from "./components/layout/Layout";
import ErrorBoundary from "./components/common/ErrorBoundary";
import { ToastProvider } from "./components/common/Toast";
import { TourProvider } from "./components/common/TourContext";
import NavigationProgress from "./components/common/NavigationProgress";
import SkipLink from "./components/common/SkipLink";
import RouteError from "./components/common/RouteError";
import {
  DashboardSkeleton,
  HeroCardSkeleton,
  ItemCardSkeleton,
  PageLoader,
  StatBarSkeleton,
  TableRowSkeleton,
} from "./components/common/LoadingSkeleton";
import { UpdateNotifier } from "./components/common/UpdateNotifier";
import { DataProvider } from "./context/DataContext";
import { I18nProvider } from "./i18n/I18nProvider";
import { scheduleIdlePrefetch } from "./utils/routePrefetch";

const isElectron = typeof window !== "undefined" && window.isElectron;
const createRouter = isElectron ? createHashRouter : createBrowserRouter;

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Heroes = lazy(() => import("./pages/Heroes"));
const HeroDetail = lazy(() => import("./pages/HeroDetail"));
const Items = lazy(() => import("./pages/Items"));
const Builds = lazy(() => import("./pages/Builds"));
const CounterPick = lazy(() => import("./pages/CounterPick"));
const Profile = lazy(() => import("./pages/Profile"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const Compare = lazy(() => import("./pages/Compare"));
const LiveGame = lazy(() => import("./pages/LiveGame"));
const ActiveMatches = lazy(() => import("./pages/ActiveMatches"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Achievements = lazy(() => import("./pages/Achievements"));

function GridFallback({ children, className = "grid-heroes" }) {
  return <div className={className}>{children}</div>;
}

function TableFallback({ rows = 5, cols = 4 }) {
  return (
    <div className="page-content animate-in">
      <div className="glass-card" style={{ padding: "var(--space-lg)" }}>
        {Array.from({ length: rows }).map((_, index) => (
          <TableRowSkeleton key={index} cols={cols} />
        ))}
      </div>
    </div>
  );
}

function HeroDetailFallback() {
  return (
    <div className="page-content animate-in">
      <div className="glass-card" style={{ padding: "var(--space-lg)" }}>
        {Array.from({ length: 4 }).map((_, index) => (
          <StatBarSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

function ProfileFallback() {
  return (
    <div className="page-content animate-in">
      <div
        className="glass-card"
        style={{ padding: "var(--space-lg)", marginBottom: "var(--space-lg)" }}
      >
        {Array.from({ length: 3 }).map((_, index) => (
          <StatBarSkeleton key={index} />
        ))}
      </div>
      <GridFallback>
        {Array.from({ length: 4 }).map((_, index) => (
          <HeroCardSkeleton key={index} />
        ))}
      </GridFallback>
    </div>
  );
}

const routeFallbacks = {
  dashboard: <DashboardSkeleton />,
  heroes: (
    <GridFallback>
      {Array.from({ length: 8 }).map((_, index) => (
        <HeroCardSkeleton key={index} />
      ))}
    </GridFallback>
  ),
  heroDetail: <HeroDetailFallback />,
  items: (
    <GridFallback className="grid-items">
      {Array.from({ length: 8 }).map((_, index) => (
        <ItemCardSkeleton key={index} />
      ))}
    </GridFallback>
  ),
  builds: <TableFallback rows={5} cols={5} />,
  counterPick: <TableFallback rows={5} cols={4} />,
  leaderboard: <TableFallback rows={8} cols={5} />,
  profile: <ProfileFallback />,
  compare: (
    <GridFallback>
      {Array.from({ length: 4 }).map((_, index) => (
        <HeroCardSkeleton key={index} />
      ))}
    </GridFallback>
  ),
  activeMatches: <TableFallback rows={5} cols={4} />,
  achievements: (
    <div className="page-content animate-in">
      <div className="glass-card" style={{ padding: "var(--space-lg)" }}>
        {Array.from({ length: 4 }).map((_, index) => (
          <StatBarSkeleton key={index} />
        ))}
      </div>
    </div>
  ),
  default: <PageLoader />,
};

function LazyRoute({ children, fallback = routeFallbacks.default }) {
  return <Suspense fallback={fallback}>{children}</Suspense>;
}

function RootLayout() {
  const navigation = useNavigation();
  return (
    <>
      <NavigationProgress isNavigating={navigation.state !== "idle"} />
      <Outlet />
    </>
  );
}

const router = createRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      {
        element: <Layout />,
        children: [
          {
            index: true,
            element: (
              <LazyRoute fallback={routeFallbacks.dashboard}>
                <Dashboard />
              </LazyRoute>
            ),
          },
          {
            path: "heroes",
            element: (
              <LazyRoute fallback={routeFallbacks.heroes}>
                <Heroes />
              </LazyRoute>
            ),
          },
          {
            path: "heroes/:heroId",
            element: (
              <LazyRoute fallback={routeFallbacks.heroDetail}>
                <HeroDetail />
              </LazyRoute>
            ),
          },
          {
            path: "items",
            element: (
              <LazyRoute fallback={routeFallbacks.items}>
                <Items />
              </LazyRoute>
            ),
          },
          {
            path: "builds",
            element: (
              <LazyRoute fallback={routeFallbacks.builds}>
                <Builds />
              </LazyRoute>
            ),
          },
          {
            path: "counter-pick",
            element: (
              <LazyRoute fallback={routeFallbacks.counterPick}>
                <CounterPick />
              </LazyRoute>
            ),
          },
          {
            path: "leaderboard",
            element: (
              <LazyRoute fallback={routeFallbacks.leaderboard}>
                <Leaderboard />
              </LazyRoute>
            ),
          },
          {
            path: "profile",
            element: (
              <LazyRoute fallback={routeFallbacks.profile}>
                <Profile />
              </LazyRoute>
            ),
          },
          {
            path: "achievements",
            element: (
              <LazyRoute fallback={routeFallbacks.achievements}>
                <Achievements />
              </LazyRoute>
            ),
          },
          {
            path: "compare",
            element: (
              <LazyRoute fallback={routeFallbacks.compare}>
                <Compare />
              </LazyRoute>
            ),
          },
          {
            path: "live-game",
            element: (
              <LazyRoute>
                <LiveGame />
              </LazyRoute>
            ),
          },
          {
            path: "active-matches",
            element: (
              <LazyRoute fallback={routeFallbacks.activeMatches}>
                <ActiveMatches />
              </LazyRoute>
            ),
          },
          {
            path: "*",
            element: (
              <LazyRoute>
                <NotFound />
              </LazyRoute>
            ),
          },
        ],
      },
    ],
  },
]);

function App() {
  useEffect(() => {
    scheduleIdlePrefetch();
  }, []);

  return (
    <ErrorBoundary>
      <I18nProvider>
        <DataProvider>
          <TourProvider>
            <ToastProvider>
              <SkipLink />
              <RouterProvider router={router} />
              <UpdateNotifier />
            </ToastProvider>
          </TourProvider>
        </DataProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}

export default App;
