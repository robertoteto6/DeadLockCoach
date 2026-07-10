import "./ErrorMessage.css";

export default function ErrorMessage({ error, onRetry, retryCount }) {
  if (!error) return null;
  const errorText = typeof error === "string" ? error : error.message || String(error);

  const handleReportError = () => {
    const subject = encodeURIComponent(`Error Report - DeadLockCoach`);
    const body = encodeURIComponent(
      `Error Details:\n${errorText}\n\nURL: ${window.location.href}\nTimestamp: ${new Date().toISOString()}\nUser Agent: ${navigator.userAgent}`
    );
    window.open(`mailto:support@deadlockcoach.com?subject=${subject}&body=${body}`);
  };

  const getErrorIcon = () => {
    if (
      errorText.includes("internet") ||
      errorText.includes("conexión") ||
      errorText.includes("network") ||
      errorText.includes("fetch")
    )
      return "🌐";
    if (errorText.includes("servidor") || errorText.includes("500") || errorText.includes("server"))
      return "🔧";
    if (errorText.includes("404") || errorText.includes("not found")) return "🔍";
    if (errorText.includes("demasiadas") || errorText.includes("429") || errorText.includes("rate limit"))
      return "⏱️";
    return "⚠️";
  };

  const getErrorTitle = () => {
    if (
      errorText.includes("internet") ||
      errorText.includes("conexión") ||
      errorText.includes("network") ||
      errorText.includes("fetch")
    )
      return "Sin conexión";
    if (errorText.includes("servidor") || errorText.includes("500") || errorText.includes("server"))
      return "Error del servidor";
    if (errorText.includes("404") || errorText.includes("not found")) return "No encontrado";
    if (errorText.includes("demasiadas") || errorText.includes("429") || errorText.includes("rate limit"))
      return "Demasiadas solicitudes";
    return "Error al cargar datos";
  };

  const getErrorSolution = () => {
    if (
      errorText.includes("internet") ||
      errorText.includes("conexión") ||
      errorText.includes("network") ||
      errorText.includes("fetch")
    ) {
      return "Verifica tu conexión a internet e inténtalo de nuevo.";
    }
    if (errorText.includes("servidor") || errorText.includes("500") || errorText.includes("server")) {
      return "El servidor está experimentando problemas. Por favor, inténtalo más tarde.";
    }
    if (errorText.includes("404") || errorText.includes("not found")) {
      return "El recurso solicitado no existe. Es posible que haya sido eliminado.";
    }
    if (errorText.includes("demasiadas") || errorText.includes("429") || errorText.includes("rate limit")) {
      return "Has realizado demasiadas solicitudes. Espera unos minutos antes de intentar de nuevo.";
    }
    return "Si el problema persiste, recarga la página o contacta al soporte.";
  };

  const getErrorCode = () => {
    if (errorText.includes("500")) return "500";
    if (errorText.includes("404")) return "404";
    if (errorText.includes("429")) return "429";
    return null;
  };

  const errorCode = getErrorCode();

  return (
    <div className="error-message" role="alert">
      <span className="error-message-icon" aria-hidden="true">
        {getErrorIcon()}
      </span>
      <div className="error-message-content">
        <div className="error-header">
          <h4>{getErrorTitle()}</h4>
          {errorCode && <span className="error-code">{errorCode}</span>}
        </div>
        <p className="error-description">{errorText}</p>
        <p className="error-solution">{getErrorSolution()}</p>
        {retryCount > 0 && (
          <p className="error-retry-count">
            Intentos: {retryCount}
            {retryCount >= 3 && " (Máximo de reintentos alcanzado)"}
          </p>
        )}
      </div>
      <div className="error-actions">
        {onRetry && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={onRetry}
            aria-label="Reintentar cargar datos"
          >
            🔄 Reintentar
          </button>
        )}
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => window.location.reload()}
          aria-label="Recargar página"
        >
          🔄 Recargar página
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={handleReportError}
          aria-label="Reportar error por email"
        >
          📧 Reportar error
        </button>
      </div>
    </div>
  );
}
