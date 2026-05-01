import { useState } from 'react';
import './StatTooltip.css';

export default function StatTooltip({ children, content, position = 'top' }) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div
      className="stat-tooltip-wrapper"
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
      onFocus={() => setIsVisible(true)}
      onBlur={() => setIsVisible(false)}
    >
      {children}
      {isVisible && (
        <div className={`stat-tooltip stat-tooltip-${position}`} role="tooltip">
          {content}
        </div>
      )}
    </div>
  );
}
