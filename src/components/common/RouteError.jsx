import { useEffect } from "react";
import { Link, useRouteError } from "react-router-dom";
import "./RouteError.css";

export default function RouteError() {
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
        <h1>No se pudo mostrar esta página</h1>
        <p>Ha ocurrido un error inesperado. Puedes intentarlo de nuevo o volver al inicio.</p>
        <div className="route-error-actions">
          <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>
            Reintentar
          </button>
          <Link className="btn btn-ghost" to="/">
            Volver al Dashboard
          </Link>
        </div>
        {import.meta.env.DEV && routeError && (
          <details>
            <summary>Detalles técnicos</summary>
            <pre>{routeError.message || String(routeError)}</pre>
          </details>
        )}
      </section>
    </main>
  );
}
