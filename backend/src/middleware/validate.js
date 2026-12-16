const { validationResult } = require('express-validator');
const { sendError } = require('../utils/response');

/**
 * Checks express-validator results and returns 400 with field errors if invalid.
 */
function handleValidation(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
    }));
    return sendError(res, errors[0].message || 'Validation failed', 400, {
      errors,
    });
  }
  return next();
}

module.exports = { handleValidation };
