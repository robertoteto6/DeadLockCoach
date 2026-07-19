import { Component } from "react";
import "./ErrorBoundary.css";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary" role="alert">
          <div className="error-boundary-content">
            <span className="error-icon" aria-hidden="true">
              !
            </span>
            <h2>Algo salió mal</h2>
            <p>Ha ocurrido un error inesperado. Intenta recargar la página.</p>
            <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>
              Recargar página
            </button>
            <button className="btn btn-ghost" type="button" onClick={this.handleRetry}>
              Intentar de nuevo
            </button>
            {import.meta.env.DEV && this.state.error && (
              <details
                className="error-boundary-details"
                style={{ marginTop: "1.5rem", width: "100%", textAlign: "left" }}
              >
                <summary
                  style={{
                    cursor: "pointer",
                    fontWeight: 600,
                    color: "var(--accent-red, #f44)",
                  }}
                >
                  Detalles del error (solo desarrollo)
                </summary>
                <pre
                  style={{
                    marginTop: "0.5rem",
                    padding: "1rem",
                    background: "rgba(0,0,0,0.4)",
                    borderRadius: "8px",
                    fontSize: "0.75rem",
                    overflow: "auto",
                    maxHeight: "300px",
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                    color: "var(--text-secondary, #ccc)",
                  }}
                >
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
