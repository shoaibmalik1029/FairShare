const { getHouseholdBalances } = require('../services/balanceService');
const { sendSuccess } = require('../utils/response');
const AppError = require('../utils/appError');
const { formatPaisa } = require('../utils/money');
const { logActivity } = require('../utils/activityLogger');
const { createNotification } = require('../utils/notificationHelper');

/**
 * GET /api/households/:id/balances
 * Computes live balances and simplified debts from expenses and settlements.
 */
async function getBalances(req, res, next) {
  try {
    const result = await getHouseholdBalances(req.household._id);
    return sendSuccess(res, 'Balances computed', result);
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/households/:id/balances/nudge
 * Sends a payment reminder notification to a roommate who owes money.
 */
async function nudgeMember(req, res, next) {
  try {
    const { toUserId, amount } = req.body;
    const memberIds = req.household.members.map((m) => String(m.userId));
    if (!memberIds.includes(String(toUserId))) {
      return next(new AppError('Target user is not a household member.', 400));
    }

    if (String(toUserId) === String(req.user._id)) {
      return next(new AppError('You cannot nudge yourself.', 400));
    }

    const numericAmount = Number(amount);
    await createNotification({
      userId: toUserId,
      householdId: req.household._id,
      type: 'payment_reminder',
      title: 'Payment reminder',
      message: `${req.user.name} sent a friendly reminder to settle ${formatPaisa(
        numericAmount
      )} in ${req.household.name}.`,
      refType: 'Household',
      refId: req.household._id,
    });

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'PAYMENT_REMINDER_SENT',
      refType: 'Member',
      refId: toUserId,
      message: `${req.user.name} sent a payment reminder for ${formatPaisa(
        numericAmount
      )}`,
    });

    return sendSuccess(res, 'Payment reminder sent');
  } catch (error) {
    return next(error);
  }
}

module.exports = { getBalances, nudgeMember };
