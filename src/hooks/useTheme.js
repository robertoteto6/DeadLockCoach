import { useState, useEffect, useCallback, useRef } from 'react';
import { readStorage, writeStorage } from '../utils/shared';

const THEME_KEY = 'deadlockcoach_theme';

function getSavedTheme() {
  return readStorage(THEME_KEY, null);
}

function getSystemTheme() {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function useTheme() {
  const [theme, setTheme] = useState(() => getSavedTheme() || getSystemTheme());
  const [prefersDark, setPrefersDark] = useState(() => {
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });
  const userChosenRef = useRef(getSavedTheme() !== null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (userChosenRef.current) {
      writeStorage(THEME_KEY, theme);
    }
  }, [theme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => setPrefersDark(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // Follow the system theme until the user picks one explicitly
  useEffect(() => {
    if (!userChosenRef.current) {
      setTheme(prefersDark ? 'dark' : 'light');
    }
  }, [prefersDark]);

  const toggleTheme = useCallback(() => {
    userChosenRef.current = true;
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  }, []);

  return { theme, toggleTheme };
}
