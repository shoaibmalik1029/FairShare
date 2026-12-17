const mongoose = require('mongoose');
const {
  SPLIT_TYPES,
  DISPUTE_STATUSES,
  SUPPORTED_CURRENCIES,
} = require('../utils/constants');

/**
 * Sub-schema for each roommate's share of an expense (stored in integer paisa).
 */
const splitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    share: {
      type: Number,
      required: [true, 'Share amount is required'],
      min: [0, 'Share cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Share must be an integer (paisa)',
      },
    },
  },
  { _id: false }
);

/**
 * Expense model: represents a single shared expense in a household.
 * All money fields (amount, splits.share) are stored as integer paisa.
 */
const expenseSchema = new mongoose.Schema(
  {
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: [true, 'Household ID is required'],
    },
    title: {
      type: String,
      required: [true, 'Expense title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Expense amount is required'],
      min: [1, 'Amount must be at least 1 paisa'],
      validate: {
        validator: Number.isInteger,
        message: 'Amount must be an integer (paisa)',
      },
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: [50, 'Category cannot exceed 50 characters'],
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Payer (paidBy) is required'],
    },
    splitType: {
      type: String,
      enum: SPLIT_TYPES,
      required: [true, 'Split type is required'],
    },
    splits: {
      type: [splitSchema],
      default: [],
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator (createdBy) is required'],
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Note cannot exceed 500 characters'],
      default: '',
    },
    receipt: {
      type: {
        fileId: {
          type: mongoose.Schema.Types.ObjectId,
          required: true,
        },
        filename: {
          type: String,
          required: true,
        },
        contentType: {
          type: String,
          required: true,
        },
        size: {
          type: Number,
          required: true,
        },
      },
      default: null,
      _id: false,
    },
    disputeStatus: {
      type: String,
      enum: DISPUTE_STATUSES,
      default: 'none',
    },
    disputeReason: {
      type: String,
      trim: true,
      maxlength: [300, 'Dispute reason cannot exceed 300 characters'],
      default: '',
    },
    disputedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    disputedAt: {
      type: Date,
      default: null,
    },
    currency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      default: 'PKR',
    },
    originalAmount: {
      type: Number,
      default: null,
    },
    exchangeRate: {
      type: Number,
      default: 1,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure splits are non-empty and their integer paisa shares sum EXACTLY to amount
expenseSchema.pre('validate', function validateSplitsSum(next) {
  if (!Array.isArray(this.splits) || this.splits.length === 0) {
    this.invalidate('splits', 'At least one split entry is required');
    return next();
  }

  const totalShare = this.splits.reduce(
    (sum, item) => sum + (Number(item.share) || 0),
    0
  );

  if (Number.isInteger(this.amount) && totalShare !== this.amount) {
    this.invalidate(
      'splits',
      `Sum of split shares (${totalShare}) must equal total amount (${this.amount})`
    );
  }

  return next();
});

// Compound index for fast household expense history queries sorted by date
expenseSchema.index({ householdId: 1, date: -1 });

module.exports = mongoose.model('Expense', expenseSchema);
