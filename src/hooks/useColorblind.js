import { useState, useEffect, useCallback } from 'react';

const COLORBLIND_KEY = 'deadlockcoach_colorblind';

export function useColorblind() {
  const [colorblindMode, setColorblindMode] = useState(() => {
    try {
      return localStorage.getItem(COLORBLIND_KEY) || 'none';
    } catch {
      return 'none';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(COLORBLIND_KEY, colorblindMode);
    } catch {
      /* ignore */
    }
    if (colorblindMode === 'none') {
      document.documentElement.removeAttribute('data-colorblind');
    } else {
      document.documentElement.setAttribute('data-colorblind', colorblindMode);
    }
  }, [colorblindMode]);

  const setColorblind = useCallback((mode) => {
    setColorblindMode(mode);
  }, []);

  return { colorblindMode, setColorblind };
}
