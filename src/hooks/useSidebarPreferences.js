import { useEffect, useState } from 'react';

const FONT_SIZE_KEY = 'deadlockcoach_fontSize';
const HIGH_CONTRAST_KEY = 'deadlockcoach_highContrast';

const getInitialFontSize = () => {
  try {
    return localStorage.getItem(FONT_SIZE_KEY) || 'normal';
  } catch {
    return 'normal';
  }
};

const getInitialHighContrast = () => {
  try {
    return localStorage.getItem(HIGH_CONTRAST_KEY) === 'true';
  } catch {
    return false;
  }
};

export default function useSidebarPreferences() {
  const [fontSize, setFontSize] = useState(getInitialFontSize);
  const [highContrast, setHighContrast] = useState(getInitialHighContrast);

  useEffect(() => {
    document.documentElement.style.fontSize = fontSize === 'small' ? '14px' : fontSize === 'large' ? '18px' : '16px';
    try {
      localStorage.setItem(FONT_SIZE_KEY, fontSize);
    } catch {
      // ignore storage errors
    }
  }, [fontSize]);

  useEffect(() => {
    if (highContrast) {
      document.documentElement.setAttribute('data-high-contrast', 'true');
    } else {
      document.documentElement.removeAttribute('data-high-contrast');
    }
    try {
      localStorage.setItem(HIGH_CONTRAST_KEY, String(highContrast));
    } catch {
      // ignore storage errors
    }
  }, [highContrast]);

  return {
    fontSize,
    setFontSize,
    highContrast,
    setHighContrast,
  };
}
