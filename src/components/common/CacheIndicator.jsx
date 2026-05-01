import './CacheIndicator.css';

export default function CacheIndicator({ isCached, lastUpdated, size }) {
  if (!isCached) return null;

  const formatBytes = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatTime = (timestamp) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
  };

  return (
    <div className="cache-indicator" title="Data loaded from cache">
      <span className="cache-icon">💾</span>
      <span className="cache-info">
        {lastUpdated && <span className="cache-time">{formatTime(lastUpdated)}</span>}
        {size && <span className="cache-size">{formatBytes(size)}</span>}
      </span>
    </div>
  );
}
