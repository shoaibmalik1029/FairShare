const express = require('express');
const { body } = require('express-validator');
const {
  createExpense,
  getExpenses,
  updateExpense,
  deleteExpense,
} = require('../controllers/expenseController');
const { protect } = require('../middleware/auth');
const { requireMember } = require('../middleware/householdAuth');
const { handleValidation } = require('../middleware/validate');
const { EXPENSE_CATEGORIES, SPLIT_TYPES } = require('../utils/constants');

const router = express.Router({ mergeParams: true });

router.use(protect, requireMember);

router.post(
  '/',
  [
    body('title')
      .trim()
      .isLength({ min: 1, max: 150 })
      .withMessage('Title is required (max 150 chars)'),
    body('amount')
      .isInt({ gt: 0 })
      .withMessage('Amount must be a positive integer in paisa'),
    body('category')
      .isIn(EXPENSE_CATEGORIES)
      .withMessage('Invalid expense category'),
    body('paidBy').isMongoId().withMessage('Valid paidBy userId is required'),
    body('splitType')
      .isIn(SPLIT_TYPES)
      .withMessage('splitType must be equal, custom, or percentage'),
    body('splits')
      .optional()
      .isArray()
      .withMessage('splits must be an array'),
    body('date').optional().isISO8601().withMessage('Invalid date format'),
    body('note')
      .optional()
      .isString()
      .isLength({ max: 500 })
      .withMessage('Note cannot exceed 500 characters'),
    handleValidation,
  ],
  createExpense
);

router.get('/', getExpenses);

router.put(
  '/:expenseId',
  [
    body('title')
      .optional()
      .trim()
      .isLength({ min: 1, max: 150 })
      .withMessage('Title cannot be empty or exceed 150 chars'),
    body('amount')
      .optional()
      .isInt({ gt: 0 })
      .withMessage('Amount must be a positive integer in paisa'),
    body('category')
      .optional()
      .isIn(EXPENSE_CATEGORIES)
      .withMessage('Invalid expense category'),
    body('paidBy')
      .optional()
      .isMongoId()
      .withMessage('Valid paidBy userId is required'),
    body('splitType')
      .optional()
      .isIn(SPLIT_TYPES)
      .withMessage('splitType must be equal, custom, or percentage'),
    body('splits').optional().isArray().withMessage('splits must be an array'),
    body('date').optional().isISO8601().withMessage('Invalid date format'),
    handleValidation,
  ],
  updateExpense
);

router.delete('/:expenseId', deleteExpense);

module.exports = router;
