import { useState, useEffect, useCallback } from 'react';
import { readStorage, writeStorage } from '../utils/shared';

const COLORBLIND_KEY = 'deadlockcoach_colorblind';

export function useColorblind() {
  const [colorblindMode, setColorblindMode] = useState(() =>
    readStorage(COLORBLIND_KEY, 'none')
  );

  useEffect(() => {
    writeStorage(COLORBLIND_KEY, colorblindMode);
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
