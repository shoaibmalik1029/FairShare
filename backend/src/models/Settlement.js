const mongoose = require('mongoose');
const { SETTLEMENT_STATUSES } = require('../utils/constants');

/**
 * Settlement model: records a payment made from one roommate to another
 * to settle part or all of their balance (stored in integer paisa).
 */
const settlementSchema = new mongoose.Schema(
  {
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: [true, 'Household ID is required'],
    },
    fromUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Payer (fromUser) is required'],
    },
    toUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recipient (toUser) is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Settlement amount is required'],
      min: [1, 'Settlement amount must be at least 1 paisa'],
      validate: {
        validator: Number.isInteger,
        message: 'Settlement amount must be an integer (paisa)',
      },
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Note cannot exceed 500 characters'],
      default: '',
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: SETTLEMENT_STATUSES,
      default: 'confirmed',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
    rejectedAt: {
      type: Date,
      default: null,
    },
    rejectedReason: {
      type: String,
      trim: true,
      maxlength: [300, 'Rejection reason cannot exceed 300 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Prevent a user from recording a settlement to themselves
settlementSchema.pre('validate', function validateDifferentUsers(next) {
  if (this.fromUser && this.toUser && this.fromUser.equals(this.toUser)) {
    this.invalidate('toUser', 'fromUser and toUser cannot be the same user');
  }
  return next();
});

settlementSchema.index({ householdId: 1 });

module.exports = mongoose.model('Settlement', settlementSchema);
