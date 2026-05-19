import { useState, useEffect } from "react";

export function UpdateNotifier() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateDownloaded, setUpdateDownloaded] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Only run in Electron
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
      console.error("Update error:", err);
      setError(err.message || "Error checking for updates");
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
    <div
      style={{
        position: "fixed",
        bottom: "20px",
        right: "20px",
        zIndex: 10000,
        maxWidth: "400px",
      }}
    >
      <div
        style={{
          background: "#1a1a2e",
          border: "1px solid #4a4a6a",
          borderRadius: "8px",
          padding: "16px",
          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.5)",
          color: "#fff",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "12px",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "16px", color: "#64ffda" }}>
            🔄 Actualización Disponible
          </h3>
          <button
            onClick={handleDismiss}
            style={{
              background: "none",
              border: "none",
              color: "#888",
              fontSize: "20px",
              cursor: "pointer",
              padding: "0 4px",
            }}
          >
            ×
          </button>
        </div>

        {error && (
          <div
            style={{
              background: "rgba(255, 82, 82, 0.2)",
              border: "1px solid #ff5252",
              borderRadius: "4px",
              padding: "8px",
              marginBottom: "12px",
              fontSize: "13px",
            }}
          >
            {error}
          </div>
        )}

        {!updateDownloaded ? (
          <>
            <p style={{ margin: "0 0 12px 0", fontSize: "14px", color: "#ccc" }}>
              {downloadProgress > 0
                ? `Descargando actualización... ${downloadProgress}%`
                : "Hay una nueva versión disponible. ¿Deseas descargarla?"}
            </p>

            {downloadProgress > 0 && (
              <div
                style={{
                  background: "#2a2a4a",
                  borderRadius: "4px",
                  height: "8px",
                  marginBottom: "12px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    background: "#64ffda",
                    height: "100%",
                    width: `${downloadProgress}%`,
                    transition: "width 0.3s ease",
                  }}
                />
              </div>
            )}

            <div style={{ display: "flex", gap: "8px" }}>
              {downloadProgress === 0 ? (
                <>
                  <button
                    onClick={handleDownloadUpdate}
                    style={{
                      background: "#64ffda",
                      color: "#1a1a2e",
                      border: "none",
                      borderRadius: "4px",
                      padding: "8px 16px",
                      cursor: "pointer",
                      fontSize: "14px",
                      fontWeight: "600",
                    }}
                  >
                    Descargar
                  </button>
                  <button
                    onClick={handleDismiss}
                    style={{
                      background: "transparent",
                      color: "#888",
                      border: "1px solid #4a4a6a",
                      borderRadius: "4px",
                      padding: "8px 16px",
                      cursor: "pointer",
                      fontSize: "14px",
                    }}
                  >
                    Ahora no
                  </button>
                </>
              ) : (
                <button
                  disabled
                  style={{
                    background: "#4a4a6a",
                    color: "#888",
                    border: "none",
                    borderRadius: "4px",
                    padding: "8px 16px",
                    cursor: "not-allowed",
                    fontSize: "14px",
                  }}
                >
                  Descargando...
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p style={{ margin: "0 0 12px 0", fontSize: "14px", color: "#ccc" }}>
              La actualización ha sido descargada. Reinicia la aplicación para instalarla.
            </p>
            <button
              onClick={handleInstallUpdate}
              style={{
                background: "#64ffda",
                color: "#1a1a2e",
                border: "none",
                borderRadius: "4px",
                padding: "8px 16px",
                cursor: "pointer",
                fontSize: "14px",
                fontWeight: "600",
                width: "100%",
              }}
            >
              Reiniciar e Instalar
            </button>
          </>
        )}
      </div>
    </div>
  );
}
