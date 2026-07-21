import { Link } from "react-router-dom";
import "./NotFound.css";

const SUGGESTED_LINKS = [
  { to: "/heroes", icon: "⚔️", label: "Héroes" },
  { to: "/items", icon: "🛒", label: "Ítems" },
  { to: "/builds", icon: "🔧", label: "Builds" },
  { to: "/counter-pick", icon: "🛡️", label: "Counter-Pick" },
  { to: "/leaderboard", icon: "🏆", label: "Leaderboard" },
  { to: "/profile", icon: "👤", label: "Perfil" },
  { to: "/compare", icon: "📊", label: "Comparador" },
  { to: "/live-game", icon: "🎮", label: "Juego en Directo" },
  { to: "/active-matches", icon: "🔴", label: "Partidas Activas" },
  { to: "/achievements", icon: "🎖️", label: "Logros" },
];

export default function NotFound() {
  return (
    <div className="not-found">
      <div className="not-found-content glass-card">
        <span className="not-found-icon" aria-hidden="true">
          🔍
        </span>
        <h1>404</h1>
        <h2>Página no encontrada</h2>
        <p>La página que buscas no existe o ha sido movida.</p>

        <Link to="/" className="btn btn-primary not-found-home-btn">
          Volver al Dashboard
        </Link>

        <div className="not-found-links">
          <p className="not-found-links-title">¿Quizás buscabas una de estas secciones?</p>
          <div className="not-found-links-grid">
            {SUGGESTED_LINKS.map((link) => (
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
          <span>
            Puedes usar la búsqueda global (Ctrl+K / ⌘K) para encontrar héroes, ítems o páginas.
          </span>
        </div>
      </div>
    </div>
  );
}
