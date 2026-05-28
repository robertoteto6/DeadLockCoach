import { createContext, useContext, useState, useCallback } from 'react';

const TourContext = createContext(null);

export function TourProvider({ children }) {
  const [tourEnabled, setTourEnabled] = useState(() => localStorage.getItem('deadlockcoach_tourEnabled') !== 'false');
  const [tourActive, setTourActive] = useState(false);

  const toggleTourEnabled = useCallback(() => {
    setTourEnabled(prev => {
      const next = !prev;
      localStorage.setItem('deadlockcoach_tourEnabled', next);
      return next;
    });
  }, []);

  const startTour = useCallback(() => {
    setTourActive(true);
  }, []);

  return (
    <TourContext.Provider value={{ tourEnabled, tourActive, setTourActive, toggleTourEnabled, startTour }}>
      {children}
    </TourContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTourContext() {
  const context = useContext(TourContext);
  if (!context) {
    throw new Error('useTourContext must be used within a TourProvider');
  }
  return context;
}
