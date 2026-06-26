import { ERROR_CODES } from "./errorCodes.js";

export class AppError extends Error {
  constructor({
    message,
    statusCode = 500,
    code = ERROR_CODES.INTERNAL_SERVER_ERROR,
    errors = []
  }) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    Error.captureStackTrace?.(this, this.constructor);
  }
}
