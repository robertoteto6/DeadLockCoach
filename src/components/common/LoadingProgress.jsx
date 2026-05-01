import './LoadingProgress.css';

export default function LoadingProgress({ stage, progress, message }) {
  return (
    <div className="loading-progress">
      <div className="loading-progress-bar">
        <div 
          className="loading-progress-fill" 
          style={{ width: `${progress}%` }}
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
      <div className="loading-progress-info">
        <span className="loading-progress-stage">{stage}</span>
        {progress > 0 && progress < 100 && (
          <span className="loading-progress-percent">{progress}%</span>
        )}
      </div>
      {message && (
        <p className="loading-progress-message">{message}</p>
      )}
    </div>
  );
}
