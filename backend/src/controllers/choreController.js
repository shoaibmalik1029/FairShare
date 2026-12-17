const mongoose = require('mongoose');
const { Chore } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');
const { logActivity } = require('../utils/activityLogger');
const { createNotification } = require('../utils/notificationHelper');
const { emitHouseholdUpdate } = require('../services/socketService');

async function getChores(req, res, next) {
  try {
    const chores = await Chore.find({ householdId: req.household._id })
      .populate('assignedTo', 'name email')
      .populate('rotationOrder', 'name email')
      .populate('history.completedBy', 'name')
      .sort({ dueDate: 1, createdAt: -1 })
      .lean();

    return sendSuccess(res, 'Chores fetched', { chores });
  } catch (error) {
    return next(error);
  }
}

async function createChore(req, res, next) {
  try {
    const { title, rotationOrder, frequencyDays, dueDate } = req.body;
    const memberIds = req.household.members.map((m) => String(m.userId));

    let order =
      Array.isArray(rotationOrder) && rotationOrder.length > 0
        ? rotationOrder.map(String).filter((id) => memberIds.includes(id))
        : memberIds;

    if (order.length === 0) {
      order = memberIds;
    }

    const chore = await Chore.create({
      householdId: req.household._id,
      title: String(title).trim(),
      rotationOrder: order,
      currentIndex: 0,
      assignedTo: order[0] || null,
      frequencyDays: Number(frequencyDays) || 7,
      dueDate: dueDate ? new Date(dueDate) : new Date(),
      createdBy: req.user._id,
    });

    await chore.populate([
      { path: 'assignedTo', select: 'name email' },
      { path: 'rotationOrder', select: 'name email' },
    ]);

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'CHORE_CREATED',
      refType: 'Chore',
      refId: chore._id,
      message: `${req.user.name} added chore "${chore.title}"`,
    });

    return sendSuccess(res, 'Chore created', { chore }, 201);
  } catch (error) {
    return next(error);
  }
}

async function completeChore(req, res, next) {
  try {
    const { choreId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(choreId)) {
      return next(new AppError('Invalid chore ID format.', 400));
    }

    const chore = await Chore.findOne({
      _id: choreId,
      householdId: req.household._id,
    });
    if (!chore) {
      return next(new AppError('Chore not found.', 404));
    }

    const now = new Date();
    chore.history.push({ completedBy: req.user._id, completedAt: now });
    chore.lastCompletedAt = now;

    if (chore.rotationOrder.length > 0) {
      chore.currentIndex = (chore.currentIndex + 1) % chore.rotationOrder.length;
      chore.assignedTo = chore.rotationOrder[chore.currentIndex];
    }

    const nextDue = new Date(now);
    nextDue.setDate(nextDue.getDate() + (chore.frequencyDays || 7));
    chore.dueDate = nextDue;

    await chore.save();
    await chore.populate([
      { path: 'assignedTo', select: 'name email' },
      { path: 'rotationOrder', select: 'name email' },
      { path: 'history.completedBy', select: 'name' },
    ]);

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'CHORE_COMPLETED',
      refType: 'Chore',
      refId: chore._id,
      message: `${req.user.name} completed "${chore.title}" — next up: ${
        chore.assignedTo?.name || 'Member'
      }`,
    });

    if (
      chore.assignedTo &&
      String(chore.assignedTo._id || chore.assignedTo) !== String(req.user._id)
    ) {
      await createNotification({
        userId: chore.assignedTo._id || chore.assignedTo,
        householdId: req.household._id,
        type: 'chore_assigned',
        title: `Your turn: ${chore.title}`,
        message: `${req.user.name} completed "${chore.title}". You're up next in ${req.household.name}!`,
        refType: 'Chore',
        refId: chore._id,
      });
    }

    emitHouseholdUpdate(req.household._id, 'chore:updated', {
      choreId: chore._id,
    });

    return sendSuccess(res, 'Chore completed and rotated', { chore });
  } catch (error) {
    return next(error);
  }
}

async function deleteChore(req, res, next) {
  try {
    const { choreId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(choreId)) {
      return next(new AppError('Invalid chore ID format.', 400));
    }

    const chore = await Chore.findOne({
      _id: choreId,
      householdId: req.household._id,
    });
    if (!chore) {
      return next(new AppError('Chore not found.', 404));
    }

    if (req.memberRole !== 'admin' && !chore.createdBy.equals(req.user._id)) {
      return next(new AppError('You can only delete chores you created.', 403));
    }

    await Chore.deleteOne({ _id: chore._id });
    return sendSuccess(res, 'Chore deleted', { deletedChoreId: chore._id });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getChores,
  createChore,
  completeChore,
  deleteChore,
};
