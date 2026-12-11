/** An error whose message is safe to show the user. */
export class HttpError extends Error {
  /**
   * @param {number} status HTTP status code.
   * @param {string} message User-facing message.
   * @param {string} [code] Machine-readable code, e.g. "unavailable".
   */
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const badRequest = (message) => new HttpError(400, message, "invalid-argument");
export const unauthorized = (message = "Sign in required.") => new HttpError(401, message, "unauthenticated");
export const forbidden = (message) => new HttpError(403, message, "permission-denied");
export const notFound = (message) => new HttpError(404, message, "not-found");
export const conflict = (message) => new HttpError(409, message, "failed-precondition");
export const unavailable = (message) => new HttpError(503, message, "unavailable");

export function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
