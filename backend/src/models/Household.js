const mongoose = require('mongoose');
const {
  MEMBER_ROLES,
  JOIN_REQUEST_STATUSES,
} = require('../utils/constants');

/**
 * Sub-schema for a household member.
 */
const memberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: MEMBER_ROLES,
      default: 'member',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

/**
 * Sub-schema for a pending/processed join request via invite code.
 * Keeps default _id so admins can approve/reject by requestId.
 */
const joinRequestSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: JOIN_REQUEST_STATUSES,
      default: 'pending',
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
  }
);

/**
 * Sub-schema for monthly category budgets (stored as integer paisa).
 */
const budgetSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    monthlyLimit: {
      type: Number,
      required: true,
      min: [0, 'Monthly limit cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Monthly limit must be an integer (paisa)',
      },
    },
  },
  { _id: false }
);

const customCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    color: {
      type: String,
      trim: true,
      default: '#087F75',
    },
  },
  { _id: false }
);

/**
 * Household model: groups roommates together under a shared 6-character invite code.
 */
const householdSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Household name is required'],
      trim: true,
      minlength: [2, 'Household name must be at least 2 characters'],
      maxlength: [100, 'Household name cannot exceed 100 characters'],
    },
    inviteCode: {
      type: String,
      required: [true, 'Invite code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      match: [
        /^[A-Z0-9]{6}$/,
        'Invite code must be exactly 6 uppercase alphanumeric characters',
      ],
    },
    autoApprove: {
      type: Boolean,
      default: false,
    },
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Admin user is required'],
    },
    members: {
      type: [memberSchema],
      default: [],
    },
    joinRequests: {
      type: [joinRequestSchema],
      default: [],
    },
    budgets: {
      type: [budgetSchema],
      default: [],
    },
    customCategories: {
      type: [customCategorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Household', householdSchema);
