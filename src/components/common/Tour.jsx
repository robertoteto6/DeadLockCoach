import { useState, useEffect } from 'react';
import './Tour.css';

export default function Tour({ steps, onComplete, onSkip, isActive: externalActive, onActivate }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (externalActive !== undefined) {
      setIsActive(externalActive);
    }
  }, [externalActive]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleComplete = () => {
    setIsActive(false);
    localStorage.setItem('deadlock_tour_seen', 'true');
    onComplete?.();
  };

  const handleSkip = () => {
    setIsActive(false);
    localStorage.setItem('deadlock_tour_seen', 'true');
    onSkip?.();
  };

  if (!isActive) return null;

  const step = steps[currentStep];

  return (
    <div className="tour-overlay" onClick={handleSkip}>
      <div className="tour-tooltip" onClick={(e) => e.stopPropagation()} style={step?.position}>
        <div className="tour-tooltip-header">
          <span className="tour-step-indicator">
            {currentStep + 1} / {steps.length}
          </span>
          <button className="tour-close" onClick={handleSkip} aria-label="Cerrar tour">
            ✕
          </button>
        </div>
        <div className="tour-tooltip-content">
          <h3 className="tour-title">{step?.title}</h3>
          <p className="tour-description">{step?.content}</p>
        </div>
        <div className="tour-tooltip-footer">
          <button 
            className="btn btn-ghost btn-sm" 
            onClick={handleSkip}
          >
            Saltar tour
          </button>
          <div className="tour-navigation">
            <button 
              className="btn btn-secondary btn-sm" 
              onClick={handlePrevious}
              disabled={currentStep === 0}
            >
              Anterior
            </button>
            <button 
              className="btn btn-primary btn-sm" 
              onClick={handleNext}
            >
              {currentStep === steps.length - 1 ? 'Finalizar' : 'Siguiente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Tooltip({ children, content, position = 'top' }) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div 
      className="tooltip-wrapper"
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
    >
      {children}
      {isVisible && (
        <div className={`tooltip tooltip-${position}`}>
          {content}
          <div className="tooltip-arrow" />
        </div>
      )}
    </div>
  );
}
