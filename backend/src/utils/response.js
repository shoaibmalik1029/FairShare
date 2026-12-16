/**
 * Standard API response helpers so every endpoint returns:
 * { success: boolean, message: string, data: any }
 */

function sendSuccess(res, message, data = null, statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

function sendError(res, message, statusCode = 500, data = null) {
  return res.status(statusCode).json({
    success: false,
    message,
    data,
  });
}

module.exports = { sendSuccess, sendError };
