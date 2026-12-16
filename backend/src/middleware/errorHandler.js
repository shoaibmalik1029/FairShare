const { sendError } = require('../utils/response');

/**
 * Catches unmatched API routes and returns a consistent 404 JSON response.
 */
function notFoundHandler(req, res) {
  return sendError(
    res,
    `Route not found: ${req.method} ${req.originalUrl}`,
    404
  );
}

/**
 * Centralized Express error-handling middleware.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let data = err.data || null;

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    const messages = Object.values(err.errors).map((e) => e.message);
    message = messages[0] || 'Validation error';
    data = { errors: messages };
  }

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // MongoDB duplicate key error (e.g. duplicate email or inviteCode)
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `Duplicate value for ${field}`;
  }

  if (statusCode >= 500) {
    console.error('[Error]', err);
  }

  return sendError(res, message, statusCode, data);
}

module.exports = { notFoundHandler, errorHandler };
