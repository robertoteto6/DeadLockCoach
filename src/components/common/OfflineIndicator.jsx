import { useState, useEffect } from "react";
import { isOnline } from "../../api/deadlockApi";
import "./OfflineIndicator.css";

export default function OfflineIndicator() {
  const [online, setOnline] = useState(isOnline());

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div className="offline-indicator" role="status" aria-live="polite">
      <span className="offline-icon" aria-hidden="true">
        📡
      </span>
      <span className="offline-text">Modo sin conexión — mostrando datos en caché</span>
    </div>
  );
}
