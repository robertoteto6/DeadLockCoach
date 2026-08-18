import { useI18n } from "../../i18n/I18nProvider";
import "./ErrorMessage.css";

export default function ErrorMessage({ error, onRetry, retryCount }) {
  const { t } = useI18n();
  if (!error) return null;
  const errorText = typeof error === "string" ? error : error.message || String(error);

  const handleReportError = () => {
    const subject = encodeURIComponent(t("errors.reportSubject"));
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
      errorText.includes("connection") ||
      errorText.includes("network") ||
      errorText.includes("offline") ||
      errorText.includes("fetch")
    )
      return t("errors.titleOffline");
    if (errorText.includes("servidor") || errorText.includes("500") || errorText.includes("server"))
      return t("errors.titleServer");
    if (errorText.includes("404") || errorText.includes("not found") || errorText.includes("encontrado"))
      return t("errors.titleNotFound");
    if (
      errorText.includes("demasiadas") ||
      errorText.includes("too many") ||
      errorText.includes("429") ||
      errorText.includes("rate limit")
    )
      return t("errors.titleRate");
    return t("errors.loadFailedTitle");
  };

  const getErrorSolution = () => {
    if (
      errorText.includes("internet") ||
      errorText.includes("conexión") ||
      errorText.includes("network") ||
      errorText.includes("fetch")
    ) {
      return t("errors.solutionOffline");
    }
    if (errorText.includes("servidor") || errorText.includes("500") || errorText.includes("server")) {
      return t("errors.solutionServer");
    }
    if (errorText.includes("404") || errorText.includes("not found") || errorText.includes("encontrado")) {
      return t("errors.solutionNotFound");
    }
    if (
      errorText.includes("demasiadas") ||
      errorText.includes("too many") ||
      errorText.includes("429") ||
      errorText.includes("rate limit")
    ) {
      return t("errors.solutionRate");
    }
    return t("errors.solutionGeneric");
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
            {t("errors.retryCount", { count: retryCount })}
            {retryCount >= 3 && t("errors.retryMax")}
          </p>
        )}
      </div>
      <div className="error-actions">
        {onRetry && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={onRetry}
            aria-label={t("errors.retryAria")}
          >
            🔄 {t("common.retry")}
          </button>
        )}
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => window.location.reload()}
          aria-label={t("errors.reloadAria")}
        >
          🔄 {t("common.reload")}
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={handleReportError}
          aria-label={t("errors.reportAria")}
        >
          {t("errors.report")}
        </button>
      </div>
    </div>
  );
}
