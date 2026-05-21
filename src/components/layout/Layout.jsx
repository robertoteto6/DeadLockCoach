import { useState, useEffect, useMemo } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import ScrollToTop from "../common/ScrollToTop";
import OfflineIndicator from "../common/OfflineIndicator";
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
  const [customAnnouncement, setCustomAnnouncement] = useState("");
  const { newAchievement, dismissNewAchievement } = useAchievements();

  const defaultAnnouncement = useMemo(() => {
    const base = location.pathname.split("/")[1];
    const path = "/" + base;
    const title = pageTitles[path] || (base === "heroes" ? "Detalle de héroe" : "Página");
    return `Navegando a: ${title}`;
  }, [location.pathname]);

  const announcement = customAnnouncement || defaultAnnouncement;

  useEffect(() => {
    const handleUpdateTitle = (e) => {
      if (e.detail) {
        setCustomAnnouncement(`Navegando a: ${e.detail}`);
      }
    };
    window.addEventListener("app-title-update", handleUpdateTitle);
    return () => window.removeEventListener("app-title-update", handleUpdateTitle);
  }, []);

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
        <Outlet />
      </main>
      <ScrollToTop />
      <OfflineIndicator />

      {/* Global Achievement Alert Banner */}
      {newAchievement && (
        <div className="achievement-toast-container">
          <Confetti trigger={true} />
          <div className="achievement-toast glass-card glow-amber">
            <div className="achievement-toast-icon">🏆</div>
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
