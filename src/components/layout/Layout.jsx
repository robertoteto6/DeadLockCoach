import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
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
      <Sidebar />
      <main className="main-content" id="main-content">
        <Outlet />
      </main>
      <ScrollToTop />
      <OfflineIndicator />
    </div>
  );
}
