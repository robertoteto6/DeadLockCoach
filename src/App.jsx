import { BrowserRouter, HashRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import Layout from "./components/layout/Layout";
import ErrorBoundary from "./components/common/ErrorBoundary";
import { ToastProvider } from "./components/common/Toast";
import { TourProvider } from "./components/common/TourContext";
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

const Router = typeof window !== "undefined" && window.isElectron ? HashRouter : BrowserRouter;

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

function App() {
  return (
    <ErrorBoundary>
      <DataProvider>
        <TourProvider>
          <ToastProvider>
            <Router>
              <Routes>
                <Route element={<Layout />}>
                  <Route
                    path="/"
                    element={
                      <LazyRoute fallback={routeFallbacks.dashboard}>
                        <Dashboard />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/heroes"
                    element={
                      <LazyRoute fallback={routeFallbacks.heroes}>
                        <Heroes />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/heroes/:heroId"
                    element={
                      <LazyRoute fallback={routeFallbacks.heroDetail}>
                        <HeroDetail />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/items"
                    element={
                      <LazyRoute fallback={routeFallbacks.items}>
                        <Items />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/builds"
                    element={
                      <LazyRoute fallback={routeFallbacks.builds}>
                        <Builds />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/counter-pick"
                    element={
                      <LazyRoute fallback={routeFallbacks.counterPick}>
                        <CounterPick />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/leaderboard"
                    element={
                      <LazyRoute fallback={routeFallbacks.leaderboard}>
                        <Leaderboard />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <LazyRoute fallback={routeFallbacks.profile}>
                        <Profile />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/achievements"
                    element={
                      <LazyRoute fallback={routeFallbacks.achievements}>
                        <Achievements />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/compare"
                    element={
                      <LazyRoute fallback={routeFallbacks.compare}>
                        <Compare />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/live-game"
                    element={
                      <LazyRoute>
                        <LiveGame />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="/active-matches"
                    element={
                      <LazyRoute fallback={routeFallbacks.activeMatches}>
                        <ActiveMatches />
                      </LazyRoute>
                    }
                  />
                  <Route
                    path="*"
                    element={
                      <LazyRoute>
                        <NotFound />
                      </LazyRoute>
                    }
                  />
                </Route>
              </Routes>
            </Router>
            <UpdateNotifier />
          </ToastProvider>
        </TourProvider>
      </DataProvider>
    </ErrorBoundary>
  );
}

export default App;
