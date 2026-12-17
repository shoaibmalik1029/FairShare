const mongoose = require('mongoose');
const {
  SPLIT_TYPES,
  RECURRING_FREQUENCIES,
} = require('../utils/constants');

const recurringSplitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    share: {
      type: Number,
      default: 0,
    },
    percentage: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

/**
 * RecurringExpense model: template for expenses that auto-generate on a schedule.
 */
const recurringExpenseSchema = new mongoose.Schema(
  {
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: [true, 'Household ID is required'],
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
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
      type: [recurringSplitSchema],
      default: [],
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Note cannot exceed 500 characters'],
      default: '',
    },
    frequency: {
      type: String,
      enum: RECURRING_FREQUENCIES,
      default: 'monthly',
    },
    dayOfMonth: {
      type: Number,
      min: 1,
      max: 28,
      default: 1,
    },
    nextRunAt: {
      type: Date,
      required: true,
    },
    lastRunAt: {
      type: Date,
      default: null,
    },
    active: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator (createdBy) is required'],
    },
  },
  {
    timestamps: true,
  }
);

recurringExpenseSchema.index({ active: 1, nextRunAt: 1 });
recurringExpenseSchema.index({ householdId: 1 });

module.exports = mongoose.model('RecurringExpense', recurringExpenseSchema);
