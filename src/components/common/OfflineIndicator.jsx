import { useState, useEffect, useRef } from "react";
import { isOnline } from "../../api/deadlockApi";
import { useI18n } from "../../i18n/I18nProvider";
import "./OfflineIndicator.css";

const RECONNECTED_MS = 3500;

export default function OfflineIndicator() {
  const { t } = useI18n();
  const [online, setOnline] = useState(() => isOnline());
  const [showReconnected, setShowReconnected] = useState(false);
  const wasOfflineRef = useRef(!isOnline());
  const reconnectTimerRef = useRef(null);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      if (wasOfflineRef.current) {
        setShowReconnected(true);
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(() => {
          setShowReconnected(false);
          reconnectTimerRef.current = null;
        }, RECONNECTED_MS);
      }
      wasOfflineRef.current = false;
    };

    const handleOffline = () => {
      wasOfflineRef.current = true;
      setOnline(false);
      setShowReconnected(false);
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    };
  }, []);

  if (!online) {
    return (
      <div className="offline-indicator offline" role="status" aria-live="assertive">
        <span className="offline-icon" aria-hidden="true">
          📡
        </span>
        <span className="offline-text">
          {t("offline.banner")}
        </span>
      </div>
    );
  }

  if (showReconnected) {
    return (
      <div className="offline-indicator online" role="status" aria-live="polite">
        <span className="offline-icon" aria-hidden="true">
          ✅
        </span>
        <span className="offline-text">{t("offline.restored")}</span>
      </div>
    );
  }

  return null;
}
