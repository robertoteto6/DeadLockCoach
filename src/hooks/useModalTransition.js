import { useState, useEffect, useRef } from 'react';

export default function useModalTransition(isOpen, duration = 200) {
  const [visible, setVisible] = useState(false);
  const [animating, setAnimating] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setVisible(true);
      // Dual requestAnimationFrame to ensure the class is added in the next frame,
      // triggering the transition.
      const frameId1 = requestAnimationFrame(() => {
        const frameId2 = requestAnimationFrame(() => {
          setAnimating(true);
        });
        return () => cancelAnimationFrame(frameId2);
      });
      return () => cancelAnimationFrame(frameId1);
    } else if (visible) {
      setAnimating(false);
      timeoutRef.current = setTimeout(() => {
        setVisible(false);
      }, duration);
    }
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [isOpen, duration, visible]);

  return { visible, animating };
}
