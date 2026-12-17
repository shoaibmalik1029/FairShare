const express = require('express');
const { body } = require('express-validator');
const {
  createSettlement,
  getSettlements,
  confirmSettlement,
  rejectSettlement,
} = require('../controllers/settlementController');
const { protect } = require('../middleware/auth');
const { requireMember } = require('../middleware/householdAuth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router({ mergeParams: true });

router.use(protect, requireMember);

router.post(
  '/',
  [
    body('fromUser').isMongoId().withMessage('Valid fromUser ID is required'),
    body('toUser').isMongoId().withMessage('Valid toUser ID is required'),
    body('amount')
      .isInt({ gt: 0 })
      .withMessage('Settlement amount must be a positive integer in paisa'),
    body('date').optional().isISO8601().withMessage('Invalid date format'),
    body('note')
      .optional()
      .isString()
      .isLength({ max: 500 })
      .withMessage('Note cannot exceed 500 characters'),
    handleValidation,
  ],
  createSettlement
);

router.get('/', getSettlements);

router.patch('/:settlementId/confirm', confirmSettlement);

router.patch(
  '/:settlementId/reject',
  [
    body('reason')
      .optional()
      .isString()
      .isLength({ max: 300 })
      .withMessage('Reason cannot exceed 300 characters'),
    handleValidation,
  ],
  rejectSettlement
);

module.exports = router;
