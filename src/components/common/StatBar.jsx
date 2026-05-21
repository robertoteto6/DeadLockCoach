import Tooltip from './Tooltip';
import './StatBar.css';

export default function StatBar({ label, value, maxValue, color, suffix = '', showValue = true, tooltip }) {
  const safeValue = Number(value) || 0;
  const percentage = Math.min((safeValue / maxValue) * 100, 100);
  
  const getColorVar = (color) => {
    switch (color) {
      case 'green': return 'var(--accent-green)';
      case 'red': return 'var(--accent-red)';
      case 'amber': return 'var(--accent-amber)';
      case 'cyan': return 'var(--accent-cyan)';
      case 'purple': return 'var(--accent-purple)';
      default: return 'var(--accent-amber)';
    }
  };

  const barContent = (
    <div className="stat-bar">
      <div className="stat-bar-header">
        <span className="stat-bar-label">{label}</span>
        {showValue && <span className="stat-bar-value">{safeValue.toFixed(1)}{suffix}</span>}
      </div>
      <div className="stat-bar-track">
        <div
          className="stat-bar-fill"
          style={{
            width: `${percentage}%`,
            background: getColorVar(color),
          }}
        />
      </div>
    </div>
  );

  if (tooltip) {
    return <Tooltip content={tooltip}>{barContent}</Tooltip>;
  }

  return barContent;
}

export function WinRateIndicator({ winRate, size = 'md' }) {
  const sizeClasses = {
    sm: { fontSize: '0.8rem', padding: '2px 6px' },
    md: { fontSize: '0.9rem', padding: '4px 10px' },
    lg: { fontSize: '1rem', padding: '6px 14px' },
  };

  const style = sizeClasses[size] || sizeClasses.md;

  return (
    <Tooltip content={`Win Rate: ${winRate >= 50 ? 'Por encima del promedio' : 'Por debajo del promedio'}`}>
      <span
        className={`winrate-indicator ${winRate >= 50 ? 'positive' : 'negative'}`}
        style={style}
      >
        {(Number(winRate) || 0).toFixed(1)}%
      </span>
    </Tooltip>
  );
}
