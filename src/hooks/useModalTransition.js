import { useState, useEffect, useRef } from 'react';

export default function useModalTransition(isOpen, duration = 200) {
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [visible, setVisible] = useState(isOpen);
  const [animating, setAnimating] = useState(isOpen);
  const timeoutRef = useRef(null);
  const rafRef = useRef(null);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setVisible(true);
    } else {
      setAnimating(false);
    }
  }

  useEffect(() => {
    if (isOpen) {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = requestAnimationFrame(() => {
          setAnimating(true);
        });
      });
    } else if (visible) {
      timeoutRef.current = setTimeout(() => {
        setVisible(false);
      }, duration);
    }

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isOpen, duration, visible]);

  return { visible, animating };
}
