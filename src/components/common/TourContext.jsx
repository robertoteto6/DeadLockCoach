import { createContext, useContext, useState, useCallback } from 'react';
import { readStorage, writeStorage } from '../../utils/shared';

const TourContext = createContext(null);
const TOUR_ENABLED_KEY = 'deadlockcoach_tourEnabled';

export function TourProvider({ children }) {
  const [tourEnabled, setTourEnabled] = useState(() => readStorage(TOUR_ENABLED_KEY, 'true') !== 'false');
  const [tourActive, setTourActive] = useState(false);

  const toggleTourEnabled = useCallback(() => {
    setTourEnabled(prev => {
      const next = !prev;
      writeStorage(TOUR_ENABLED_KEY, String(next));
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
