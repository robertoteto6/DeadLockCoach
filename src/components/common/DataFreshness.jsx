import { useState, useEffect } from 'react';
import { formatTime, t } from '../../i18n';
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
  const label = minutes < 1 ? t('freshness.now') : minutes < 60 ? t('freshness.minutes', { count: minutes }) : t('freshness.hours', { count: Math.floor(minutes / 60) });

  return (
    <span className="data-freshness" title={t('freshness.title', { time: formatTime(timestamp) })}>
      <span className="freshness-dot" />
      {t('freshness.updated', { label })}
    </span>
  );
}
