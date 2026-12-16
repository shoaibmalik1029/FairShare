const mongoose = require('mongoose');
const { Household } = require('../models');
const AppError = require('../utils/appError');

/**
 * Ensures the logged-in user is a member of the household identified by `:id`.
 * Sets `req.household` and `req.memberRole` ('admin' | 'member').
 */
async function requireMember(req, res, next) {
  try {
    const householdId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(householdId)) {
      return next(new AppError('Invalid household ID format.', 400));
    }

    const household = await Household.findById(householdId);
    if (!household) {
      return next(new AppError('Household not found.', 404));
    }

    const member = household.members.find((m) =>
      m.userId.equals(req.user._id)
    );
    if (!member) {
      return next(
        new AppError('Access denied. You are not a member of this household.', 403)
      );
    }

    req.household = household;
    req.memberRole = member.role;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Ensures the logged-in household member has the 'admin' role.
 * Must be used after `requireMember`.
 */
function requireAdmin(req, res, next) {
  if (req.memberRole !== 'admin') {
    return next(
      new AppError('Access denied. Household admin privileges required.', 403)
    );
  }
  return next();
}

module.exports = { requireMember, requireAdmin };
