import { useState, useEffect } from 'react';

const COLORBLIND_KEY = 'deadlockcoach_colorblind';

export function useColorblind() {
  const [colorblindMode, setColorblindMode] = useState(() => {
    try {
      const saved = localStorage.getItem(COLORBLIND_KEY);
      return saved || 'none';
    } catch {
      return 'none';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(COLORBLIND_KEY, colorblindMode);
    } catch (e) {
      console.error('Failed to save colorblind mode:', e);
    }
    if (colorblindMode === 'none') {
      document.documentElement.removeAttribute('data-colorblind');
    } else {
      document.documentElement.setAttribute('data-colorblind', colorblindMode);
    }
  }, [colorblindMode]);

  const setColorblind = (mode) => {
    setColorblindMode(mode);
  };

  return { colorblindMode, setColorblind };
}
