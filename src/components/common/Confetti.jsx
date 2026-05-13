import { useState, useEffect } from "react";
import "./Confetti.css";

export default function Confetti({ trigger }) {
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    if (trigger) {
      const showTimer = setTimeout(() => setShowConfetti(true), 0);
      const hideTimer = setTimeout(() => setShowConfetti(false), 3000);
      return () => {
        clearTimeout(showTimer);
        clearTimeout(hideTimer);
      };
    }
  }, [trigger]);

  if (!showConfetti) return null;

  return (
    <div className="confetti-container" role="presentation" aria-hidden="true">
      {[...Array(10)].map((_, i) => (
        <div key={i} className="confetti" />
      ))}
    </div>
  );
}
