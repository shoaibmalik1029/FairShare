const mongoose = require('mongoose');
const { ACTIVITY_REF_TYPES } = require('../utils/constants');

/**
 * ActivityLog model: audit trail of important actions inside a household.
 */
const activityLogSchema = new mongoose.Schema(
  {
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: [true, 'Household ID is required'],
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Actor userId is required'],
    },
    action: {
      type: String,
      required: [true, 'Action name is required'],
      trim: true,
      maxlength: [100, 'Action cannot exceed 100 characters'],
    },
    refType: {
      type: String,
      enum: ACTIVITY_REF_TYPES,
      required: [true, 'Reference type is required'],
    },
    refId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    message: {
      type: String,
      required: [true, 'Activity message is required'],
      trim: true,
      maxlength: [500, 'Message cannot exceed 500 characters'],
    },
    changes: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for loading recent household activity logs
activityLogSchema.index({ householdId: 1, createdAt: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
