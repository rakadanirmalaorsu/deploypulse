/**
 * Custom error class so controllers can throw errors with an HTTP status code.
 * The central error handler (middleware/errorHandler.js) turns these into JSON.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

module.exports = AppError;
