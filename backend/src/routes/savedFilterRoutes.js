const express = require('express');
const { body } = require('express-validator');
const {
  getSavedFilters,
  createSavedFilter,
  deleteSavedFilter,
} = require('../controllers/savedFilterController');
const { protect } = require('../middleware/auth');
const { requireMember } = require('../middleware/householdAuth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router({ mergeParams: true });

router.use(protect, requireMember);

router.get('/', getSavedFilters);
router.post(
  '/',
  [
    body('name')
      .trim()
      .isLength({ min: 1, max: 80 })
      .withMessage('Filter name is required (max 80 chars)'),
    handleValidation,
  ],
  createSavedFilter
);
router.delete('/:filterId', deleteSavedFilter);

module.exports = router;
