/* eslint-disable react-hooks/set-state-in-effect */
import { useRef, useEffect, useState } from "react";
import "./NavigationProgress.css";

export default function NavigationProgress({ isNavigating }) {
  const [visible, setVisible] = useState(false);
  const prevRef = useRef(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (isNavigating === prevRef.current) return;
    prevRef.current = isNavigating;

    if (isNavigating) {
      setVisible(true);
    } else {
      timerRef.current = setTimeout(() => {
        setVisible(false);
      }, 500);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isNavigating]);

  if (!visible) return null;

  return (
    <div className="navigation-progress" role="progressbar" aria-valuenow={isNavigating ? 50 : 100} aria-valuemin={0} aria-valuemax={100}>
      <div className={`navigation-progress-bar ${isNavigating ? "loading" : "complete"}`} />
    </div>
  );
}
