const { Notification } = require('../models');

/**
 * Safely creates a single in-app notification without throwing on failure.
 */
async function createNotification({
  userId,
  householdId = null,
  type,
  title,
  message,
  refType = null,
  refId = null,
}) {
  try {
    if (!userId) return null;
    return await Notification.create({
      userId,
      householdId,
      type,
      title,
      message,
      refType,
      refId,
    });
  } catch (err) {
    console.error('[Notification] Failed to create notification:', err.message);
    return null;
  }
}

/**
 * Sends a notification to all members of a household except `excludeUserId`.
 */
async function notifyHouseholdMembers({
  household,
  excludeUserId = null,
  type,
  title,
  message,
  refType = null,
  refId = null,
}) {
  try {
    if (!household || !Array.isArray(household.members)) return [];
    const excludeId = excludeUserId ? String(excludeUserId) : null;
    const recipients = household.members
      .map((m) => String(m.userId?._id || m.userId))
      .filter((uid) => uid && uid !== excludeId);

    if (recipients.length === 0) return [];

    const docs = recipients.map((uid) => ({
      userId: uid,
      householdId: household._id,
      type,
      title,
      message,
      refType,
      refId,
    }));

    return await Notification.insertMany(docs);
  } catch (err) {
    console.error('[Notification] Failed to notify household members:', err.message);
    return [];
  }
}

module.exports = {
  createNotification,
  notifyHouseholdMembers,
};
