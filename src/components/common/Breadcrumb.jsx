import { Link, useLocation } from "react-router-dom";
import { useI18n } from "../../i18n/I18nProvider";
import "./Breadcrumb.css";

export default function Breadcrumb({ items }) {
  const { t } = useI18n();
  const location = useLocation();
  const breadcrumbMap = {
    "/": { label: t("breadcrumb.dashboard"), icon: "🏠" },
    "/heroes": { label: t("nav.heroes"), icon: "⚔️" },
    "/items": { label: t("nav.items"), icon: "🛒" },
    "/builds": { label: t("nav.builds"), icon: "📋" },
    "/counter-pick": { label: t("nav.counterPick"), icon: "🎯" },
    "/compare": { label: t("nav.compare"), icon: "⚖️" },
    "/leaderboard": { label: t("nav.leaderboard"), icon: "🏆" },
    "/profile": { label: t("nav.profile"), icon: "👤" },
    "/live-game": { label: t("nav.liveGame"), icon: "🎮" },
    "/active-matches": { label: t("nav.activeMatches"), icon: "🔴" },
    "/achievements": { label: t("nav.achievements"), icon: "🎖️" },
  };

  // If items are provided manually, use them
  if (items && items.length > 0) {
    return (
      <nav className="breadcrumb" aria-label={t("breadcrumb.nav")}>
        <ol className="breadcrumb-list">
          {items.map((item, idx) => (
            <li key={idx} className="breadcrumb-item">
              {idx > 0 && <span className="breadcrumb-separator">/</span>}
              {item.to ? (
                <Link to={item.to} className="breadcrumb-link">
                  {item.icon && <span className="breadcrumb-icon">{item.icon}</span>}
                  {item.label}
                </Link>
              ) : (
                <span className="breadcrumb-current">
                  {item.icon && <span className="breadcrumb-icon">{item.icon}</span>}
                  {item.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
    );
  }

  // Auto-generate breadcrumbs from current route
  const pathnames = location.pathname.split("/").filter((x) => x);
  if (pathnames.length === 0) return null;

  const breadcrumbs = [{ label: t("nav.home"), to: "/", icon: "🏠" }];
  let currentPath = "";

  pathnames.forEach((segment) => {
    currentPath += `/${segment}`;
    const routeInfo = breadcrumbMap[currentPath];

    if (routeInfo) {
      breadcrumbs.push({ ...routeInfo, to: currentPath });
    } else {
      // Dynamic route
      const parentPath = `/${segment}`;
      const parentInfo = breadcrumbMap[parentPath];
      breadcrumbs.push({
        label: segment,
        to: currentPath,
        icon: parentInfo?.icon || "📄",
      });
    }
  });

  return (
    <nav className="breadcrumb" aria-label={t("breadcrumb.crumbs")}>
      <ol className="breadcrumb-list">
        {breadcrumbs.map((item, idx) => {
          const isLast = idx === breadcrumbs.length - 1;
          return (
            <li key={item.to} className="breadcrumb-item">
              {isLast ? (
                <span className="breadcrumb-current">
                  {item.icon && <span className="breadcrumb-icon">{item.icon}</span>}
                  {item.label}
                </span>
              ) : (
                <Link to={item.to} className="breadcrumb-link">
                  {item.icon && <span className="breadcrumb-icon">{item.icon}</span>}
                  {item.label}
                </Link>
              )}
              {!isLast && <span className="breadcrumb-separator">/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}