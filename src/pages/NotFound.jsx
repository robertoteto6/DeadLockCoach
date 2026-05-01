import { Link } from 'react-router-dom';
import './NotFound.css';

export default function NotFound() {
  return (
    <div className="not-found">
      <div className="not-found-content">
        <span className="not-found-icon">🔍</span>
        <h1>404</h1>
        <h2>Página no encontrada</h2>
        <p>La página que buscas no existe o ha sido movida.</p>
        <Link to="/" className="btn btn-primary">
          Volver al Dashboard
        </Link>
      </div>
    </div>
  );
}
