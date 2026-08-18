import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import "./register";
import {
  formatDate,
  formatNumber,
  formatRelativeTime,
  formatTime,
  getLocale,
  setLocale as setStoredLocale,
  subscribeLocale,
  t as translate,
} from "./index";

const I18nContext = createContext(null);

function useLocaleState() {
  const [locale, setLocaleState] = useState(() => getLocale());

  useEffect(() => subscribeLocale(setLocaleState), []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const setLocale = useCallback((next) => {
    setStoredLocale(next);
  }, []);

  const t = useCallback((key, vars) => translate(key, vars, locale), [locale]);

  return useMemo(
    () => ({
      locale,
      setLocale,
      t,
      dateLocale: locale === "en" ? "en-US" : "es-ES",
      formatDate,
      formatTime,
      formatNumber,
      formatRelativeTime,
    }),
    [locale, setLocale, t]
  );
}

export function I18nProvider({ children }) {
  const value = useLocaleState();
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  const context = useContext(I18nContext);
  const fallback = useLocaleState();
  return context ?? fallback;
}
