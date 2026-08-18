import { useEffect } from "react";
import { Link, useRouteError } from "react-router-dom";
import { useI18n } from "../../i18n/I18nProvider";
import "./RouteError.css";

export default function RouteError() {
  const { t } = useI18n();
  const routeError = useRouteError();

  useEffect(() => {
    console.error("Error de ruta:", routeError);
  }, [routeError]);

  return (
    <main className="route-error" id="main-content">
      <section className="route-error-card glass-card" role="alert">
        <span className="route-error-icon" aria-hidden="true">
          ⚠️
        </span>
        <h1>{t("errors.routeTitle")}</h1>
        <p>{t("errors.routeBody")}</p>
        <div className="route-error-actions">
          <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>
            {t("common.retry")}
          </button>
          <Link className="btn btn-ghost" to="/">
            {t("errors.backDashboard")}
          </Link>
        </div>
        {import.meta.env.DEV && routeError && (
          <details>
            <summary>{t("errors.techDetails")}</summary>
            <pre>{routeError.message || String(routeError)}</pre>
          </details>
        )}
      </section>
    </main>
  );
}
