const { getHouseholdBalances } = require('../services/balanceService');
const { sendSuccess } = require('../utils/response');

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

module.exports = { getBalances };
