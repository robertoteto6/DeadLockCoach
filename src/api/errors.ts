export type ApiErrorKind =
  | "http"
  | "network"
  | "timeout"
  | "abort"
  | "parse"
  | "offline"
  | "unknown";

export type ApiErrorOptions = {
  kind?: ApiErrorKind;
  status?: number;
  url?: string;
  cause?: unknown;
  offline?: boolean;
  cached?: boolean;
};

export class ApiError extends Error {
  kind: ApiErrorKind;
  status?: number;
  url?: string;
  override cause?: unknown;
  offline: boolean;
  cached: boolean;
  timestamp: number;

  constructor(message: string, options: ApiErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = "ApiError";
    this.kind = options.kind ?? (options.offline ? "offline" : "unknown");
    this.status = options.status;
    this.url = options.url;
    this.cause = options.cause;
    this.offline = options.offline ?? this.kind === "offline";
    this.cached = options.cached ?? false;
    this.timestamp = Date.now();
  }

  get isNotFound() {
    return this.status === 404;
  }

  get isRateLimited() {
    return this.status === 429;
  }

  get isServerError() {
    return typeof this.status === "number" && this.status >= 500;
  }

  get isNetworkError() {
    return this.kind === "network" || this.offline;
  }

  toUserMessage() {
    if (this.kind === "timeout") return "La solicitud tardó demasiado. Intenta recargar la página.";
    if (this.offline) return "Sin conexión a internet. Mostrando datos en caché.";
    if (this.status === 404) return "Recurso no encontrado.";
    if (this.status === 429) return "Demasiadas solicitudes. Espera unos minutos.";
    if (this.status && this.status >= 500) return "Error del servidor. Inténtalo de nuevo.";
    if (this.kind === "parse") return "La API devolvió una respuesta inesperada.";
    return this.message;
  }
}
