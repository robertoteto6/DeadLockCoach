import './LoadingSkeleton.css';
import LoadingProgress from './LoadingProgress';

export function LoadingSkeleton({ width, height, borderRadius }) {
  return (
    <div
      className="skeleton"
      style={{ width: width || '100%', height: height || '20px', borderRadius }}
    />
  );
}

export function HeroCardSkeleton({ compact = false }) {
  if (compact) {
    return (
      <div className="hero-card-skeleton hero-card-skeleton-compact glass-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="skeleton" style={{ width: '100%', aspectRatio: '1' }} />
        <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div className="skeleton" style={{ width: '80%', height: '14px' }} />
        </div>
      </div>
    );
  }
  return (
    <div className="hero-card-skeleton glass-card" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="skeleton" style={{ width: '100%', aspectRatio: '3/4' }} />
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div className="skeleton" style={{ width: '70%', height: '18px' }} />
        <div className="skeleton" style={{ width: '50%', height: '14px' }} />
      </div>
    </div>
  );
}

export function LoadingSpinner({ size = 32, text }) {
  return (
    <div className="loading-spinner-wrapper">
      <div className="spinner" style={{ width: size, height: size }} />
      {text && <p className="loading-text">{text}</p>}
    </div>
  );
}

export function PageLoader({ stage, progress, message }) {
  if (stage || progress) {
    return (
      <div className="page-loader page-loader-with-progress">
        <LoadingProgress stage={stage} progress={progress} message={message} />
      </div>
    );
  }
  return (
    <div className="page-loader">
      <div className="spinner" style={{ width: 48, height: 48 }} />
      <p>Cargando datos...</p>
    </div>
  );
}

export function ItemCardSkeleton() {
  return (
    <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="skeleton" style={{ width: '100%', aspectRatio: '1' }} />
      <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div className="skeleton" style={{ width: '70%', height: '16px' }} />
        <div className="skeleton" style={{ width: '40%', height: '12px' }} />
      </div>
    </div>
  );
}

export function StatBarSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div className="skeleton" style={{ width: '30%', height: '12px' }} />
      <div className="skeleton" style={{ width: '100%', height: '8px', borderRadius: '4px' }} />
    </div>
  );
}

export function TableRowSkeleton({ cols = 4 }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: '16px', padding: '12px 0' }}>
      {Array.from({ length: cols }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: '16px', width: i === 0 ? '30%' : '60%' }} />
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="page-content animate-in">
      <div style={{ marginBottom: 'var(--space-xl)' }}>
        <div className="skeleton" style={{ width: '200px', height: '40px', marginBottom: 'var(--space-sm)' }} />
        <div className="skeleton" style={{ width: '400px', height: '20px' }} />
      </div>
      <div className="grid-stats stagger-children" style={{ marginBottom: 'var(--space-xl)' }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="glass-card stat-card">
            <div className="skeleton" style={{ width: '80%', height: '14px', marginBottom: 'var(--space-sm)' }} />
            <div className="skeleton" style={{ width: '60%', height: '32px' }} />
          </div>
        ))}
      </div>
      <div className="glass-card" style={{ padding: 'var(--space-lg)' }}>
        <div className="skeleton" style={{ width: '150px', height: '24px', marginBottom: 'var(--space-lg)' }} />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} style={{ display: 'flex', gap: 'var(--space-md)', padding: '12px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <div className="skeleton" style={{ width: '40px', height: '40px', borderRadius: '50%' }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="skeleton" style={{ width: '40%', height: '16px' }} />
              <div className="skeleton" style={{ width: '60%', height: '14px' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
