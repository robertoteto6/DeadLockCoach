import { Component } from "react";
import { subscribeLocale, t } from "../../i18n";
import "./ErrorBoundary.css";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, resetKey: props.resetKey };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  static getDerivedStateFromProps(props, state) {
    // Auto-reset when the parent changes resetKey (e.g. route pathname)
    if (props.resetKey !== undefined && props.resetKey !== state.resetKey) {
      return { hasError: false, error: null, resetKey: props.resetKey };
    }
    return null;
  }

  componentDidMount() {
    this.unsubscribeLocale = subscribeLocale(() => this.forceUpdate());
  }

  componentWillUnmount() {
    this.unsubscribeLocale?.();
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const compact = this.props.variant === "page";
      return (
        <div
          className={`error-boundary${compact ? " error-boundary-page" : ""}`}
          role="alert"
        >
          <div className="error-boundary-content">
            <span className="error-icon" aria-hidden="true">
              !
            </span>
            <h2>{t("errors.boundaryTitle")}</h2>
            <p>
              {compact
                ? t("errors.boundaryPage")
                : t("errors.boundaryApp")}
            </p>
            <button className="btn btn-primary" type="button" onClick={this.handleRetry}>
              {t("errors.tryAgain")}
            </button>
            {!compact && (
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => window.location.reload()}
              >
                {t("common.reload")}
              </button>
            )}
            {import.meta.env.DEV && this.state.error && (
              <details className="error-boundary-details">
                <summary>{t("errors.details")}</summary>
                <pre>
                  {this.state.error.message}
                  {"\n\n"}
                  {this.state.error.stack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
