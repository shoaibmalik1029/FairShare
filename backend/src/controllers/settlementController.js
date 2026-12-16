const { Settlement, User } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');
const { formatPaisa } = require('../utils/money');
const { logActivity } = require('../utils/activityLogger');

/**
 * POST /api/households/:id/settlements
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

    const settlement = await Settlement.create({
      householdId: req.household._id,
      fromUser,
      toUser,
      amount: Number(amount),
      note: note ? String(note).trim() : '',
      date: date ? new Date(date) : new Date(),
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
      action: 'SETTLEMENT_RECORDED',
      refType: 'Settlement',
      refId: settlement._id,
      message: `${fromName} paid ${toName} ${formatPaisa(settlement.amount)}`,
    });

    return sendSuccess(
      res,
      'Settlement recorded successfully',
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

module.exports = { createSettlement, getSettlements };
