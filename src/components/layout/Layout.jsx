import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import SkipLink from '../common/SkipLink';
import ScrollToTop from '../common/ScrollToTop';
import OfflineIndicator from '../common/OfflineIndicator';
import { useScrollRestoration, useScrollToTopOnNavigate } from '../../hooks/useScrollRestoration';
import './Layout.css';

export default function Layout() {
  const location = useLocation();
  useScrollRestoration();
  useScrollToTopOnNavigate();

  return (
    <div className="app-layout">
      <SkipLink />
      <Sidebar />
      <main className="main-content" id="main-content">
        <Outlet key={location.pathname} />
      </main>
      <ScrollToTop />
      <OfflineIndicator />
    </div>
  );
}
