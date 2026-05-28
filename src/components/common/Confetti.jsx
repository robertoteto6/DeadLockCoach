import { useState, useEffect } from "react";
import "./Confetti.css";

const CONFETTI_COLORS = [
  "var(--accent-amber, #ffb000)",
  "var(--accent-cyan, #00f0ff)",
  "var(--accent-red, #ff3b30)",
  "var(--accent-green, #34c759)",
  "var(--accent-purple, #af52de)",
  "var(--accent-primary, #007aff)",
];

function createParticles() {
  return Array.from({ length: 60 }).map((_, i) => {
    const size = Math.random() * 8 + 6;
    const color = Math.random() > 0.5
      ? CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)]
      : `hsl(${Math.random() * 360}, 90%, 65%)`;
    return {
      id: i,
      style: {
        left: `${Math.random() * 100}%`,
        width: `${size}px`,
        height: `${size}px`,
        background: color,
        animationDelay: `${Math.random() * 1.5}s`,
        animationDuration: `${Math.random() * 1.5 + 2}s`,
        borderRadius: Math.random() > 0.5 ? "50%" : "0px",
      }
    };
  });
}

export default function Confetti({ trigger }) {
  const [prevTrigger, setPrevTrigger] = useState(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [particles, setParticles] = useState([]);

  if (trigger !== prevTrigger) {
    setPrevTrigger(trigger);
    if (trigger) {
      setParticles(createParticles());
      setShowConfetti(true);
    }
  }

  useEffect(() => {
    if (showConfetti) {
      const hideTimer = setTimeout(() => setShowConfetti(false), 4500);
      return () => {
        clearTimeout(hideTimer);
      };
    }
  }, [showConfetti]);

  if (!showConfetti) return null;

  return (
    <div className="confetti-container" role="presentation" aria-hidden="true">
      {particles.map((p) => (
        <div key={p.id} className="confetti" style={p.style} />
      ))}
    </div>
  );
}
