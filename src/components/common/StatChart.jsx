import './StatChart.css';

export default function StatChart({ data, label, color = 'var(--accent-amber)' }) {
  if (!data || data.length === 0) return null;

  const maxValue = Math.max(...data.map(d => d.value));
  const minValue = Math.min(...data.map(d => d.value));
  const range = maxValue - minValue || 1;

  return (
    <div className="stat-chart">
      <div className="stat-chart-label">{label}</div>
      <div className="stat-chart-bars">
        {data.map((item, index) => {
          const percentage = ((item.value - minValue) / range) * 100;
          return (
            <div key={index} className="stat-chart-bar-wrapper">
              <div
                className="stat-chart-bar"
                style={{
                  width: `${Math.max(percentage, 5)}%`,
                  backgroundColor: color,
                }}
                title={`${item.label}: ${item.value}`}
              />
              <span className="stat-chart-value">{item.value}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
