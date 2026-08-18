import { useState, useEffect } from "react";
import { t } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import "./UpdateNotifier.css";

export function UpdateNotifier() {
  useI18n();
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateDownloaded, setUpdateDownloaded] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!window.isElectron || !window.electronAPI) return;

    const { electronAPI } = window;

    const handleUpdateAvailable = () => {
      setUpdateAvailable(true);
      setError(null);
    };

    const handleUpdateNotAvailable = () => {
      setUpdateAvailable(false);
    };

    const handleUpdateDownloaded = () => {
      setUpdateDownloaded(true);
      setDownloadProgress(100);
    };

    const handleUpdateError = (err) => {
      console.error("Error de actualización:", err);
      setError(err.message || t("update.searchError"));
    };

    const handleDownloadProgress = (progress) => {
      setDownloadProgress(Math.round(Number(progress?.percent) || 0));
    };

    const removeUpdateAvailable = electronAPI.onUpdateAvailable(handleUpdateAvailable);
    const removeUpdateNotAvailable = electronAPI.onUpdateNotAvailable(handleUpdateNotAvailable);
    const removeUpdateDownloaded = electronAPI.onUpdateDownloaded(handleUpdateDownloaded);
    const removeUpdateError = electronAPI.onUpdateError(handleUpdateError);
    const removeDownloadProgress = electronAPI.onDownloadProgress(handleDownloadProgress);

    return () => {
      removeUpdateAvailable();
      removeUpdateNotAvailable();
      removeUpdateDownloaded();
      removeUpdateError();
      removeDownloadProgress();
    };
  }, []);

  const handleDownloadUpdate = async () => {
    try {
      await window.electronAPI.downloadUpdate();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleInstallUpdate = () => {
    window.electronAPI.installUpdate();
  };

  const handleDismiss = () => {
    setUpdateAvailable(false);
    setUpdateDownloaded(false);
    setError(null);
  };

  if (!window.isElectron || !updateAvailable) return null;

  return (
    <div className="update-notifier">
      <div className="glass-card update-notifier-card">
        <div className="update-notifier-header">
          <h3 className="update-notifier-title">{t("update.title")}</h3>
          <button className="update-notifier-close" onClick={handleDismiss} aria-label={t("common.close")}>
            ×
          </button>
        </div>

        {error && <div className="update-notifier-error">{error}</div>}

        {!updateDownloaded ? (
          <>
            <p className="update-notifier-message">
              {downloadProgress > 0
                ? t("update.downloading", { progress: downloadProgress })
                : t("update.available")}
            </p>

            {downloadProgress > 0 && (
              <div className="update-notifier-progress">
                <div className="update-notifier-progress-bar" style={{ width: `${downloadProgress}%` }} />
              </div>
            )}

            <div className="update-notifier-actions">
              {downloadProgress === 0 ? (
                <>
                  <button className="update-notifier-btn update-notifier-btn-primary" onClick={handleDownloadUpdate}>
                    {t("update.download")}
                  </button>
                  <button className="update-notifier-btn update-notifier-btn-secondary" onClick={handleDismiss}>
                    {t("update.later")}
                  </button>
                </>
              ) : (
                <button className="update-notifier-btn" disabled>
                  {t("update.downloadingBtn")}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="update-notifier-message">
              {t("update.ready")}
            </p>
            <button className="update-notifier-btn update-notifier-btn-primary" onClick={handleInstallUpdate} style={{ width: "100%" }}>
              {t("update.restart")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
