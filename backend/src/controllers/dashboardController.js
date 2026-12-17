const PDFDocument = require('pdfkit');
const {
  Expense,
  Settlement,
  ActivityLog,
  RecurringExpense,
  Chore,
  ShoppingItem,
} = require('../models');
const { getHouseholdBalances } = require('../services/balanceService');
const { processDueRecurringExpenses } = require('../services/recurringService');
const { sendSuccess } = require('../utils/response');
const { EXPENSE_CATEGORIES } = require('../utils/constants');
const { formatPaisa } = require('../utils/money');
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
    await processDueRecurringExpenses({ householdId }).catch((err) => {
      console.error('[Recurring] Dashboard catch-up failed:', err.message);
    });
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      balanceData,
      monthCategoryAgg,
      lastMonthAgg,
      topSpenderAgg,
      trendAgg,
      recentActivity,
    ] = await Promise.all([
        getHouseholdBalances(householdId),
        // Total spend & spend by category for the current calendar month
        Expense.aggregate([
          {
            $match: {
              householdId,
              deletedAt: null,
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
        // Last month total for MoM comparison
        Expense.aggregate([
          {
            $match: {
              householdId,
              deletedAt: null,
              date: { $gte: startOfLastMonth, $lt: startOfMonth },
            },
          },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
        // Top spender this month
        Expense.aggregate([
          {
            $match: {
              householdId,
              deletedAt: null,
              date: { $gte: startOfMonth, $lt: startOfNextMonth },
            },
          },
          { $group: { _id: '$paidBy', total: { $sum: '$amount' } } },
          { $sort: { total: -1 } },
          { $limit: 1 },
        ]),
        // Monthly spend trend for the last 6 months
        Expense.aggregate([
          {
            $match: {
              householdId,
              deletedAt: null,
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

    const lastMonthTotal = lastMonthAgg[0]?.total || 0;
    const momChangePercent =
      lastMonthTotal > 0
        ? Math.round(((totalSpendThisMonth - lastMonthTotal) / lastMonthTotal) * 100)
        : null;
    const dayOfMonth = Math.max(1, now.getDate());
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const dailyAverage = Math.round(totalSpendThisMonth / dayOfMonth);
    const projectedMonthEnd = Math.round(dailyAverage * daysInMonth);

    let topSpender = null;
    if (topSpenderAgg[0]) {
      const topId = String(topSpenderAgg[0]._id);
      const matched = balanceData.balances.find((b) => String(b.userId) === topId);
      topSpender = {
        userId: topId,
        name: matched?.name || 'Member',
        total: topSpenderAgg[0].total,
      };
    }

    return sendSuccess(res, 'Dashboard data fetched', {
      myNet,
      totalSpendThisMonth,
      spendByCategory,
      monthlyTrend,
      recentActivity,
      budgetStatus,
      insights: {
        lastMonthTotal,
        momChangePercent,
        topSpender,
        dailyAverage,
        projectedMonthEnd,
      },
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
    const allowedCategories = new Set([
      ...EXPENSE_CATEGORIES,
      ...(req.household.customCategories || []).map((c) => c.name),
    ]);

    const cleanBudgets = budgets.map((item) => {
      if (!allowedCategories.has(item.category)) {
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
    const expenses = await Expense.find({
      householdId: req.household._id,
      deletedAt: null,
    })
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

/**
 * GET /api/households/:id/export/pdf?month=YYYY-MM
 * Streams a formatted monthly statement PDF containing summary, balances,
 * simplified debts, expenses, and settlements for the requested month.
 */
async function exportMonthlyPdf(req, res, next) {
  try {
    const now = new Date();
    let year = now.getFullYear();
    let monthIndex = now.getMonth();

    if (req.query.month && /^\d{4}-\d{2}$/.test(String(req.query.month))) {
      const [yStr, mStr] = String(req.query.month).split('-');
      const parsedY = parseInt(yStr, 10);
      const parsedM = parseInt(mStr, 10) - 1;
      if (parsedM >= 0 && parsedM <= 11) {
        year = parsedY;
        monthIndex = parsedM;
      }
    }

    const startOfMonth = new Date(year, monthIndex, 1);
    const startOfNextMonth = new Date(year, monthIndex + 1, 1);
    const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const monthLabel = startOfMonth.toLocaleString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    const [expenses, settlements, balanceData] = await Promise.all([
      Expense.find({
        householdId: req.household._id,
        deletedAt: null,
        date: { $gte: startOfMonth, $lt: startOfNextMonth },
      })
        .populate('paidBy', 'name email')
        .sort({ date: 1, createdAt: 1 })
        .lean(),
      Settlement.find({
        householdId: req.household._id,
        date: { $gte: startOfMonth, $lt: startOfNextMonth },
      })
        .populate('fromUser', 'name email')
        .populate('toUser', 'name email')
        .sort({ date: 1, createdAt: 1 })
        .lean(),
      getHouseholdBalances(req.household._id),
    ]);

    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const confirmedSettlements = settlements.filter(
      (s) => !s.status || s.status === 'confirmed'
    );
    const totalSettled = confirmedSettlements.reduce(
      (sum, s) => sum + s.amount,
      0
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="fairshare-${req.household.inviteCode}-${monthKey}.pdf"`
    );

    const doc = new PDFDocument({ margin: 45, size: 'A4' });
    doc.pipe(res);

    // Header
    doc
      .fontSize(20)
      .fillColor('#087F75')
      .text('Fairshare — Monthly Statement', { align: 'left' });
    doc
      .fontSize(11)
      .fillColor('#526783')
      .text(
        `Household: ${req.household.name} (${req.household.inviteCode})   |   Period: ${monthLabel}`
      );
    doc
      .fontSize(9)
      .fillColor('#64748B')
      .text(`Generated on ${new Date().toLocaleString()}`);
    doc.moveDown(1);

    // Summary Box
    doc
      .fontSize(13)
      .fillColor('#172B4D')
      .text('Monthly Summary', { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#172B4D');
    doc.text(`Total Monthly Spend: ${formatPaisa(totalExpenses)} (${expenses.length} expenses)`);
    doc.text(
      `Confirmed Settlements: ${formatPaisa(totalSettled)} (${confirmedSettlements.length} payments)`
    );
    doc.moveDown(1);

    // Current Live Balances
    doc
      .fontSize(13)
      .fillColor('#172B4D')
      .text('Current Member Balances', { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(10);
    for (const b of balanceData.balances) {
      const label =
        b.net > 0
          ? `Owed ${formatPaisa(b.net)}`
          : b.net < 0
          ? `Owes ${formatPaisa(Math.abs(b.net))}`
          : 'Settled (Rs. 0.00)';
      doc.fillColor('#172B4D').text(`• ${b.name}: ${label}`);
    }

    if (balanceData.simplifiedDebts.length > 0) {
      doc.moveDown(0.5);
      doc.fontSize(11).fillColor('#087F75').text('Suggested Transfers:');
      doc.fontSize(10).fillColor('#172B4D');
      for (const t of balanceData.simplifiedDebts) {
        doc.text(`  → ${t.from.name} pays ${t.to.name} ${formatPaisa(t.amount)}`);
      }
    }
    doc.moveDown(1);

    // Expenses List
    doc
      .fontSize(13)
      .fillColor('#172B4D')
      .text(`Expenses (${expenses.length})`, { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(9.5).fillColor('#172B4D');
    if (expenses.length === 0) {
      doc.fillColor('#64748B').text('No expenses recorded for this month.');
    } else {
      for (const e of expenses) {
        const dateStr = new Date(e.date).toISOString().split('T')[0];
        const payer = e.paidBy?.name || 'Unknown';
        doc.text(
          `${dateStr}  |  ${e.title} [${e.category}]  |  Paid by ${payer}  |  ${formatPaisa(
            e.amount
          )} (${e.splitType})`
        );
      }
    }
    doc.moveDown(1);

    // Settlements List
    doc
      .fontSize(13)
      .fillColor('#172B4D')
      .text(`Settlements (${settlements.length})`, { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(9.5).fillColor('#172B4D');
    if (settlements.length === 0) {
      doc.fillColor('#64748B').text('No settlements recorded for this month.');
    } else {
      for (const s of settlements) {
        const dateStr = new Date(s.date).toISOString().split('T')[0];
        const status = s.status || 'confirmed';
        doc.text(
          `${dateStr}  |  ${s.fromUser?.name || 'Member'} → ${
            s.toUser?.name || 'Member'
          }  |  ${formatPaisa(s.amount)}  [${status.toUpperCase()}]`
        );
      }
    }

    doc.end();
    return undefined;
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/households/:id/export/json
 * Downloads all household data as a structured JSON backup.
 */
async function exportHouseholdJson(req, res, next) {
  try {
    const householdId = req.household._id;
    const [expenses, settlements, recurringExpenses, chores, shoppingItems, activityLogs] =
      await Promise.all([
        Expense.find({ householdId, deletedAt: null })
          .populate('paidBy', 'name email')
          .sort({ date: -1 })
          .lean(),
        Settlement.find({ householdId })
          .populate('fromUser', 'name email')
          .populate('toUser', 'name email')
          .sort({ date: -1 })
          .lean(),
        RecurringExpense.find({ householdId }).lean(),
        Chore.find({ householdId }).lean(),
        ShoppingItem.find({ householdId }).lean(),
        ActivityLog.find({ householdId }).sort({ createdAt: -1 }).lean(),
      ]);

    const bundle = {
      exportedAt: new Date().toISOString(),
      household: {
        _id: req.household._id,
        name: req.household.name,
        inviteCode: req.household.inviteCode,
        budgets: req.household.budgets,
        customCategories: req.household.customCategories,
      },
      expenses,
      settlements,
      recurringExpenses,
      chores,
      shoppingItems,
      activityLogs,
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="fairshare-${req.household.inviteCode}-backup.json"`
    );
    return res.status(200).send(JSON.stringify(bundle, null, 2));
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getDashboard,
  updateBudgets,
  exportExpensesCsv,
  exportMonthlyPdf,
  exportHouseholdJson,
  getActivityLog,
};
