import { useId } from "react";
import './Sparkline.css';

export default function Sparkline({ data, width = 100, height = 30, color = 'var(--accent-amber)' }) {
  const gradientId = useId().replace(/:/g, "");
  if (!data || data.length < 2) return null;

  const cleanData = data.filter((v) => typeof v === "number" && Number.isFinite(v));
  if (cleanData.length < 2) return null;

  const min = Math.min(...cleanData);
  const max = Math.max(...cleanData);
  const range = max - min || 1;

  const points = cleanData.map((value, index) => {
    const x = (index / (cleanData.length - 1)) * width;
    const y = height - ((value - min) / range) * height;
    return `${x},${y}`;
  }).join(' ');

  const areaPoints = `0,${height} ${points} ${width},${height}`;

  return (
    <svg width={width} height={height} className="sparkline">
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={areaPoints}
        fill={`url(#${gradientId})`}
      />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrendIndicator({ value, previous }) {
  const safeValue = Number(value) || 0;
  const safePrevious = Number(previous) || 0;
  const change = safeValue - safePrevious;
  const percent = safePrevious ? ((change / safePrevious) * 100).toFixed(1) : "0.0";
  const isPositive = change >= 0;

  return (
    <div className={`trend-indicator ${isPositive ? 'trend-up' : 'trend-down'}`}>
      <span className="trend-icon" aria-hidden="true">{isPositive ? '↑' : '↓'}</span>
      <span className="trend-value">{Math.abs(percent)}%</span>
    </div>
  );
}
