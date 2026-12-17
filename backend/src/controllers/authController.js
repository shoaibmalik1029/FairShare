const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Household } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');
const { sendMail } = require('../utils/mailer');
const { processDueRecurringExpenses } = require('../services/recurringService');

function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function signRefreshToken(userId) {
  return jwt.sign(
    { userId, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
    { expiresIn: '30d' }
  );
}

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar || '',
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = String(email).trim().toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    const token = signToken(user._id);
    const refreshToken = signRefreshToken(user._id);
    user.refreshTokens = [refreshToken];
    await user.save();

    return sendSuccess(
      res,
      'User registered successfully',
      { user: sanitizeUser(user), token, refreshToken },
      201
    );
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email).trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const token = signToken(user._id);
    const refreshToken = signRefreshToken(user._id);
    user.refreshTokens = [...(user.refreshTokens || []).slice(-4), refreshToken];
    await user.save();

    processDueRecurringExpenses({ userId: user._id }).catch((err) => {
      console.error('[Recurring] Login catch-up failed:', err.message);
    });

    return sendSuccess(res, 'Login successful', {
      user: sanitizeUser(user),
      token,
      refreshToken,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/refresh
 */
async function refreshAccessToken(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return next(new AppError('Refresh token is required.', 400));
    }

    let decoded;
    try {
      decoded = jwt.verify(
        refreshToken,
        process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET
      );
    } catch {
      return next(new AppError('Invalid or expired refresh token.', 401));
    }

    const user = await User.findById(decoded.userId);
    if (!user || !(user.refreshTokens || []).includes(refreshToken)) {
      return next(new AppError('Refresh token revoked.', 401));
    }

    const newToken = signToken(user._id);
    const newRefreshToken = signRefreshToken(user._id);
    user.refreshTokens = [
      ...(user.refreshTokens || []).filter((t) => t !== refreshToken).slice(-4),
      newRefreshToken,
    ];
    await user.save();

    return sendSuccess(res, 'Token refreshed', {
      token: newToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/logout
 */
async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body || {};
    if (refreshToken && req.user) {
      await User.updateOne(
        { _id: req.user._id },
        { $pull: { refreshTokens: refreshToken } }
      );
    }
    return sendSuccess(res, 'Logged out');
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/auth/me (protected)
 */
async function getMe(req, res) {
  return sendSuccess(res, 'Authenticated user fetched', {
    user: sanitizeUser(req.user),
  });
}

/**
 * PUT /api/auth/profile (protected)
 */
async function updateProfile(req, res, next) {
  try {
    const { name, avatar } = req.body;
    if (name !== undefined) {
      req.user.name = String(name).trim();
    }
    if (avatar !== undefined) {
      if (String(avatar).length > 250000) {
        return next(new AppError('Avatar payload is too large.', 400));
      }
      req.user.avatar = String(avatar);
    }
    await req.user.save();
    return sendSuccess(res, 'Profile updated', { user: sanitizeUser(req.user) });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/auth/password (protected)
 */
async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const isMatch = await bcrypt.compare(currentPassword, req.user.passwordHash);
    if (!isMatch) {
      return next(new AppError('Current password is incorrect.', 401));
    }

    req.user.passwordHash = await bcrypt.hash(newPassword, 10);
    await req.user.save();
    return sendSuccess(res, 'Password changed successfully');
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/auth/me (protected)
 */
async function deleteAccount(req, res, next) {
  try {
    const adminHouseholds = await Household.find({
      adminId: req.user._id,
    }).lean();
    const blocking = adminHouseholds.find((h) => (h.members || []).length > 1);
    if (blocking) {
      return next(
        new AppError(
          `You are the admin of "${blocking.name}" which still has other members. Delete the household or remove members first.`,
          400
        )
      );
    }

    await Household.updateMany(
      { 'members.userId': req.user._id },
      { $pull: { members: { userId: req.user._id } } }
    );
    await User.deleteOne({ _id: req.user._id });
    return sendSuccess(res, 'Account deleted');
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/forgot-password
 */
async function forgotPassword(req, res, next) {
  try {
    const normalizedEmail = String(req.body.email || '').trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return sendSuccess(
        res,
        'If an account exists for that email, a reset token has been sent.'
      );
    }

    const token = crypto.randomBytes(3).toString('hex').toUpperCase();
    user.resetPasswordToken = token;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    await sendMail({
      to: user.email,
      subject: 'Fairshare Password Reset Code',
      text: `Your Fairshare password reset code is: ${token} (valid for 30 minutes).`,
    });

    const payload =
      process.env.NODE_ENV === 'production' ? {} : { devToken: token };

    return sendSuccess(
      res,
      'If an account exists for that email, a reset token has been sent.',
      payload
    );
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/reset-password
 */
async function resetPassword(req, res, next) {
  try {
    const { email, token, password } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
      resetPasswordToken: String(token || '').trim().toUpperCase(),
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return next(new AppError('Invalid or expired reset code.', 400));
    }

    user.passwordHash = await bcrypt.hash(password, 10);
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    user.refreshTokens = [];
    await user.save();

    return sendSuccess(res, 'Password has been reset successfully');
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/verify-email/request (protected)
 */
async function requestEmailVerification(req, res, next) {
  try {
    if (req.user.emailVerified) {
      return sendSuccess(res, 'Email is already verified');
    }

    const token = crypto.randomBytes(3).toString('hex').toUpperCase();
    req.user.emailVerificationToken = token;
    await req.user.save();

    await sendMail({
      to: req.user.email,
      subject: 'Fairshare Email Verification Code',
      text: `Your Fairshare verification code is: ${token}`,
    });

    const payload =
      process.env.NODE_ENV === 'production' ? {} : { devToken: token };

    return sendSuccess(res, 'Verification code sent', payload);
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/verify-email/confirm (protected)
 */
async function confirmEmailVerification(req, res, next) {
  try {
    const code = String(req.body.token || '').trim().toUpperCase();
    if (!code || req.user.emailVerificationToken !== code) {
      return next(new AppError('Invalid verification code.', 400));
    }

    req.user.emailVerified = true;
    req.user.emailVerificationToken = null;
    await req.user.save();

    return sendSuccess(res, 'Email verified successfully', {
      user: sanitizeUser(req.user),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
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
};
