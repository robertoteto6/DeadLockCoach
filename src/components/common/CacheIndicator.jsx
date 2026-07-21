import { useEffect, useState } from "react";
import "./CacheIndicator.css";

export default function CacheIndicator({ isCached, lastUpdated, size }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isCached || !lastUpdated) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [isCached, lastUpdated]);

  if (!isCached) return null;

  const formatBytes = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatTime = (timestamp) => {
    const seconds = Math.floor((now - timestamp) / 1000);
    if (seconds < 60) return `hace ${seconds}s`;
    if (seconds < 3600) return `hace ${Math.floor(seconds / 60)} min`;
    return `hace ${Math.floor(seconds / 3600)} h`;
  };

  return (
    <div className="cache-indicator" title="Datos cargados desde caché local">
      <span className="cache-icon" aria-hidden="true">
        💾
      </span>
      <span className="cache-info">
        {lastUpdated && <span className="cache-time">{formatTime(lastUpdated)}</span>}
        {size != null && size > 0 && (
          <span className="cache-size">{formatBytes(size)}</span>
        )}
      </span>
    </div>
  );
}
