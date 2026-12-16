const express = require('express');
const { getBalances } = require('../controllers/balanceController');
const { protect } = require('../middleware/auth');
const { requireMember } = require('../middleware/householdAuth');

const router = express.Router({ mergeParams: true });

router.use(protect, requireMember);
router.get('/', getBalances);

module.exports = router;
