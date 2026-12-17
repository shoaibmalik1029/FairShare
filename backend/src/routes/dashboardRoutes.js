const express = require('express');
const { body } = require('express-validator');
const {
  getDashboard,
  updateBudgets,
  exportExpensesCsv,
  exportMonthlyPdf,
  exportHouseholdJson,
  getActivityLog,
} = require('../controllers/dashboardController');
const { protect } = require('../middleware/auth');
const { requireMember, requireAdmin } = require('../middleware/householdAuth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router({ mergeParams: true });

router.use(protect, requireMember);

router.get('/dashboard', getDashboard);

router.put(
  '/budgets',
  requireAdmin,
  [
    body('budgets').isArray().withMessage('budgets must be an array'),
    body('budgets.*.category').isString().withMessage('category is required'),
    body('budgets.*.monthlyLimit')
      .isInt({ min: 0 })
      .withMessage('monthlyLimit must be a non-negative integer in paisa'),
    handleValidation,
  ],
  updateBudgets
);

router.get('/export/csv', exportExpensesCsv);
router.get('/export/pdf', exportMonthlyPdf);
router.get('/export/json', exportHouseholdJson);

router.get('/activity', getActivityLog);

module.exports = router;
