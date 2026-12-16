/**
 * Shared constants used across Mongoose models, validation, and services.
 * Keeping these in one place prevents typos and keeps enums consistent.
 */

const EXPENSE_CATEGORIES = [
  'Rent',
  'Groceries',
  'Utilities',
  'Internet',
  'Food',
  'Transport',
  'Entertainment',
  'Other',
];

const SPLIT_TYPES = ['equal', 'custom', 'percentage'];

const MEMBER_ROLES = ['admin', 'member'];

const JOIN_REQUEST_STATUSES = ['pending', 'approved', 'rejected'];

const ACTIVITY_REF_TYPES = [
  'Household',
  'Expense',
  'Settlement',
  'Budget',
  'Member',
  'JoinRequest',
];

module.exports = {
  EXPENSE_CATEGORIES,
  SPLIT_TYPES,
  MEMBER_ROLES,
  JOIN_REQUEST_STATUSES,
  ACTIVITY_REF_TYPES,
};
