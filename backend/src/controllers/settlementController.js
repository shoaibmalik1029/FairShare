const mongoose = require('mongoose');
const { Settlement } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');
const { formatPaisa } = require('../utils/money');
const { logActivity } = require('../utils/activityLogger');
const { createNotification } = require('../utils/notificationHelper');
const { emitHouseholdUpdate } = require('../services/socketService');

/**
 * POST /api/households/:id/settlements
 * If the receiver (`toUser`) logs it themselves, it's immediately confirmed.
 * Otherwise (`fromUser` or another member logs it), it starts as `pending`
 * until the receiver or admin confirms it.
 */
async function createSettlement(req, res, next) {
  try {
    const { fromUser, toUser, amount, note, date } = req.body;

    if (String(fromUser) === String(toUser)) {
      return next(
        new AppError('fromUser and toUser cannot be the same user.', 400)
      );
    }

    const memberIds = req.household.members.map((m) => String(m.userId));
    if (!memberIds.includes(String(fromUser)) || !memberIds.includes(String(toUser))) {
      return next(
        new AppError('Both fromUser and toUser must be household members.', 400)
      );
    }

    const isReceiverLogging = String(toUser) === String(req.user._id);
    const status = isReceiverLogging ? 'confirmed' : 'pending';

    const settlement = await Settlement.create({
      householdId: req.household._id,
      fromUser,
      toUser,
      amount: Number(amount),
      note: note ? String(note).trim() : '',
      date: date ? new Date(date) : new Date(),
      status,
      createdBy: req.user._id,
      confirmedAt: isReceiverLogging ? new Date() : null,
    });

    await settlement.populate([
      { path: 'fromUser', select: 'name email' },
      { path: 'toUser', select: 'name email' },
    ]);

    const fromName = settlement.fromUser?.name || 'Member';
    const toName = settlement.toUser?.name || 'Member';

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: isReceiverLogging ? 'SETTLEMENT_CONFIRMED' : 'SETTLEMENT_RECORDED',
      refType: 'Settlement',
      refId: settlement._id,
      message: isReceiverLogging
        ? `${fromName} paid ${toName} ${formatPaisa(settlement.amount)} (confirmed)`
        : `${fromName} marked a payment of ${formatPaisa(
            settlement.amount
          )} to ${toName} (pending confirmation)`,
    });

    if (!isReceiverLogging) {
      await createNotification({
        userId: toUser,
        householdId: req.household._id,
        type: 'settlement_pending',
        title: 'Settlement awaiting confirmation',
        message: `${fromName} marked a payment of ${formatPaisa(
          settlement.amount
        )} to you in ${req.household.name}. Please confirm once received.`,
        refType: 'Settlement',
        refId: settlement._id,
      });
    }

    emitHouseholdUpdate(req.household._id, 'settlement:updated', {
      settlementId: settlement._id,
    });

    return sendSuccess(
      res,
      isReceiverLogging
        ? 'Settlement recorded and confirmed'
        : 'Settlement recorded — awaiting receiver confirmation',
      { settlement },
      201
    );
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/households/:id/settlements
 */
async function getSettlements(req, res, next) {
  try {
    const settlements = await Settlement.find({
      householdId: req.household._id,
    })
      .populate('fromUser', 'name email')
      .populate('toUser', 'name email')
      .sort({ date: -1, createdAt: -1 });

    return sendSuccess(res, 'Settlements fetched', { settlements });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/households/:id/settlements/:settlementId/confirm
 * Receiver (`toUser`) or household admin confirms a pending settlement.
 */
async function confirmSettlement(req, res, next) {
  try {
    const { settlementId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(settlementId)) {
      return next(new AppError('Invalid settlement ID format.', 400));
    }

    const settlement = await Settlement.findOne({
      _id: settlementId,
      householdId: req.household._id,
    });
    if (!settlement) {
      return next(new AppError('Settlement not found.', 404));
    }

    const isReceiver = String(settlement.toUser) === String(req.user._id);
    if (!isReceiver && req.memberRole !== 'admin') {
      return next(
        new AppError('Only the receiver or an admin can confirm this settlement.', 403)
      );
    }

    if (settlement.status !== 'pending') {
      return next(
        new AppError(`Settlement is already ${settlement.status}.`, 400)
      );
    }

    settlement.status = 'confirmed';
    settlement.confirmedAt = new Date();
    await settlement.save();

    await settlement.populate([
      { path: 'fromUser', select: 'name email' },
      { path: 'toUser', select: 'name email' },
    ]);

    const fromName = settlement.fromUser?.name || 'Member';
    const toName = settlement.toUser?.name || 'Member';

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'SETTLEMENT_CONFIRMED',
      refType: 'Settlement',
      refId: settlement._id,
      message: `${req.user.name} confirmed settlement: ${fromName} paid ${toName} ${formatPaisa(
        settlement.amount
      )}`,
    });

    if (String(settlement.fromUser._id || settlement.fromUser) !== String(req.user._id)) {
      await createNotification({
        userId: settlement.fromUser._id || settlement.fromUser,
        householdId: req.household._id,
        type: 'settlement_confirmed',
        title: 'Settlement confirmed',
        message: `${toName} confirmed your payment of ${formatPaisa(
          settlement.amount
        )} in ${req.household.name}.`,
        refType: 'Settlement',
        refId: settlement._id,
      });
    }

    emitHouseholdUpdate(req.household._id, 'settlement:updated', {
      settlementId: settlement._id,
    });

    return sendSuccess(res, 'Settlement confirmed', { settlement });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/households/:id/settlements/:settlementId/reject
 * Receiver (`toUser`) or household admin rejects a pending settlement.
 */
async function rejectSettlement(req, res, next) {
  try {
    const { settlementId } = req.params;
    const { reason } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(settlementId)) {
      return next(new AppError('Invalid settlement ID format.', 400));
    }

    const settlement = await Settlement.findOne({
      _id: settlementId,
      householdId: req.household._id,
    });
    if (!settlement) {
      return next(new AppError('Settlement not found.', 404));
    }

    const isReceiver = String(settlement.toUser) === String(req.user._id);
    if (!isReceiver && req.memberRole !== 'admin') {
      return next(
        new AppError('Only the receiver or an admin can reject this settlement.', 403)
      );
    }

    if (settlement.status !== 'pending') {
      return next(
        new AppError(`Settlement is already ${settlement.status}.`, 400)
      );
    }

    settlement.status = 'rejected';
    settlement.rejectedAt = new Date();
    settlement.rejectedReason = reason ? String(reason).trim() : '';
    await settlement.save();

    await settlement.populate([
      { path: 'fromUser', select: 'name email' },
      { path: 'toUser', select: 'name email' },
    ]);

    const fromName = settlement.fromUser?.name || 'Member';
    const toName = settlement.toUser?.name || 'Member';

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'SETTLEMENT_REJECTED',
      refType: 'Settlement',
      refId: settlement._id,
      message: `${req.user.name} rejected settlement of ${formatPaisa(
        settlement.amount
      )} (${fromName} → ${toName})`,
    });

    if (String(settlement.fromUser._id || settlement.fromUser) !== String(req.user._id)) {
      await createNotification({
        userId: settlement.fromUser._id || settlement.fromUser,
        householdId: req.household._id,
        type: 'settlement_rejected',
        title: 'Settlement rejected',
        message: `${toName} rejected your payment of ${formatPaisa(
          settlement.amount
        )} in ${req.household.name}${
          settlement.rejectedReason ? `: ${settlement.rejectedReason}` : '.'
        }`,
        refType: 'Settlement',
        refId: settlement._id,
      });
    }

    emitHouseholdUpdate(req.household._id, 'settlement:updated', {
      settlementId: settlement._id,
    });

    return sendSuccess(res, 'Settlement rejected', { settlement });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createSettlement,
  getSettlements,
  confirmSettlement,
  rejectSettlement,
};
