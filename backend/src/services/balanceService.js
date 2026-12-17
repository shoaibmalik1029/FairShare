const { Household, Expense, Settlement } = require('../models');
const AppError = require('../utils/appError');

/**
 * Greedy debt simplification algorithm.
 * Repeatedly matches the largest debtor (most negative net) with the largest
 * creditor (most positive net) to minimize the number of settlement transfers.
 *
 * @param {Array<{ userId: string, name: string, net: number }>} balances
 * @returns {Array<{ from: { userId: string, name: string }, to: { userId: string, name: string }, amount: number }>}
 */
function simplifyDebts(balances) {
  // Clone into debtors (owe money: net < 0) and creditors (owed money: net > 0)
  const debtors = balances
    .filter((b) => b.net < 0)
    .map((b) => ({ userId: String(b.userId), name: b.name, amount: -b.net }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.net > 0)
    .map((b) => ({ userId: String(b.userId), name: b.name, amount: b.net }))
    .sort((a, b) => b.amount - a.amount);

  const transfers = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.amount, creditor.amount);

    if (transferAmount > 0) {
      transfers.push({
        from: { userId: debtor.userId, name: debtor.name },
        to: { userId: creditor.userId, name: creditor.name },
        amount: transferAmount,
      });
    }

    debtor.amount -= transferAmount;
    creditor.amount -= transferAmount;

    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return transfers;
}

/**
 * Pure balance calculation from members, expenses, and settlements.
 * Never persisted — always computed on the fly in integer paisa.
 *
 * Convention:
 *   net = (total paid for expenses) - (total owed from splits)
 *         + (settlements paid by user) - (settlements received by user)
 *   Positive net => user is owed money (creditor).
 *   Negative net => user owes money (debtor).
 *   Sum of all member nets is always 0.
 *
 * @param {Array<{ userId: string|object, name?: string }>} members
 * @param {Array} expenses
 * @param {Array} settlements
 * @returns {{ balances: Array<{ userId: string, name: string, net: number }>, simplifiedDebts: Array }}
 */
function computeBalances(members, expenses, settlements) {
  const balanceMap = new Map();

  for (const member of members) {
    // Support both populated { userId: { _id, name } } and plain { userId, name }
    const rawUser = member.userId && member.userId._id ? member.userId : member;
    const uid = String(rawUser._id || member.userId);
    const name = rawUser.name || member.name || 'Unknown';

    balanceMap.set(uid, {
      userId: uid,
      name,
      net: 0,
    });
  }

  // 1. Apply expenses: payer gets +amount, each split participant gets -share
  for (const expense of expenses) {
    const payerId = String(
      expense.paidBy && expense.paidBy._id ? expense.paidBy._id : expense.paidBy
    );
    if (balanceMap.has(payerId)) {
      balanceMap.get(payerId).net += expense.amount;
    }

    for (const split of expense.splits || []) {
      const splitUserId = String(
        split.userId && split.userId._id ? split.userId._id : split.userId
      );
      if (balanceMap.has(splitUserId)) {
        balanceMap.get(splitUserId).net -= split.share;
      }
    }
  }

  // 2. Apply confirmed settlements: fromUser paid off debt (+amount), toUser received (+reduced credit -> -amount)
  for (const settlement of settlements) {
    if (settlement.status && settlement.status !== 'confirmed') {
      continue;
    }

    const fromId = String(
      settlement.fromUser && settlement.fromUser._id
        ? settlement.fromUser._id
        : settlement.fromUser
    );
    const toId = String(
      settlement.toUser && settlement.toUser._id
        ? settlement.toUser._id
        : settlement.toUser
    );

    if (balanceMap.has(fromId)) {
      balanceMap.get(fromId).net += settlement.amount;
    }
    if (balanceMap.has(toId)) {
      balanceMap.get(toId).net -= settlement.amount;
    }
  }

  const balances = Array.from(balanceMap.values());
  const simplifiedDebts = simplifyDebts(balances);

  return { balances, simplifiedDebts };
}

/**
 * Loads fresh household members, expenses, and settlements from MongoDB
 * and computes live balances and simplified debts.
 *
 * @param {string} householdId
 */
async function getHouseholdBalances(householdId) {
  const household = await Household.findById(householdId)
    .populate('members.userId', 'name email')
    .lean();

  if (!household) {
    throw new AppError('Household not found.', 404);
  }

  const [expenses, settlements] = await Promise.all([
    Expense.find({ householdId, deletedAt: null }).select('amount paidBy splits').lean(),
    Settlement.find({ householdId }).select('fromUser toUser amount status').lean(),
  ]);

  return computeBalances(household.members, expenses, settlements);
}

module.exports = {
  simplifyDebts,
  computeBalances,
  getHouseholdBalances,
};
