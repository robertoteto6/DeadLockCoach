import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import Layout from './components/layout/Layout';
import ErrorBoundary from './components/common/ErrorBoundary';
import { ToastProvider } from './components/common/Toast';
import { PageLoader } from './components/common/LoadingSkeleton';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Heroes = lazy(() => import('./pages/Heroes'));
const HeroDetail = lazy(() => import('./pages/HeroDetail'));
const Items = lazy(() => import('./pages/Items'));
const Builds = lazy(() => import('./pages/Builds'));
const CounterPick = lazy(() => import('./pages/CounterPick'));
const Profile = lazy(() => import('./pages/Profile'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Compare = lazy(() => import('./pages/Compare'));
const NotFound = lazy(() => import('./pages/NotFound'));

function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <BrowserRouter>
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
              <Route path="*" element={<Suspense fallback={<PageLoader />}><NotFound /></Suspense>} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
