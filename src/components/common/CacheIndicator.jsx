import { useEffect, useState } from "react";
import { formatRelativeTime, t } from "../../i18n";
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

  const formatTime = (timestamp) => formatRelativeTime(timestamp, now);

  return (
    <div className="cache-indicator" title={t("cache.title")}>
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
