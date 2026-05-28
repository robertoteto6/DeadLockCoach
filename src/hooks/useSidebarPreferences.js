import { useEffect, useState } from 'react';
import { readStorage, writeStorage } from '../utils/shared';

const FONT_SIZE_KEY = 'deadlockcoach_fontSize';
const HIGH_CONTRAST_KEY = 'deadlockcoach_highContrast';
const REDUCE_MOTION_KEY = 'deadlockcoach_reduceMotion';

const getInitialFontSize = () => readStorage(FONT_SIZE_KEY, 'normal');
const getInitialHighContrast = () => readStorage(HIGH_CONTRAST_KEY, 'false') === 'true';
const getInitialReduceMotion = () => readStorage(REDUCE_MOTION_KEY, 'false') === 'true';

export default function useSidebarPreferences() {
  const [fontSize, setFontSize] = useState(getInitialFontSize);
  const [highContrast, setHighContrast] = useState(getInitialHighContrast);
  const [reduceMotion, setReduceMotion] = useState(getInitialReduceMotion);

  useEffect(() => {
    document.documentElement.style.fontSize = fontSize === 'small' ? '14px' : fontSize === 'large' ? '18px' : '16px';
    writeStorage(FONT_SIZE_KEY, fontSize);
  }, [fontSize]);

  useEffect(() => {
    if (highContrast) {
      document.documentElement.setAttribute('data-high-contrast', 'true');
    } else {
      document.documentElement.removeAttribute('data-high-contrast');
    }
    writeStorage(HIGH_CONTRAST_KEY, String(highContrast));
  }, [highContrast]);

  useEffect(() => {
    if (reduceMotion) {
      document.documentElement.classList.add('reduce-motion');
    } else {
      document.documentElement.classList.remove('reduce-motion');
    }
    writeStorage(REDUCE_MOTION_KEY, String(reduceMotion));
  }, [reduceMotion]);

  return {
    fontSize,
    setFontSize,
    highContrast,
    setHighContrast,
    reduceMotion,
    setReduceMotion,
  };
}
