import { Link } from 'react-router-dom';
import './NotFound.css';

export default function NotFound() {
  return (
    <div className="not-found">
      <div className="not-found-content glass-card">
        <span className="not-found-icon">🔍</span>
        <h1>404</h1>
        <h2>Página no encontrada</h2>
        <p>La página que buscas no existe o ha sido movida.</p>

        <Link to="/" className="btn btn-primary not-found-home-btn">
          Volver al Dashboard
        </Link>

        <div className="not-found-links">
          <p className="not-found-links-title">¿Quizás buscabas una de estas secciones?</p>
          <div className="not-found-links-grid">
            <Link to="/heroes" className="not-found-link-card">
              <span className="not-found-link-icon">⚔️</span>
              <span>Héroes</span>
            </Link>
            <Link to="/items" className="not-found-link-card">
              <span className="not-found-link-icon">🛒</span>
              <span>Ítems</span>
            </Link>
            <Link to="/builds" className="not-found-link-card">
              <span className="not-found-link-icon">🔧</span>
              <span>Builds</span>
            </Link>
            <Link to="/counter-pick" className="not-found-link-card">
              <span className="not-found-link-icon">🛡️</span>
              <span>Counter-Pick</span>
            </Link>
            <Link to="/leaderboard" className="not-found-link-card">
              <span className="not-found-link-icon">🏆</span>
              <span>Leaderboard</span>
            </Link>
            <Link to="/profile" className="not-found-link-card">
              <span className="not-found-link-icon">👤</span>
              <span>Perfil</span>
            </Link>
            <Link to="/compare" className="not-found-link-card">
              <span className="not-found-link-icon">📊</span>
              <span>Comparador</span>
            </Link>
            <Link to="/live-game" className="not-found-link-card">
              <span className="not-found-link-icon">🎮</span>
              <span>Juego en Directo</span>
            </Link>
          </div>
        </div>

        <div className="not-found-search-hint">
          <span>💡</span>
          <span>Puedes usar la barra de búsqueda en la parte superior para encontrar lo que necesitas.</span>
        </div>
      </div>
    </div>
  );
}
