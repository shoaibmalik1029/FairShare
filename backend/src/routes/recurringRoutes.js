const express = require('express');
const { body } = require('express-validator');
const {
  getRecurringExpenses,
  createRecurringExpense,
  updateRecurringExpense,
  toggleRecurringExpense,
  deleteRecurringExpense,
  runDueRecurringNow,
} = require('../controllers/recurringController');
const { protect } = require('../middleware/auth');
const { requireMember } = require('../middleware/householdAuth');
const { handleValidation } = require('../middleware/validate');
const {
  SPLIT_TYPES,
  RECURRING_FREQUENCIES,
} = require('../utils/constants');

const router = express.Router({ mergeParams: true });

router.use(protect, requireMember);

router.get('/', getRecurringExpenses);

router.post('/run-due', runDueRecurringNow);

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
      .trim()
      .isLength({ min: 1, max: 50 })
      .withMessage('Category is required (max 50 chars)'),
    body('paidBy').isMongoId().withMessage('Valid paidBy userId is required'),
    body('splitType')
      .isIn(SPLIT_TYPES)
      .withMessage('splitType must be equal, custom, or percentage'),
    body('splits').optional().isArray().withMessage('splits must be an array'),
    body('frequency')
      .optional()
      .isIn(RECURRING_FREQUENCIES)
      .withMessage('frequency must be daily, weekly, or monthly'),
    body('dayOfMonth')
      .optional()
      .isInt({ min: 1, max: 28 })
      .withMessage('dayOfMonth must be between 1 and 28'),
    body('nextRunAt').optional().isISO8601().withMessage('Invalid nextRunAt date'),
    body('note')
      .optional()
      .isString()
      .isLength({ max: 500 })
      .withMessage('Note cannot exceed 500 characters'),
    handleValidation,
  ],
  createRecurringExpense
);

router.put(
  '/:recurringId',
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
      .trim()
      .isLength({ min: 1, max: 50 })
      .withMessage('Category cannot be empty or exceed 50 chars'),
    body('paidBy')
      .optional()
      .isMongoId()
      .withMessage('Valid paidBy userId is required'),
    body('splitType')
      .optional()
      .isIn(SPLIT_TYPES)
      .withMessage('splitType must be equal, custom, or percentage'),
    body('frequency')
      .optional()
      .isIn(RECURRING_FREQUENCIES)
      .withMessage('frequency must be daily, weekly, or monthly'),
    body('dayOfMonth')
      .optional()
      .isInt({ min: 1, max: 28 })
      .withMessage('dayOfMonth must be between 1 and 28'),
    handleValidation,
  ],
  updateRecurringExpense
);

router.patch('/:recurringId/toggle', toggleRecurringExpense);
router.delete('/:recurringId', deleteRecurringExpense);

module.exports = router;
