const express = require('express');
const multer = require('multer');
const { body } = require('express-validator');
const {
  createExpense,
  getExpenses,
  updateExpense,
  deleteExpense,
  restoreExpense,
  uploadExpenseReceipt,
  getExpenseReceipt,
  deleteExpenseReceipt,
  getExpenseComments,
  addExpenseComment,
  deleteExpenseComment,
  disputeExpense,
  resolveExpenseDispute,
} = require('../controllers/expenseController');
const { protect } = require('../middleware/auth');
const { requireMember } = require('../middleware/householdAuth');
const { handleValidation } = require('../middleware/validate');
const AppError = require('../utils/appError');
const { SPLIT_TYPES } = require('../utils/constants');

const ALLOWED_RECEIPT_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_RECEIPT_MIME.has(file.mimetype)) {
      return cb(
        new AppError('Only JPEG, PNG, WEBP, or GIF images are allowed.', 400)
      );
    }
    return cb(null, true);
  },
});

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
      .trim()
      .isLength({ min: 1, max: 50 })
      .withMessage('Category is required (max 50 chars)'),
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
    body('splits').optional().isArray().withMessage('splits must be an array'),
    body('date').optional().isISO8601().withMessage('Invalid date format'),
    handleValidation,
  ],
  updateExpense
);

router.delete('/:expenseId', deleteExpense);
router.patch('/:expenseId/restore', restoreExpense);

router.post('/:expenseId/receipt', upload.single('receipt'), uploadExpenseReceipt);
router.get('/:expenseId/receipt', getExpenseReceipt);
router.delete('/:expenseId/receipt', deleteExpenseReceipt);

router.get('/:expenseId/comments', getExpenseComments);
router.post(
  '/:expenseId/comments',
  [
    body('text')
      .trim()
      .isLength({ min: 1, max: 500 })
      .withMessage('Comment text is required (max 500 chars)'),
    handleValidation,
  ],
  addExpenseComment
);
router.delete('/:expenseId/comments/:commentId', deleteExpenseComment);

router.patch(
  '/:expenseId/dispute',
  [
    body('reason')
      .optional()
      .isString()
      .isLength({ max: 300 })
      .withMessage('Reason cannot exceed 300 characters'),
    handleValidation,
  ],
  disputeExpense
);
router.patch('/:expenseId/resolve-dispute', resolveExpenseDispute);

module.exports = router;
