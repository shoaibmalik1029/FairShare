const express = require('express');
const { body, param } = require('express-validator');
const {
  createHousehold,
  getMyHouseholds,
  getHouseholdById,
  joinHousehold,
  getJoinRequests,
  handleJoinRequest,
  regenerateInviteCode,
  updateSettings,
  removeMember,
  deleteHousehold,
  addGuestMember,
  updateCustomCategories,
} = require('../controllers/householdController');
const { protect } = require('../middleware/auth');
const { requireMember, requireAdmin } = require('../middleware/householdAuth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

// All household routes require authentication
router.use(protect);

router.post(
  '/',
  [
    body('name')
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Household name must be between 2 and 100 characters'),
    body('autoApprove').optional().isBoolean().withMessage('autoApprove must be boolean'),
    handleValidation,
  ],
  createHousehold
);

router.get('/', getMyHouseholds);

// Must come BEFORE /:id so 'join' is not treated as a household ID
router.post(
  '/join',
  [
    body('inviteCode')
      .trim()
      .isLength({ min: 6, max: 6 })
      .withMessage('Invite code must be 6 characters'),
    handleValidation,
  ],
  joinHousehold
);

router.get('/:id', requireMember, getHouseholdById);

router.get('/:id/requests', requireMember, requireAdmin, getJoinRequests);

router.put(
  '/:id/requests/:requestId',
  requireMember,
  requireAdmin,
  [
    param('requestId').isMongoId().withMessage('Invalid requestId'),
    body('status')
      .isIn(['approved', 'rejected'])
      .withMessage('Status must be approved or rejected'),
    handleValidation,
  ],
  handleJoinRequest
);

router.post(
  '/:id/regenerate-code',
  requireMember,
  requireAdmin,
  regenerateInviteCode
);

router.put(
  '/:id/settings',
  requireMember,
  requireAdmin,
  [
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Household name must be between 2 and 100 characters'),
    body('autoApprove')
      .optional()
      .isBoolean()
      .withMessage('autoApprove must be a boolean'),
    handleValidation,
  ],
  updateSettings
);

router.delete(
  '/:id/members/:userId',
  requireMember,
  requireAdmin,
  [
    param('userId').isMongoId().withMessage('Invalid userId'),
    handleValidation,
  ],
  removeMember
);

router.delete('/:id', requireMember, requireAdmin, deleteHousehold);

router.post(
  '/:id/members/guest',
  requireMember,
  requireAdmin,
  [
    body('name')
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Guest name must be between 2 and 100 characters'),
    handleValidation,
  ],
  addGuestMember
);

router.put(
  '/:id/categories',
  requireMember,
  requireAdmin,
  [
    body('customCategories')
      .isArray()
      .withMessage('customCategories must be an array'),
    handleValidation,
  ],
  updateCustomCategories
);

module.exports = router;
