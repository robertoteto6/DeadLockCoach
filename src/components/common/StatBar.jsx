import Tooltip from './Tooltip';
import { useI18n } from '../../i18n/I18nProvider';
import './StatBar.css';

export default function StatBar({ label, value, maxValue, color, suffix = '', showValue = true, tooltip }) {
  const safeValue = Number(value) || 0;
  const safeMaxValue = Number(maxValue);
  const percentage =
    Number.isFinite(safeMaxValue) && safeMaxValue > 0
      ? Math.max(0, Math.min((safeValue / safeMaxValue) * 100, 100))
      : 0;
  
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
      <div
        className="stat-bar-track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={safeValue}
        aria-valuemin="0"
        aria-valuemax={Number.isFinite(safeMaxValue) && safeMaxValue > 0 ? safeMaxValue : 0}
      >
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
  const { t } = useI18n();
  const sizeClasses = {
    sm: { fontSize: '0.8rem', padding: '2px 6px' },
    md: { fontSize: '0.9rem', padding: '4px 10px' },
    lg: { fontSize: '1rem', padding: '6px 14px' },
  };

  const style = sizeClasses[size] || sizeClasses.md;

  return (
    <Tooltip
      content={t("cards.wrLabel", {
        status: winRate >= 50 ? t("cards.wrAbove") : t("cards.wrBelow"),
      })}
    >
      <span
        className={`winrate-indicator ${winRate >= 50 ? 'positive' : 'negative'}`}
        style={style}
      >
        {(Number(winRate) || 0).toFixed(1)}%
      </span>
    </Tooltip>
  );
}
