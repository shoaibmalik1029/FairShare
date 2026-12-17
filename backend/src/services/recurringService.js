const { RecurringExpense, Household, Expense } = require('../models');
const { calculateSplits, formatPaisa } = require('../utils/money');
const { logActivity } = require('../utils/activityLogger');
const { notifyHouseholdMembers } = require('../utils/notificationHelper');

/**
 * Computes the next run date from `fromDate` given frequency and dayOfMonth (1-28).
 */
function computeNextRunDate(fromDate, frequency, dayOfMonth = 1) {
  const base = new Date(fromDate);
  const next = new Date(base.getTime());

  if (frequency === 'daily') {
    next.setDate(next.getDate() + 1);
    return next;
  }

  if (frequency === 'weekly') {
    next.setDate(next.getDate() + 7);
    return next;
  }

  // Default: monthly, clamped to 1..28 to avoid month-length edge cases
  const clampedDay = Math.min(28, Math.max(1, Number(dayOfMonth) || 1));
  next.setMonth(next.getMonth() + 1);
  next.setDate(clampedDay);
  return next;
}

/**
 * Processes all active recurring expenses whose `nextRunAt <= now`.
 * Can be scoped to a specific `householdId` or all households a `userId` belongs to.
 */
async function processDueRecurringExpenses({ householdId = null, userId = null } = {}) {
  const now = new Date();
  const query = {
    active: true,
    nextRunAt: { $lte: now },
  };

  if (householdId) {
    query.householdId = householdId;
  } else if (userId) {
    const households = await Household.find({ 'members.userId': userId })
      .select('_id')
      .lean();
    const ids = households.map((h) => h._id);
    if (ids.length === 0) return { processedCount: 0 };
    query.householdId = { $in: ids };
  }

  const dueRules = await RecurringExpense.find(query);
  if (dueRules.length === 0) return { processedCount: 0 };

  let processedCount = 0;

  for (const rule of dueRules) {
    const household = await Household.findById(rule.householdId);
    if (!household) continue;

    const memberIds = household.members.map((m) => String(m.userId));
    if (!memberIds.includes(String(rule.paidBy))) {
      // Payer left the household; pause rule safely
      rule.active = false;
      await rule.save();
      continue;
    }

    // Catch up up to 12 missed occurrences per invocation
    let iterations = 0;
    while (rule.active && rule.nextRunAt <= now && iterations < 12) {
      iterations += 1;

      const splitsInput = (rule.splits || []).map((s) => ({
        userId: String(s.userId),
        share: s.share,
        percentage: s.percentage,
      }));

      let computedSplits;
      try {
        computedSplits = calculateSplits(
          rule.amount,
          rule.splitType,
          splitsInput,
          memberIds
        );
      } catch (err) {
        // Fallback to equal split across current members if saved split participants changed
        computedSplits = calculateSplits(rule.amount, 'equal', [], memberIds);
      }

      const expense = await Expense.create({
        householdId: household._id,
        title: rule.title,
        amount: rule.amount,
        category: rule.category,
        paidBy: rule.paidBy,
        splitType: rule.splitType,
        splits: computedSplits,
        date: new Date(rule.nextRunAt),
        createdBy: rule.createdBy,
        note: rule.note
          ? `${rule.note} (Recurring)`
          : 'Auto-generated recurring expense',
      });

      await logActivity({
        householdId: household._id,
        userId: rule.createdBy,
        action: 'RECURRING_EXPENSE_GENERATED',
        refType: 'Expense',
        refId: expense._id,
        message: `Recurring expense "${expense.title}" (${formatPaisa(
          expense.amount
        )}) was added automatically`,
      });

      await notifyHouseholdMembers({
        household,
        type: 'recurring_created',
        title: 'Recurring expense added',
        message: `"${expense.title}" (${formatPaisa(
          expense.amount
        )}) was automatically logged in ${household.name}.`,
        refType: 'Expense',
        refId: expense._id,
      });

      rule.lastRunAt = new Date(rule.nextRunAt);
      rule.nextRunAt = computeNextRunDate(
        rule.nextRunAt,
        rule.frequency,
        rule.dayOfMonth
      );
      processedCount += 1;
    }

    await rule.save();
  }

  return { processedCount };
}

module.exports = {
  computeNextRunDate,
  processDueRecurringExpenses,
};
