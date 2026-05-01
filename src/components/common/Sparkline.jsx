import './Sparkline.css';

export default function Sparkline({ data, width = 100, height = 30, color = 'var(--accent-amber)' }) {
  if (!data || data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data.map((value, index) => {
    const x = (index / (data.length - 1)) * width;
    const y = height - ((value - min) / range) * height;
    return `${x},${y}`;
  }).join(' ');

  const areaPoints = `0,${height} ${points} ${width},${height}`;

  return (
    <svg width={width} height={height} className="sparkline">
      <defs>
        <linearGradient id={`gradient-${color}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={areaPoints}
        fill={`url(#gradient-${color})`}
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
  const change = value - previous;
  const percent = previous ? ((change / previous) * 100).toFixed(1) : 0;
  const isPositive = change >= 0;

  return (
    <div className={`trend-indicator ${isPositive ? 'trend-up' : 'trend-down'}`}>
      <span className="trend-icon">{isPositive ? '↑' : '↓'}</span>
      <span className="trend-value">{Math.abs(percent)}%</span>
    </div>
  );
}
