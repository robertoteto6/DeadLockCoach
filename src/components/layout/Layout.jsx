import { useState, useEffect, useMemo } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import ScrollToTop from "../common/ScrollToTop";
import OfflineIndicator from "../common/OfflineIndicator";
import ErrorBoundary from "../common/ErrorBoundary";
import { useScrollRestoration, useScrollToTopOnNavigate } from "../../hooks/useScrollRestoration";
import { useAchievements } from "../../hooks/useAchievements";
import Confetti from "../common/Confetti";
import "./Layout.css";

const pageTitles = {
  "/": "Dashboard",
  "/heroes": "Héroes",
  "/items": "Ítems",
  "/builds": "Builds",
  "/counter-pick": "Counter-Pick",
  "/leaderboard": "Leaderboard",
  "/profile": "Perfil",
  "/compare": "Comparador",
  "/live-game": "Juego en Directo",
  "/active-matches": "Partidas Activas",
  "/achievements": "Logros",
};

export default function Layout() {
  useScrollRestoration();
  useScrollToTopOnNavigate();
  const location = useLocation();
  const [customAnnouncement, setCustomAnnouncement] = useState(null);
  const { newAchievement, dismissNewAchievement } = useAchievements();

  const pageTitle = useMemo(() => {
    const segments = location.pathname.split("/").filter(Boolean);
    const base = segments[0] || "";
    const path = `/${base}`;
    if (base === "heroes" && segments.length > 1) return "Detalle de héroe";
    return pageTitles[path] || "Página";
  }, [location.pathname]);

  const defaultAnnouncement = useMemo(() => `Navegando a: ${pageTitle}`, [pageTitle]);

  const announcement =
    customAnnouncement?.pathname === location.pathname
      ? customAnnouncement.message
      : defaultAnnouncement;

  // Keep the browser tab title in sync with the current page / hero name
  useEffect(() => {
    const customTitle =
      customAnnouncement?.pathname === location.pathname
        ? customAnnouncement.message.replace(/^Navegando a:\s*/, "")
        : null;
    const title = customTitle || pageTitle;
    document.title = title ? `${title} · DeadLockCoach` : "DeadLockCoach";
  }, [customAnnouncement, location.pathname, pageTitle]);

  useEffect(() => {
    const handleUpdateTitle = (e) => {
      if (e.detail) {
        setCustomAnnouncement({
          pathname: location.pathname,
          message: `Navegando a: ${e.detail}`,
        });
      }
    };
    window.addEventListener("app-title-update", handleUpdateTitle);
    return () => window.removeEventListener("app-title-update", handleUpdateTitle);
  }, [location.pathname]);

  // Auto-dismiss achievements toast after 4.5s
  useEffect(() => {
    if (newAchievement) {
      const timer = setTimeout(() => {
        dismissNewAchievement();
      }, 4500);
      return () => clearTimeout(timer);
    }
  }, [newAchievement, dismissNewAchievement]);

  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content" id="main-content">
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>
        {/* Isolate page crashes so the sidebar stays usable; resets on navigation */}
        <ErrorBoundary variant="page" resetKey={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <ScrollToTop />
      <OfflineIndicator />

      {/* Global Achievement Alert Banner */}
      {newAchievement && (
        <div className="achievement-toast-container">
          <Confetti trigger={true} />
          <div className="achievement-toast glass-card glow-amber">
            <div className="achievement-toast-icon" aria-hidden="true">
              🏆
            </div>
            <div className="achievement-toast-content">
              <h4 className="achievement-toast-title">¡Logro Desbloqueado!</h4>
              <div className="achievement-toast-detail">
                <span className="achievement-detail-icon">{newAchievement.icon}</span>
                <div>
                  <strong>{newAchievement.name}</strong>
                  <p>{newAchievement.description}</p>
                </div>
              </div>
            </div>
            <button
              className="achievement-toast-close"
              onClick={dismissNewAchievement}
              aria-label="Cerrar notificación"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
