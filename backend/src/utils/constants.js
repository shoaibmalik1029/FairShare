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
  'RecurringExpense',
  'Chore',
  'ShoppingItem',
  'Comment',
];

const SETTLEMENT_STATUSES = ['pending', 'confirmed', 'rejected'];

const DISPUTE_STATUSES = ['none', 'disputed', 'resolved'];

const SUPPORTED_CURRENCIES = ['PKR', 'USD', 'SAR', 'EUR', 'GBP', 'AED'];

const RECURRING_FREQUENCIES = ['daily', 'weekly', 'monthly'];

const NOTIFICATION_TYPES = [
  'expense_added',
  'budget_exceeded',
  'settlement_pending',
  'settlement_confirmed',
  'settlement_rejected',
  'join_request',
  'join_approved',
  'join_rejected',
  'recurring_created',
  'payment_reminder',
  'expense_disputed',
  'expense_dispute_resolved',
  'expense_comment',
  'chore_assigned',
];

module.exports = {
  EXPENSE_CATEGORIES,
  SPLIT_TYPES,
  MEMBER_ROLES,
  JOIN_REQUEST_STATUSES,
  ACTIVITY_REF_TYPES,
  SETTLEMENT_STATUSES,
  DISPUTE_STATUSES,
  SUPPORTED_CURRENCIES,
  RECURRING_FREQUENCIES,
  NOTIFICATION_TYPES,
};
