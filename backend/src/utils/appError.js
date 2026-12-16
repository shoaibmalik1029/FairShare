/**
 * Custom operational error class with an HTTP status code.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, data = null) {
    super(message);
    this.statusCode = statusCode;
    this.data = data;
    this.isOperational = true;
  }
}

module.exports = AppError;
