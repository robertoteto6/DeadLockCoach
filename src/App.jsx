import { BrowserRouter, HashRouter, Routes, Route } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import Layout from './components/layout/Layout';
import ErrorBoundary from './components/common/ErrorBoundary';
import { ToastProvider } from './components/common/Toast';
import { TourProvider } from './components/common/TourContext';
import { PageLoader } from './components/common/LoadingSkeleton';
import { UpdateNotifier } from './components/common/UpdateNotifier';
import { DataProvider } from './context/DataContext';

const Router = typeof window !== 'undefined' && window.isElectron ? HashRouter : BrowserRouter;

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Heroes = lazy(() => import('./pages/Heroes'));
const HeroDetail = lazy(() => import('./pages/HeroDetail'));
const Items = lazy(() => import('./pages/Items'));
const Builds = lazy(() => import('./pages/Builds'));
const CounterPick = lazy(() => import('./pages/CounterPick'));
const Profile = lazy(() => import('./pages/Profile'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Compare = lazy(() => import('./pages/Compare'));
const LiveGame = lazy(() => import('./pages/LiveGame'));
const ActiveMatches = lazy(() => import('./pages/ActiveMatches'));
const NotFound = lazy(() => import('./pages/NotFound'));

function App() {
  return (
    <ErrorBoundary>
      <DataProvider>
        <TourProvider>
          <ToastProvider>
            <Router>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<Suspense fallback={<PageLoader />}><Dashboard /></Suspense>} />
                  <Route path="/heroes" element={<Suspense fallback={<PageLoader />}><Heroes /></Suspense>} />
                  <Route path="/heroes/:heroId" element={<Suspense fallback={<PageLoader />}><HeroDetail /></Suspense>} />
                  <Route path="/items" element={<Suspense fallback={<PageLoader />}><Items /></Suspense>} />
                  <Route path="/builds" element={<Suspense fallback={<PageLoader />}><Builds /></Suspense>} />
                  <Route path="/counter-pick" element={<Suspense fallback={<PageLoader />}><CounterPick /></Suspense>} />
                  <Route path="/leaderboard" element={<Suspense fallback={<PageLoader />}><Leaderboard /></Suspense>} />
                  <Route path="/profile" element={<Suspense fallback={<PageLoader />}><Profile /></Suspense>} />
                  <Route path="/compare" element={<Suspense fallback={<PageLoader />}><Compare /></Suspense>} />
                  <Route path="/live-game" element={<Suspense fallback={<PageLoader />}><LiveGame /></Suspense>} />
                  <Route path="/active-matches" element={<Suspense fallback={<PageLoader />}><ActiveMatches /></Suspense>} />
                  <Route path="*" element={<Suspense fallback={<PageLoader />}><NotFound /></Suspense>} />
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
