const mongoose = require('mongoose');
const { Notification } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');

/**
 * GET /api/notifications
 * Returns latest 30 notifications for the current user and unreadCount.
 */
async function getNotifications(req, res, next) {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      Notification.countDocuments({ userId: req.user._id, read: false }),
    ]);

    return sendSuccess(res, 'Notifications fetched', {
      notifications,
      unreadCount,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/notifications/read-all
 */
async function markAllAsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { userId: req.user._id, read: false },
      { $set: { read: true } }
    );
    return sendSuccess(res, 'All notifications marked as read', {
      unreadCount: 0,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/notifications/:notificationId/read
 */
async function markAsRead(req, res, next) {
  try {
    const { notificationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(notificationId)) {
      return next(new AppError('Invalid notification ID format.', 400));
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, userId: req.user._id },
      { $set: { read: true } },
      { new: true }
    );

    if (!notification) {
      return next(new AppError('Notification not found.', 404));
    }

    const unreadCount = await Notification.countDocuments({
      userId: req.user._id,
      read: false,
    });

    return sendSuccess(res, 'Notification marked as read', {
      notification,
      unreadCount,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getNotifications,
  markAllAsRead,
  markAsRead,
};
