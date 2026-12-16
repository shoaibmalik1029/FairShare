const { Expense, ActivityLog } = require('../models');
const { getHouseholdBalances } = require('../services/balanceService');
const { sendSuccess } = require('../utils/response');
const { EXPENSE_CATEGORIES } = require('../utils/constants');
const { logActivity } = require('../utils/activityLogger');
const AppError = require('../utils/appError');

/**
 * Escapes a single CSV field per RFC 4180.
 */
function csvEscape(value) {
  const str = String(value === undefined || value === null ? '' : value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * GET /api/households/:id/dashboard
 * Returns aggregated dashboard metrics, monthly trend (last 6 months),
 * category spend, budget status, recent activity, and current user's net balance.
 */
async function getDashboard(req, res, next) {
  try {
    const householdId = req.household._id;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [balanceData, monthCategoryAgg, trendAgg, recentActivity] =
      await Promise.all([
        getHouseholdBalances(householdId),
        // Total spend & spend by category for the current calendar month
        Expense.aggregate([
          {
            $match: {
              householdId,
              date: { $gte: startOfMonth, $lt: startOfNextMonth },
            },
          },
          {
            $group: {
              _id: '$category',
              total: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
          { $sort: { total: -1 } },
        ]),
        // Monthly spend trend for the last 6 months
        Expense.aggregate([
          {
            $match: {
              householdId,
              date: { $gte: sixMonthsAgo, $lt: startOfNextMonth },
            },
          },
          {
            $group: {
              _id: {
                year: { $year: '$date' },
                month: { $month: '$date' },
              },
              total: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
          { $sort: { '_id.year': 1, '_id.month': 1 } },
        ]),
        ActivityLog.find({ householdId })
          .populate('userId', 'name email')
          .sort({ createdAt: -1 })
          .limit(10)
          .lean(),
      ]);

    const myEntry = balanceData.balances.find(
      (b) => String(b.userId) === String(req.user._id)
    );
    const myNet = myEntry ? myEntry.net : 0;

    const spendByCategory = monthCategoryAgg.map((row) => ({
      category: row._id,
      total: row.total,
      count: row.count,
    }));

    const totalSpendThisMonth = spendByCategory.reduce(
      (sum, item) => sum + item.total,
      0
    );

    // Fill all 6 months (including 0-spend months) so charts render cleanly
    const trendMap = new Map(
      trendAgg.map((t) => [
        `${t._id.year}-${String(t._id.month).padStart(2, '0')}`,
        t.total,
      ])
    );
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
        2,
        '0'
      )}`;
      const label = d.toLocaleString('en-US', {
        month: 'short',
        year: 'numeric',
      });
      monthlyTrend.push({
        month: key,
        label,
        total: trendMap.get(key) || 0,
      });
    }

    // Compare this month's category spend against configured household budgets
    const spentMap = new Map(
      spendByCategory.map((s) => [s.category, s.total])
    );
    const budgetStatus = (req.household.budgets || []).map((b) => {
      const spent = spentMap.get(b.category) || 0;
      return {
        category: b.category,
        limit: b.monthlyLimit,
        spent,
        exceeded: b.monthlyLimit > 0 && spent > b.monthlyLimit,
      };
    });

    return sendSuccess(res, 'Dashboard data fetched', {
      myNet,
      totalSpendThisMonth,
      spendByCategory,
      monthlyTrend,
      recentActivity,
      budgetStatus,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/households/:id/budgets (admin only)
 * Body: { budgets: [{ category, monthlyLimit }] }
 */
async function updateBudgets(req, res, next) {
  try {
    const { budgets } = req.body;
    const seenCategories = new Set();

    const cleanBudgets = budgets.map((item) => {
      if (!EXPENSE_CATEGORIES.includes(item.category)) {
        throw new AppError(`Invalid budget category: ${item.category}`, 400);
      }
      if (seenCategories.has(item.category)) {
        throw new AppError(
          `Duplicate budget category: ${item.category}`,
          400
        );
      }
      seenCategories.add(item.category);

      const limit = Number(item.monthlyLimit);
      if (!Number.isInteger(limit) || limit < 0) {
        throw new AppError(
          `monthlyLimit for ${item.category} must be a non-negative integer in paisa`,
          400
        );
      }

      return { category: item.category, monthlyLimit: limit };
    });

    req.household.budgets = cleanBudgets;
    await req.household.save();

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'BUDGETS_UPDATED',
      refType: 'Budget',
      refId: req.household._id,
      message: `${req.user.name} updated monthly category budgets`,
    });

    return sendSuccess(res, 'Budgets updated successfully', {
      budgets: req.household.budgets,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/households/:id/export/csv
 * Downloads all household expenses as a CSV file.
 */
async function exportExpensesCsv(req, res, next) {
  try {
    const expenses = await Expense.find({ householdId: req.household._id })
      .populate('paidBy', 'name email')
      .populate('createdBy', 'name email')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    const headers = [
      'Date',
      'Title',
      'Category',
      'Amount (Rs.)',
      'Amount (Paisa)',
      'Paid By',
      'Split Type',
      'Created By',
      'Note',
    ];

    const rows = expenses.map((e) => [
      new Date(e.date).toISOString().split('T')[0],
      e.title,
      e.category,
      (e.amount / 100).toFixed(2),
      e.amount,
      e.paidBy?.name || 'Unknown',
      e.splitType,
      e.createdBy?.name || 'Unknown',
      e.note || '',
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map(csvEscape).join(','))
      .join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="household-${req.household.inviteCode}-expenses.csv"`
    );
    return res.status(200).send(csvContent);
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/households/:id/activity
 * Paginated activity log for the household.
 */
async function getActivityLog(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { householdId: req.household._id };

    const [logs, total] = await Promise.all([
      ActivityLog.find(filter)
        .populate('userId', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ActivityLog.countDocuments(filter),
    ]);

    return sendSuccess(res, 'Activity log fetched', {
      logs,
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

module.exports = {
  getDashboard,
  updateBudgets,
  exportExpensesCsv,
  getActivityLog,
};
