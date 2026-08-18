import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";
import "./NotFound.css";

export default function NotFound() {
  const { t } = useI18n();
  const suggestedLinks = [
    { to: "/heroes", icon: "⚔️", label: t("nav.heroes") },
    { to: "/items", icon: "🛒", label: t("nav.items") },
    { to: "/builds", icon: "🔧", label: t("nav.builds") },
    { to: "/counter-pick", icon: "🛡️", label: t("nav.counterPick") },
    { to: "/leaderboard", icon: "🏆", label: t("nav.leaderboard") },
    { to: "/profile", icon: "👤", label: t("nav.profile") },
    { to: "/compare", icon: "📊", label: t("nav.compare") },
    { to: "/live-game", icon: "🎮", label: t("nav.liveGame") },
    { to: "/active-matches", icon: "🔴", label: t("nav.activeMatches") },
    { to: "/achievements", icon: "🎖️", label: t("nav.achievements") },
  ];

  return (
    <div className="not-found">
      <div className="not-found-content glass-card">
        <span className="not-found-icon" aria-hidden="true">
          🔍
        </span>
        <h1>404</h1>
        <h2>{t("notFound.title")}</h2>
        <p>{t("notFound.body")}</p>

        <Link to="/" className="btn btn-primary not-found-home-btn">
          {t("notFound.home")}
        </Link>

        <div className="not-found-links">
          <p className="not-found-links-title">{t("notFound.maybe")}</p>
          <div className="not-found-links-grid">
            {suggestedLinks.map((link) => (
              <Link key={link.to} to={link.to} className="not-found-link-card">
                <span className="not-found-link-icon" aria-hidden="true">
                  {link.icon}
                </span>
                <span>{link.label}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="not-found-search-hint">
          <span aria-hidden="true">💡</span>
          <span>{t("notFound.hint")}</span>
        </div>
      </div>
    </div>
  );
}
