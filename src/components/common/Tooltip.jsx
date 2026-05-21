import { useState, useRef, useEffect, useId } from 'react';
import './Tooltip.css';

export default function Tooltip({ children, content, title, description, position = 'top' }) {
  const [isVisible, setIsVisible] = useState(false);
  const [positionStyle, setPositionStyle] = useState({});
  const tooltipRef = useRef(null);
  const triggerRef = useRef(null);
  const tooltipId = useId();

  useEffect(() => {
    if (isVisible && triggerRef.current && tooltipRef.current) {
      const triggerRect = triggerRef.current.getBoundingClientRect();
      const tooltipRect = tooltipRef.current.getBoundingClientRect();
      const styles = {};

      switch (position) {
        case 'top':
          styles.top = triggerRect.top - tooltipRect.height - 8;
          styles.left = triggerRect.left + (triggerRect.width / 2) - (tooltipRect.width / 2);
          break;
        case 'bottom':
          styles.top = triggerRect.bottom + 8;
          styles.left = triggerRect.left + (triggerRect.width / 2) - (tooltipRect.width / 2);
          break;
        case 'left':
          styles.top = triggerRect.top + (triggerRect.height / 2) - (tooltipRect.height / 2);
          styles.left = triggerRect.left - tooltipRect.width - 8;
          break;
        case 'right':
          styles.top = triggerRect.top + (triggerRect.height / 2) - (tooltipRect.height / 2);
          styles.left = triggerRect.right + 8;
          break;
      }

      // Keep tooltip within viewport
      if (styles.left < 8) styles.left = 8;
      if (styles.left + tooltipRect.width > window.innerWidth - 8) {
        styles.left = window.innerWidth - tooltipRect.width - 8;
      }
      if (styles.top < 8) styles.top = 8;
      if (styles.top + tooltipRect.height > window.innerHeight - 8) {
        styles.top = window.innerHeight - tooltipRect.height - 8;
      }

      setPositionStyle(styles);
    }
  }, [isVisible, position]);

  return (
    <>
      <div
        ref={triggerRef}
        onMouseEnter={() => setIsVisible(true)}
        onMouseLeave={() => setIsVisible(false)}
        onFocus={() => setIsVisible(true)}
        onBlur={() => setIsVisible(false)}
        style={{ display: 'inline-block' }}
        aria-describedby={isVisible ? tooltipId : undefined}
      >
        {children}
      </div>
      {isVisible && (
        <div
          ref={tooltipRef}
          id={tooltipId}
          className={`tooltip tooltip-visible ${title || description ? 'tooltip-rich' : ''}`}
          style={positionStyle}
          role="tooltip"
        >
          {title && <div className="tooltip-title">{title}</div>}
          {description && <div className="tooltip-description">{description}</div>}
          {content && !title && !description && <div>{content}</div>}
          {content && (title || description) && <div className="tooltip-content">{content}</div>}
        </div>
      )}
    </>
  );
}
