import { Link, useLocation } from 'react-router-dom';
import './Breadcrumb.css';

const breadcrumbMap = {
  '/': { label: 'Dashboard', icon: '🏠' },
  '/heroes': { label: 'Héroes', icon: '⚔️' },
  '/items': { label: 'Ítems', icon: '🛒' },
  '/builds': { label: 'Builds', icon: '📋' },
  '/counter-pick': { label: 'Counter-Pick', icon: '🎯' },
  '/compare': { label: 'Comparador', icon: '⚖️' },
  '/leaderboard': { label: 'Leaderboard', icon: '🏆' },
  '/profile': { label: 'Perfil', icon: '👤' },
};

export default function Breadcrumb({ items }) {
  const location = useLocation();

  // If items are provided manually, use them
  if (items && items.length > 0) {
    return (
      <nav className="breadcrumb" aria-label="Navegación">
        <ol className="breadcrumb-list">
          {items.map((item, i) => (
            <li key={i} className="breadcrumb-item">
              {i > 0 && <span className="breadcrumb-separator">/</span>}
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
  const pathnames = location.pathname.split('/').filter(x => x);
  if (pathnames.length === 0) return null;

  const breadcrumbs = [{ label: 'Inicio', to: '/', icon: '🏠' }];
  let currentPath = '';

  pathnames.forEach((segment, index) => {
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
        icon: parentInfo?.icon || '📄',
      });
    }
  });

  return (
    <nav className="breadcrumb" aria-label="Navegación de migas de pan">
      <ol className="breadcrumb-list">
        {breadcrumbs.map((item, i) => {
          const isLast = i === breadcrumbs.length - 1;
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
