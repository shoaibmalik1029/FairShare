const express = require('express');
const { body } = require('express-validator');
const { getBalances, nudgeMember } = require('../controllers/balanceController');
const { protect } = require('../middleware/auth');
const { requireMember } = require('../middleware/householdAuth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router({ mergeParams: true });

router.use(protect, requireMember);
router.get('/', getBalances);
router.post(
  '/nudge',
  [
    body('toUserId').isMongoId().withMessage('Valid toUserId is required'),
    body('amount')
      .isInt({ gt: 0 })
      .withMessage('Amount must be a positive integer in paisa'),
    handleValidation,
  ],
  nudgeMember
);

module.exports = router;
