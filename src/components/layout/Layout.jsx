import { useState, useEffect, useMemo } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import ScrollToTop from "../common/ScrollToTop";
import OfflineIndicator from "../common/OfflineIndicator";
import ErrorBoundary from "../common/ErrorBoundary";
import { useScrollRestoration, useScrollToTopOnNavigate } from "../../hooks/useScrollRestoration";
import { useAchievements } from "../../hooks/useAchievements";
import { useData } from "../../context/DataContext";
import { useI18n } from "../../i18n/I18nProvider";
import Confetti from "../common/Confetti";
import "./Layout.css";

export default function Layout() {
  const { t } = useI18n();
  const pageTitles = useMemo(
    () => ({
      "/": t("nav.home"),
      "/heroes": t("nav.heroes"),
      "/items": t("nav.items"),
      "/builds": t("nav.builds"),
      "/counter-pick": t("nav.counterPick"),
      "/leaderboard": t("nav.leaderboard"),
      "/profile": t("nav.profile"),
      "/compare": t("nav.compare"),
      "/live-game": t("nav.liveGame"),
      "/active-matches": t("nav.activeMatches"),
      "/achievements": t("nav.achievements"),
    }),
    [t]
  );
  useScrollRestoration();
  useScrollToTopOnNavigate();
  const location = useLocation();
  const [customAnnouncement, setCustomAnnouncement] = useState(null);
  const { heroesList } = useData();
  const { newAchievement, dismissNewAchievement } = useAchievements({
    heroCount: Array.isArray(heroesList) ? heroesList.length : 0,
  });

  const pageTitle = useMemo(() => {
    const segments = location.pathname.split("/").filter(Boolean);
    const base = segments[0] || "";
    const path = `/${base}`;
    if (base === "heroes" && segments.length > 1) return t("nav.heroDetail");
    return pageTitles[path] || t("nav.page");
  }, [location.pathname, pageTitles, t]);

  const defaultAnnouncement = useMemo(() => t("nav.navigatingTo", { page: pageTitle }), [pageTitle, t]);

  const announcement =
    customAnnouncement?.pathname === location.pathname
      ? customAnnouncement.message
      : defaultAnnouncement;

  // Keep the browser tab title in sync with the current page / hero name
  useEffect(() => {
    const customTitle =
      customAnnouncement?.pathname === location.pathname
        ? customAnnouncement.message.replace(/^Navegando a:\s*|^Navigating to:\s*/i, "")
        : null;
    const title = customTitle || pageTitle;
    document.title = title ? t("app.title", { page: title }) : t("app.defaultTitle");
  }, [customAnnouncement, location.pathname, pageTitle, t]);

  useEffect(() => {
    const handleUpdateTitle = (e) => {
      if (e.detail) {
        setCustomAnnouncement({
          pathname: location.pathname,
          message: t("nav.navigatingTo", { page: e.detail }),
        });
      }
    };
    window.addEventListener("app-title-update", handleUpdateTitle);
    return () => window.removeEventListener("app-title-update", handleUpdateTitle);
  }, [location.pathname, t]);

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
              <h4 className="achievement-toast-title">{t("achievements.unlocked")}</h4>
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
              aria-label={t("toast.close")}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
