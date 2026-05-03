import { useState, useEffect, useRef } from 'react';

export default function KeyboardTooltip({ children, shortcut, position = 'top' }) {
  const [showTooltip, setShowTooltip] = useState(false);
  const timeoutRef = useRef(null);
  const tooltipRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (shortcut && e.key === shortcut.toLowerCase()) {
        setShowTooltip(true);
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => setShowTooltip(false), 2000);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [shortcut]);

  return (
    <div className="keyboard-tooltip-wrapper" ref={tooltipRef}>
      {children}
      {showTooltip && shortcut && (
        <div className={`keyboard-tooltip keyboard-tooltip-${position}`}>
          <kbd>{shortcut.toUpperCase()}</kbd>
        </div>
      )}
    </div>
  );
}
