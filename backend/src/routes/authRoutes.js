const express = require('express');
const { body } = require('express-validator');
const {
  register,
  login,
  refreshAccessToken,
  logout,
  getMe,
  updateProfile,
  changePassword,
  deleteAccount,
  forgotPassword,
  resetPassword,
  requestEmailVerification,
  confirmEmailVerification,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  [
    body('name')
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be between 2 and 100 characters'),
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
    handleValidation,
  ],
  register
);

router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    handleValidation,
  ],
  login
);

router.post('/refresh', refreshAccessToken);
router.post('/logout', protect, logout);

router.post(
  '/forgot-password',
  [
    body('email').trim().isEmail().withMessage('Valid email is required'),
    handleValidation,
  ],
  forgotPassword
);

router.post(
  '/reset-password',
  [
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('token').trim().notEmpty().withMessage('Reset code is required'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
    handleValidation,
  ],
  resetPassword
);

router.get('/me', protect, getMe);
router.put(
  '/profile',
  protect,
  [
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be between 2 and 100 characters'),
    handleValidation,
  ],
  updateProfile
);
router.put(
  '/password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters'),
    handleValidation,
  ],
  changePassword
);
router.delete('/me', protect, deleteAccount);

router.post('/verify-email/request', protect, requestEmailVerification);
router.post('/verify-email/confirm', protect, confirmEmailVerification);

module.exports = router;
