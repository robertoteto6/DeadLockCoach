import { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import "./Toast.css";

const ToastContext = createContext(null);
const MAX_TOASTS = 5;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const nextIdRef = useRef(0);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  const removeToast = useCallback((id) => {
    const timerId = timersRef.current.get(id);
    if (timerId) {
      clearTimeout(timerId);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = "info", duration = 3000) => {
      const id = `${Date.now()}-${nextIdRef.current++}`;
      setToasts((prev) => {
        const next = [...prev, { id, message, type }];
        // Drop oldest toasts beyond the cap; clear their timers
        if (next.length > MAX_TOASTS) {
          const overflow = next.slice(0, next.length - MAX_TOASTS);
          overflow.forEach((toast) => {
            const timerId = timersRef.current.get(toast.id);
            if (timerId) {
              clearTimeout(timerId);
              timersRef.current.delete(toast.id);
            }
          });
          return next.slice(-MAX_TOASTS);
        }
        return next;
      });

      if (duration > 0) {
        const timerId = setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
          timersRef.current.delete(id);
        }, duration);
        timersRef.current.set(id, timerId);
      }

      return id;
    },
    []
  );

  const success = useCallback((message, duration) => addToast(message, "success", duration), [addToast]);
  const error = useCallback(
    (message, duration = 5000) => addToast(message, "error", duration),
    [addToast]
  );
  const info = useCallback((message, duration) => addToast(message, "info", duration), [addToast]);
  const warning = useCallback(
    (message, duration = 4000) => addToast(message, "warning", duration),
    [addToast]
  );

  return (
    <ToastContext.Provider value={{ addToast, removeToast, success, error, info, warning }}>
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}

function ToastContainer({ toasts, onRemove }) {
  const { t } = useI18n();
  return (
    <div className="toast-container" aria-label={t("toast.notifications")}>
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onRemove={() => onRemove(toast.id)} />
      ))}
    </div>
  );
}

function Toast({ toast, onRemove }) {
  const { t } = useI18n();
  const isUrgent = toast.type === "error" || toast.type === "warning";
  return (
    <div
      className={`toast toast-${toast.type}`}
      role={isUrgent ? "alert" : "status"}
      aria-live={isUrgent ? "assertive" : "polite"}
      aria-atomic="true"
    >
      <span className="toast-icon" aria-hidden="true">
        {getIcon(toast.type)}
      </span>
      <span className="toast-message">{toast.message}</span>
      <button className="toast-close" onClick={onRemove} aria-label={t("toast.close")} type="button">
        ✕
      </button>
    </div>
  );
}

function getIcon(type) {
  switch (type) {
    case "success":
      return "✓";
    case "error":
      return "✕";
    case "warning":
      return "⚠";
    case "info":
    default:
      return "ℹ";
  }
}
