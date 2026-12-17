const mongoose = require('mongoose');
const { Expense, ExpenseComment } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');
const { calculateSplits, formatPaisa } = require('../utils/money');
const { logActivity } = require('../utils/activityLogger');
const {
  createNotification,
  notifyHouseholdMembers,
} = require('../utils/notificationHelper');
const {
  uploadReceiptBuffer,
  openReceiptDownloadStream,
  deleteReceiptFile,
} = require('../services/receiptStorage');
const { emitHouseholdUpdate } = require('../services/socketService');

/**
 * POST /api/households/:id/expenses
 */
async function createExpense(req, res, next) {
  try {
    const {
      title,
      amount,
      category,
      paidBy,
      splitType,
      splits,
      date,
      note,
      currency,
      originalAmount,
      exchangeRate,
    } = req.body;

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
      currency: currency || 'PKR',
      originalAmount:
        originalAmount !== undefined && originalAmount !== null
          ? Number(originalAmount)
          : null,
      exchangeRate:
        exchangeRate !== undefined && exchangeRate !== null
          ? Number(exchangeRate)
          : 1,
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

    await notifyHouseholdMembers({
      household: req.household,
      excludeUserId: req.user._id,
      type: 'expense_added',
      title: 'New expense added',
      message: `${req.user.name} added "${expense.title}" (${formatPaisa(
        expense.amount
      )}) in ${req.household.name}.`,
      refType: 'Expense',
      refId: expense._id,
    });

    // Check if this expense pushes the category over its monthly budget
    const budget = (req.household.budgets || []).find(
      (b) => b.category === expense.category && b.monthlyLimit > 0
    );
    if (budget) {
      const expDate = new Date(expense.date);
      const startOfMonth = new Date(expDate.getFullYear(), expDate.getMonth(), 1);
      const startOfNextMonth = new Date(
        expDate.getFullYear(),
        expDate.getMonth() + 1,
        1
      );
      const agg = await Expense.aggregate([
        {
          $match: {
            householdId: req.household._id,
            category: expense.category,
            deletedAt: null,
            date: { $gte: startOfMonth, $lt: startOfNextMonth },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      const spent = agg[0]?.total || 0;
      if (spent > budget.monthlyLimit) {
        await notifyHouseholdMembers({
          household: req.household,
          type: 'budget_exceeded',
          title: `${expense.category} budget exceeded`,
          message: `${expense.category} spend (${formatPaisa(
            spent
          )}) exceeded the monthly limit (${formatPaisa(
            budget.monthlyLimit
          )}) in ${req.household.name}.`,
          refType: 'Budget',
          refId: req.household._id,
        });
      }
    }

    emitHouseholdUpdate(req.household._id, 'expense:updated', {
      action: 'created',
      expenseId: expense._id,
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

    const filter = {
      householdId: req.household._id,
      deletedAt: req.query.includeDeleted === 'only' ? { $ne: null } : null,
    };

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

    const beforeSnapshot = {
      title: expense.title,
      amount: expense.amount,
      category: expense.category,
      splitType: expense.splitType,
      date: expense.date ? new Date(expense.date).toISOString().split('T')[0] : null,
      note: expense.note,
    };

    if (req.body.title !== undefined) expense.title = String(req.body.title).trim();
    if (req.body.category !== undefined) expense.category = req.body.category;
    if (req.body.date !== undefined) expense.date = new Date(req.body.date);
    if (req.body.note !== undefined) expense.note = String(req.body.note).trim();
    if (req.body.currency !== undefined) expense.currency = req.body.currency;
    if (req.body.originalAmount !== undefined) {
      expense.originalAmount =
        req.body.originalAmount === null ? null : Number(req.body.originalAmount);
    }
    if (req.body.exchangeRate !== undefined) {
      expense.exchangeRate = Number(req.body.exchangeRate) || 1;
    }

    expense.amount = nextAmount;
    expense.paidBy = nextPaidBy;
    expense.splitType = nextSplitType;
    expense.splits = nextSplits;

    const afterSnapshot = {
      title: expense.title,
      amount: expense.amount,
      category: expense.category,
      splitType: expense.splitType,
      date: expense.date ? new Date(expense.date).toISOString().split('T')[0] : null,
      note: expense.note,
    };
    const changes = { before: {}, after: {} };
    for (const key of Object.keys(beforeSnapshot)) {
      if (beforeSnapshot[key] !== afterSnapshot[key]) {
        changes.before[key] = beforeSnapshot[key];
        changes.after[key] = afterSnapshot[key];
      }
    }
    const hasChanges = Object.keys(changes.before).length > 0;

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
      changes: hasChanges ? changes : null,
    });

    emitHouseholdUpdate(req.household._id, 'expense:updated', {
      action: 'updated',
      expenseId: expense._id,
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
    expense.deletedAt = new Date();
    expense.deletedBy = req.user._id;
    await expense.save();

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

    emitHouseholdUpdate(req.household._id, 'expense:updated', {
      action: 'deleted',
      expenseId: expense._id,
    });

    return sendSuccess(res, 'Expense moved to trash', {
      deletedExpenseId: expense._id,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/households/:id/expenses/:expenseId/restore
 */
async function restoreExpense(req, res, next) {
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
        new AppError('You can only restore expenses that you created.', 403)
      );
    }

    expense.deletedAt = null;
    expense.deletedBy = null;
    await expense.save();

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'EXPENSE_RESTORED',
      refType: 'Expense',
      refId: expense._id,
      message: `${req.user.name} restored "${expense.title}" (${formatPaisa(
        expense.amount
      )})`,
    });

    emitHouseholdUpdate(req.household._id, 'expense:updated', {
      action: 'restored',
      expenseId: expense._id,
    });

    return sendSuccess(res, 'Expense restored successfully', { expense });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/households/:id/expenses/:expenseId/receipt
 */
async function uploadExpenseReceipt(req, res, next) {
  try {
    const { expenseId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(expenseId)) {
      return next(new AppError('Invalid expense ID format.', 400));
    }

    if (!req.file) {
      return next(new AppError('Please attach an image file (max 2 MB).', 400));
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
        new AppError('You can only attach receipts to expenses you created.', 403)
      );
    }

    if (expense.receipt?.fileId) {
      await deleteReceiptFile(expense.receipt.fileId);
    }

    const uploaded = await uploadReceiptBuffer(req.file.buffer, {
      filename: req.file.originalname || `receipt-${expense._id}.jpg`,
      contentType: req.file.mimetype,
    });

    expense.receipt = uploaded;
    await expense.save();

    return sendSuccess(res, 'Receipt uploaded successfully', {
      receipt: expense.receipt,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/households/:id/expenses/:expenseId/receipt
 */
async function getExpenseReceipt(req, res, next) {
  try {
    const { expenseId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(expenseId)) {
      return next(new AppError('Invalid expense ID format.', 400));
    }

    const expense = await Expense.findOne({
      _id: expenseId,
      householdId: req.household._id,
    }).lean();

    if (!expense || !expense.receipt?.fileId) {
      return next(new AppError('Receipt not found.', 404));
    }

    res.setHeader(
      'Content-Type',
      expense.receipt.contentType || 'application/octet-stream'
    );
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${expense.receipt.filename || 'receipt'}"`
    );

    const downloadStream = openReceiptDownloadStream(expense.receipt.fileId);
    downloadStream.on('error', () => {
      if (!res.headersSent) {
        return next(new AppError('Receipt file missing from storage.', 404));
      }
      return res.end();
    });
    return downloadStream.pipe(res);
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/households/:id/expenses/:expenseId/receipt
 */
async function deleteExpenseReceipt(req, res, next) {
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
        new AppError('You can only delete receipts on expenses you created.', 403)
      );
    }

    if (expense.receipt?.fileId) {
      await deleteReceiptFile(expense.receipt.fileId);
      expense.receipt = null;
      await expense.save();
    }

    return sendSuccess(res, 'Receipt removed successfully', {
      expenseId: expense._id,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/households/:id/expenses/:expenseId/comments
 */
async function getExpenseComments(req, res, next) {
  try {
    const { expenseId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(expenseId)) {
      return next(new AppError('Invalid expense ID format.', 400));
    }

    const comments = await ExpenseComment.find({
      householdId: req.household._id,
      expenseId,
    })
      .populate('userId', 'name email')
      .sort({ createdAt: 1 })
      .lean();

    return sendSuccess(res, 'Comments fetched', { comments });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/households/:id/expenses/:expenseId/comments
 */
async function addExpenseComment(req, res, next) {
  try {
    const { expenseId } = req.params;
    const { text } = req.body;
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

    const comment = await ExpenseComment.create({
      householdId: req.household._id,
      expenseId: expense._id,
      userId: req.user._id,
      text: String(text).trim(),
    });

    await comment.populate('userId', 'name email');

    const notifyIds = new Set(
      [String(expense.paidBy), String(expense.createdBy)].filter(
        (uid) => uid !== String(req.user._id)
      )
    );
    for (const targetId of notifyIds) {
      await createNotification({
        userId: targetId,
        householdId: req.household._id,
        type: 'expense_comment',
        title: `New comment on "${expense.title}"`,
        message: `${req.user.name}: "${comment.text.slice(0, 120)}"`,
        refType: 'Expense',
        refId: expense._id,
      });
    }

    return sendSuccess(res, 'Comment added', { comment }, 201);
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/households/:id/expenses/:expenseId/comments/:commentId
 */
async function deleteExpenseComment(req, res, next) {
  try {
    const { expenseId, commentId } = req.params;
    if (
      !mongoose.Types.ObjectId.isValid(expenseId) ||
      !mongoose.Types.ObjectId.isValid(commentId)
    ) {
      return next(new AppError('Invalid ID format.', 400));
    }

    const comment = await ExpenseComment.findOne({
      _id: commentId,
      expenseId,
      householdId: req.household._id,
    });
    if (!comment) {
      return next(new AppError('Comment not found.', 404));
    }

    if (req.memberRole !== 'admin' && !comment.userId.equals(req.user._id)) {
      return next(new AppError('You can only delete your own comments.', 403));
    }

    await ExpenseComment.deleteOne({ _id: comment._id });
    return sendSuccess(res, 'Comment deleted', { deletedCommentId: comment._id });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/households/:id/expenses/:expenseId/dispute
 */
async function disputeExpense(req, res, next) {
  try {
    const { expenseId } = req.params;
    const { reason } = req.body || {};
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

    expense.disputeStatus = 'disputed';
    expense.disputeReason = reason ? String(reason).trim() : 'Flagged for review';
    expense.disputedBy = req.user._id;
    expense.disputedAt = new Date();
    await expense.save();

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'EXPENSE_DISPUTED',
      refType: 'Expense',
      refId: expense._id,
      message: `${req.user.name} flagged "${expense.title}" for review`,
    });

    if (!expense.paidBy.equals(req.user._id)) {
      await createNotification({
        userId: expense.paidBy,
        householdId: req.household._id,
        type: 'expense_disputed',
        title: 'Expense flagged for review',
        message: `${req.user.name} disputed "${expense.title}": ${expense.disputeReason}`,
        refType: 'Expense',
        refId: expense._id,
      });
    }

    return sendSuccess(res, 'Expense flagged for review', { expense });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/households/:id/expenses/:expenseId/resolve-dispute
 */
async function resolveExpenseDispute(req, res, next) {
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

    const isPayerOrCreator =
      expense.paidBy.equals(req.user._id) || expense.createdBy.equals(req.user._id);
    if (req.memberRole !== 'admin' && !isPayerOrCreator) {
      return next(
        new AppError('Only the payer, creator, or admin can resolve a dispute.', 403)
      );
    }

    const disputedBy = expense.disputedBy;
    expense.disputeStatus = 'resolved';
    await expense.save();

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'EXPENSE_DISPUTE_RESOLVED',
      refType: 'Expense',
      refId: expense._id,
      message: `${req.user.name} resolved dispute on "${expense.title}"`,
    });

    if (disputedBy && !disputedBy.equals(req.user._id)) {
      await createNotification({
        userId: disputedBy,
        householdId: req.household._id,
        type: 'expense_dispute_resolved',
        title: 'Expense dispute resolved',
        message: `${req.user.name} resolved the dispute on "${expense.title}".`,
        refType: 'Expense',
        refId: expense._id,
      });
    }

    return sendSuccess(res, 'Expense dispute resolved', { expense });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createExpense,
  getExpenses,
  updateExpense,
  deleteExpense,
  restoreExpense,
  uploadExpenseReceipt,
  getExpenseReceipt,
  deleteExpenseReceipt,
  getExpenseComments,
  addExpenseComment,
  deleteExpenseComment,
  disputeExpense,
  resolveExpenseDispute,
};
