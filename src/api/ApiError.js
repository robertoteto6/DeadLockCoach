export class ApiError extends Error {
  constructor(message, { status, url, cause, offline = false, cached = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.url = url;
    this.cause = cause;
    this.offline = offline;
    this.cached = cached;
    this.timestamp = Date.now();
  }

  get isNotFound() { return this.status === 404; }
  get isRateLimited() { return this.status === 429; }
  get isServerError() { return this.status >= 500; }
  get isNetworkError() { return this.offline; }

  toUserMessage() {
    if (this.offline) return 'Sin conexión a internet. Mostrando datos en caché.';
    if (this.status === 404) return 'Recurso no encontrado.';
    if (this.status === 429) return 'Demasiadas solicitudes. Espera unos minutos.';
    if (this.status >= 500) return 'Error del servidor. Inténtalo de nuevo.';
    return this.message;
  }
}
