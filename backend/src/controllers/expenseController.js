const mongoose = require('mongoose');
const { Expense } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');
const { calculateSplits, formatPaisa } = require('../utils/money');
const { logActivity } = require('../utils/activityLogger');

/**
 * POST /api/households/:id/expenses
 */
async function createExpense(req, res, next) {
  try {
    const { title, amount, category, paidBy, splitType, splits, date, note } =
      req.body;

    const memberIds = req.household.members.map((m) => String(m.userId));
    if (!memberIds.includes(String(paidBy))) {
      return next(
        new AppError('Payer (paidBy) must be a member of this household.', 400)
      );
    }

    const numericAmount = Number(amount);
    const computedSplits = calculateSplits(
      numericAmount,
      splitType,
      splits,
      memberIds
    );

    const expense = await Expense.create({
      householdId: req.household._id,
      title: String(title).trim(),
      amount: numericAmount,
      category,
      paidBy,
      splitType,
      splits: computedSplits,
      date: date ? new Date(date) : new Date(),
      createdBy: req.user._id,
      note: note ? String(note).trim() : '',
    });

    await expense.populate([
      { path: 'paidBy', select: 'name email' },
      { path: 'createdBy', select: 'name email' },
      { path: 'splits.userId', select: 'name email' },
    ]);

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'EXPENSE_ADDED',
      refType: 'Expense',
      refId: expense._id,
      message: `${req.user.name} added "${expense.title}" (${formatPaisa(
        expense.amount
      )})`,
    });

    return sendSuccess(
      res,
      'Expense created successfully',
      { expense },
      201
    );
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/households/:id/expenses
 * Query params: page, limit, startDate, endDate, category, member, search
 */
async function getExpenses(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { householdId: req.household._id };

    if (req.query.category) {
      filter.category = req.query.category;
    }

    if (req.query.member && mongoose.Types.ObjectId.isValid(req.query.member)) {
      const memberId = new mongoose.Types.ObjectId(req.query.member);
      filter.$or = [{ paidBy: memberId }, { 'splits.userId': memberId }];
    }

    if (req.query.startDate || req.query.endDate) {
      filter.date = {};
      if (req.query.startDate) {
        filter.date.$gte = new Date(req.query.startDate);
      }
      if (req.query.endDate) {
        const end = new Date(req.query.endDate);
        end.setHours(23, 59, 59, 999);
        filter.date.$lte = end;
      }
    }

    if (req.query.search && String(req.query.search).trim()) {
      filter.title = {
        $regex: String(req.query.search).trim(),
        $options: 'i',
      };
    }

    const [expenses, total] = await Promise.all([
      Expense.find(filter)
        .populate('paidBy', 'name email')
        .populate('createdBy', 'name email')
        .populate('splits.userId', 'name email')
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Expense.countDocuments(filter),
    ]);

    return sendSuccess(res, 'Expenses fetched', {
      expenses,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/households/:id/expenses/:expenseId
 * Admin can edit any; member can edit only their own.
 */
async function updateExpense(req, res, next) {
  try {
    const { expenseId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(expenseId)) {
      return next(new AppError('Invalid expense ID format.', 400));
    }

    const expense = await Expense.findOne({
      _id: expenseId,
      householdId: req.household._id,
    });
    if (!expense) {
      return next(new AppError('Expense not found.', 404));
    }

    const isOwner = expense.createdBy.equals(req.user._id);
    if (req.memberRole !== 'admin' && !isOwner) {
      return next(
        new AppError('You can only edit expenses that you created.', 403)
      );
    }

    const memberIds = req.household.members.map((m) => String(m.userId));
    const nextAmount =
      req.body.amount !== undefined ? Number(req.body.amount) : expense.amount;
    const nextPaidBy =
      req.body.paidBy !== undefined ? req.body.paidBy : expense.paidBy;
    const nextSplitType =
      req.body.splitType !== undefined ? req.body.splitType : expense.splitType;

    if (!memberIds.includes(String(nextPaidBy))) {
      return next(
        new AppError('Payer (paidBy) must be a member of this household.', 400)
      );
    }

    // Recompute splits if amount, splitType, or splits changed
    let nextSplits = expense.splits;
    if (
      req.body.amount !== undefined ||
      req.body.splitType !== undefined ||
      req.body.splits !== undefined
    ) {
      const splitsInput =
        req.body.splits !== undefined
          ? req.body.splits
          : expense.splits.map((s) => ({
              userId: String(s.userId),
              share: s.share,
            }));

      nextSplits = calculateSplits(
        nextAmount,
        nextSplitType,
        splitsInput,
        memberIds
      );
    }

    if (req.body.title !== undefined) expense.title = String(req.body.title).trim();
    if (req.body.category !== undefined) expense.category = req.body.category;
    if (req.body.date !== undefined) expense.date = new Date(req.body.date);
    if (req.body.note !== undefined) expense.note = String(req.body.note).trim();

    expense.amount = nextAmount;
    expense.paidBy = nextPaidBy;
    expense.splitType = nextSplitType;
    expense.splits = nextSplits;

    await expense.save();
    await expense.populate([
      { path: 'paidBy', select: 'name email' },
      { path: 'createdBy', select: 'name email' },
      { path: 'splits.userId', select: 'name email' },
    ]);

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'EXPENSE_UPDATED',
      refType: 'Expense',
      refId: expense._id,
      message: `${req.user.name} updated "${expense.title}" (${formatPaisa(
        expense.amount
      )})`,
    });

    return sendSuccess(res, 'Expense updated successfully', { expense });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/households/:id/expenses/:expenseId
 * Admin can delete any; member can delete only their own.
 */
async function deleteExpense(req, res, next) {
  try {
    const { expenseId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(expenseId)) {
      return next(new AppError('Invalid expense ID format.', 400));
    }

    const expense = await Expense.findOne({
      _id: expenseId,
      householdId: req.household._id,
    });
    if (!expense) {
      return next(new AppError('Expense not found.', 404));
    }

    const isOwner = expense.createdBy.equals(req.user._id);
    if (req.memberRole !== 'admin' && !isOwner) {
      return next(
        new AppError('You can only delete expenses that you created.', 403)
      );
    }

    const deletedTitle = expense.title;
    const deletedAmount = expense.amount;
    await Expense.deleteOne({ _id: expense._id });

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'EXPENSE_DELETED',
      refType: 'Expense',
      refId: expense._id,
      message: `${req.user.name} deleted "${deletedTitle}" (${formatPaisa(
        deletedAmount
      )})`,
    });

    return sendSuccess(res, 'Expense deleted successfully', {
      deletedExpenseId: expense._id,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createExpense,
  getExpenses,
  updateExpense,
  deleteExpense,
};
