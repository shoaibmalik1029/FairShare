const { ActivityLog } = require('../models');

/**
 * Persists an audit entry to ActivityLog.
 * Errors are logged without crashing the main request if logging fails.
 */
async function logActivity({
  householdId,
  userId,
  action,
  refType,
  refId = null,
  message,
  changes = null,
}) {
  try {
    await ActivityLog.create({
      householdId,
      userId,
      action,
      refType,
      refId,
      message,
      changes,
    });
  } catch (error) {
    console.error('[ActivityLog] Failed to record activity:', error.message);
  }
}

module.exports = { logActivity };
