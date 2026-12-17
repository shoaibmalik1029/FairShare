const express = require('express');
const { body } = require('express-validator');
const {
  getShoppingItems,
  addShoppingItem,
  toggleShoppingItem,
  markShoppingItemConverted,
  deleteShoppingItem,
} = require('../controllers/shoppingController');
const { protect } = require('../middleware/auth');
const { requireMember } = require('../middleware/householdAuth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router({ mergeParams: true });

router.use(protect, requireMember);

router.get('/', getShoppingItems);
router.post(
  '/',
  [
    body('name')
      .trim()
      .isLength({ min: 1, max: 150 })
      .withMessage('Item name is required (max 150 chars)'),
    body('estimatedPrice')
      .optional()
      .isInt({ min: 0 })
      .withMessage('estimatedPrice must be a non-negative integer in paisa'),
    handleValidation,
  ],
  addShoppingItem
);
router.patch('/:itemId/toggle', toggleShoppingItem);
router.patch('/:itemId/converted', markShoppingItemConverted);
router.delete('/:itemId', deleteShoppingItem);

module.exports = router;
