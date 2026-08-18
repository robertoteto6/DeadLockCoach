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

import { t } from "../i18n";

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
    if (this.kind === "timeout") return t("errors.timeout");
    if (this.offline) {
      return this.cached ? t("errors.offlineCached") : t("errors.offline");
    }
    if (this.status === 404) return t("errors.notFound");
    if (this.status === 429) return t("errors.rateLimited");
    if (this.status && this.status >= 500) return t("errors.server");
    if (this.kind === "parse") return t("errors.parse");
    return this.message;
  }
}
