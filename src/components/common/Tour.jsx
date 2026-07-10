import { useEffect, useId, useState } from "react";
import { writeStorage } from "../../utils/shared";
import useFocusTrap from "../../hooks/useFocusTrap";
import "./Tour.css";

export default function Tour({ steps, onComplete, onSkip, isActive: externalActive }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [internalActive, setInternalActive] = useState(false);
  const isActive = externalActive ?? internalActive;
  const dialogRef = useFocusTrap(isActive);
  const titleId = useId();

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
    setInternalActive(false);
    writeStorage("deadlock_tour_seen", "true");
    onComplete?.();
  };

  const handleSkip = () => {
    setInternalActive(false);
    writeStorage("deadlock_tour_seen", "true");
    onSkip?.();
  };

  useEffect(() => {
    if (!isActive) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setInternalActive(false);
        writeStorage("deadlock_tour_seen", "true");
        onSkip?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isActive, onSkip]);

  if (!isActive || !Array.isArray(steps) || steps.length === 0) return null;

  const step = steps[currentStep];

  return (
    <div className="tour-overlay" onClick={handleSkip}>
      <div
        className="tour-tooltip"
        onClick={(e) => e.stopPropagation()}
        style={step?.position}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="tour-tooltip-header">
          <span className="tour-step-indicator">
            {currentStep + 1} / {steps.length}
          </span>
          <button className="tour-close" onClick={handleSkip} aria-label="Cerrar tour">
            ✕
          </button>
        </div>
        <div className="tour-tooltip-content">
          <h2 className="tour-title" id={titleId}>
            {step?.title}
          </h2>
          <p className="tour-description">{step?.content}</p>
        </div>
        <div className="tour-tooltip-footer">
          <button className="btn btn-ghost btn-sm" onClick={handleSkip}>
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
            <button className="btn btn-primary btn-sm" onClick={handleNext}>
              {currentStep === steps.length - 1 ? "Finalizar" : "Siguiente"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Tooltip({ children, content, position = "top" }) {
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
