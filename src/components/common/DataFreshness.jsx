import { useState, useEffect } from 'react';
import './DataFreshness.css';

export default function DataFreshness({ timestamp }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  if (!timestamp) return null;

  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const label = minutes < 1 ? 'ahora mismo' : minutes < 60 ? `hace ${minutes} min` : `hace ${Math.floor(minutes / 60)}h`;

  return (
    <span className="data-freshness" title={`Datos actualizados: ${new Date(timestamp).toLocaleTimeString('es-ES')}`}>
      <span className="freshness-dot" />
      Actualizado {label}
    </span>
  );
}
