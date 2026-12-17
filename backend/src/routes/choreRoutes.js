const express = require('express');
const { body } = require('express-validator');
const {
  getChores,
  createChore,
  completeChore,
  deleteChore,
} = require('../controllers/choreController');
const { protect } = require('../middleware/auth');
const { requireMember } = require('../middleware/householdAuth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router({ mergeParams: true });

router.use(protect, requireMember);

router.get('/', getChores);
router.post(
  '/',
  [
    body('title')
      .trim()
      .isLength({ min: 1, max: 150 })
      .withMessage('Title is required (max 150 chars)'),
    body('frequencyDays')
      .optional()
      .isInt({ min: 1, max: 90 })
      .withMessage('frequencyDays must be between 1 and 90'),
    handleValidation,
  ],
  createChore
);
router.patch('/:choreId/complete', completeChore);
router.delete('/:choreId', deleteChore);

module.exports = router;
