const mongoose = require('mongoose');
const { RecurringExpense } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');
const { calculateSplits, formatPaisa } = require('../utils/money');
const { logActivity } = require('../utils/activityLogger');
const {
  processDueRecurringExpenses,
} = require('../services/recurringService');

/**
 * GET /api/households/:id/recurring
 */
async function getRecurringExpenses(req, res, next) {
  try {
    const recurringExpenses = await RecurringExpense.find({
      householdId: req.household._id,
    })
      .populate('paidBy', 'name email')
      .populate('createdBy', 'name email')
      .populate('splits.userId', 'name email')
      .sort({ active: -1, nextRunAt: 1 });

    return sendSuccess(res, 'Recurring expenses fetched', {
      recurringExpenses,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/households/:id/recurring
 */
async function createRecurringExpense(req, res, next) {
  try {
    const {
      title,
      amount,
      category,
      paidBy,
      splitType,
      splits,
      note,
      frequency,
      dayOfMonth,
      nextRunAt,
    } = req.body;

    const memberIds = req.household.members.map((m) => String(m.userId));
    if (!memberIds.includes(String(paidBy))) {
      return next(
        new AppError('Payer (paidBy) must be a member of this household.', 400)
      );
    }

    const numericAmount = Number(amount);
    // Validate splits using the exact paisa engine
    const computedSplits = calculateSplits(
      numericAmount,
      splitType,
      splits,
      memberIds
    );

    const splitsToStore = computedSplits.map((s) => {
      const original = (splits || []).find(
        (item) => String(item.userId) === String(s.userId)
      );
      return {
        userId: s.userId,
        share: s.share,
        percentage: original?.percentage ? Number(original.percentage) : 0,
      };
    });

    const parsedDay = Math.min(28, Math.max(1, Number(dayOfMonth) || 1));
    let startRun = nextRunAt ? new Date(nextRunAt) : new Date();
    if (Number.isNaN(startRun.getTime())) {
      startRun = new Date();
    }

    const recurring = await RecurringExpense.create({
      householdId: req.household._id,
      title: String(title).trim(),
      amount: numericAmount,
      category,
      paidBy,
      splitType,
      splits: splitsToStore,
      note: note ? String(note).trim() : '',
      frequency: frequency || 'monthly',
      dayOfMonth: parsedDay,
      nextRunAt: startRun,
      active: true,
      createdBy: req.user._id,
    });

    await recurring.populate([
      { path: 'paidBy', select: 'name email' },
      { path: 'createdBy', select: 'name email' },
      { path: 'splits.userId', select: 'name email' },
    ]);

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'RECURRING_EXPENSE_CREATED',
      refType: 'RecurringExpense',
      refId: recurring._id,
      message: `${req.user.name} set up recurring expense "${recurring.title}" (${formatPaisa(
        recurring.amount
      )}, ${recurring.frequency})`,
    });

    return sendSuccess(
      res,
      'Recurring expense created successfully',
      { recurringExpense: recurring },
      201
    );
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/households/:id/recurring/:recurringId
 */
async function updateRecurringExpense(req, res, next) {
  try {
    const { recurringId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(recurringId)) {
      return next(new AppError('Invalid recurring expense ID format.', 400));
    }

    const recurring = await RecurringExpense.findOne({
      _id: recurringId,
      householdId: req.household._id,
    });
    if (!recurring) {
      return next(new AppError('Recurring expense not found.', 404));
    }

    const isOwner = recurring.createdBy.equals(req.user._id);
    if (req.memberRole !== 'admin' && !isOwner) {
      return next(
        new AppError('You can only edit recurring expenses that you created.', 403)
      );
    }

    const memberIds = req.household.members.map((m) => String(m.userId));
    const nextAmount =
      req.body.amount !== undefined ? Number(req.body.amount) : recurring.amount;
    const nextPaidBy =
      req.body.paidBy !== undefined ? req.body.paidBy : recurring.paidBy;
    const nextSplitType =
      req.body.splitType !== undefined ? req.body.splitType : recurring.splitType;

    if (!memberIds.includes(String(nextPaidBy))) {
      return next(
        new AppError('Payer (paidBy) must be a member of this household.', 400)
      );
    }

    if (
      req.body.amount !== undefined ||
      req.body.splitType !== undefined ||
      req.body.splits !== undefined
    ) {
      const splitsInput =
        req.body.splits !== undefined
          ? req.body.splits
          : recurring.splits.map((s) => ({
              userId: String(s.userId),
              share: s.share,
              percentage: s.percentage,
            }));

      const computed = calculateSplits(
        nextAmount,
        nextSplitType,
        splitsInput,
        memberIds
      );
      recurring.splits = computed.map((s) => {
        const orig = (splitsInput || []).find(
          (i) => String(i.userId) === String(s.userId)
        );
        return {
          userId: s.userId,
          share: s.share,
          percentage: orig?.percentage ? Number(orig.percentage) : 0,
        };
      });
    }

    if (req.body.title !== undefined) recurring.title = String(req.body.title).trim();
    if (req.body.category !== undefined) recurring.category = req.body.category;
    if (req.body.note !== undefined) recurring.note = String(req.body.note).trim();
    if (req.body.frequency !== undefined) recurring.frequency = req.body.frequency;
    if (req.body.dayOfMonth !== undefined) {
      recurring.dayOfMonth = Math.min(28, Math.max(1, Number(req.body.dayOfMonth) || 1));
    }
    if (req.body.nextRunAt !== undefined) {
      recurring.nextRunAt = new Date(req.body.nextRunAt);
    }

    recurring.amount = nextAmount;
    recurring.paidBy = nextPaidBy;
    recurring.splitType = nextSplitType;

    await recurring.save();
    await recurring.populate([
      { path: 'paidBy', select: 'name email' },
      { path: 'createdBy', select: 'name email' },
      { path: 'splits.userId', select: 'name email' },
    ]);

    return sendSuccess(res, 'Recurring expense updated', {
      recurringExpense: recurring,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/households/:id/recurring/:recurringId/toggle
 */
async function toggleRecurringExpense(req, res, next) {
  try {
    const { recurringId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(recurringId)) {
      return next(new AppError('Invalid recurring expense ID format.', 400));
    }

    const recurring = await RecurringExpense.findOne({
      _id: recurringId,
      householdId: req.household._id,
    });
    if (!recurring) {
      return next(new AppError('Recurring expense not found.', 404));
    }

    const isOwner = recurring.createdBy.equals(req.user._id);
    if (req.memberRole !== 'admin' && !isOwner) {
      return next(
        new AppError('You can only toggle recurring expenses that you created.', 403)
      );
    }

    recurring.active = !recurring.active;
    await recurring.save();

    return sendSuccess(
      res,
      recurring.active ? 'Recurring expense resumed' : 'Recurring expense paused',
      { recurringExpense: recurring }
    );
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/households/:id/recurring/:recurringId
 */
async function deleteRecurringExpense(req, res, next) {
  try {
    const { recurringId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(recurringId)) {
      return next(new AppError('Invalid recurring expense ID format.', 400));
    }

    const recurring = await RecurringExpense.findOne({
      _id: recurringId,
      householdId: req.household._id,
    });
    if (!recurring) {
      return next(new AppError('Recurring expense not found.', 404));
    }

    const isOwner = recurring.createdBy.equals(req.user._id);
    if (req.memberRole !== 'admin' && !isOwner) {
      return next(
        new AppError('You can only delete recurring expenses that you created.', 403)
      );
    }

    await RecurringExpense.deleteOne({ _id: recurring._id });

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'RECURRING_EXPENSE_DELETED',
      refType: 'RecurringExpense',
      refId: recurring._id,
      message: `${req.user.name} deleted recurring expense "${recurring.title}"`,
    });

    return sendSuccess(res, 'Recurring expense deleted', {
      deletedRecurringId: recurring._id,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/households/:id/recurring/run-due
 */
async function runDueRecurringNow(req, res, next) {
  try {
    const result = await processDueRecurringExpenses({
      householdId: req.household._id,
    });
    return sendSuccess(
      res,
      result.processedCount > 0
        ? `Generated ${result.processedCount} due recurring expense(s)`
        : 'No recurring expenses were due',
      result
    );
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getRecurringExpenses,
  createRecurringExpense,
  updateRecurringExpense,
  toggleRecurringExpense,
  deleteRecurringExpense,
  runDueRecurringNow,
};
