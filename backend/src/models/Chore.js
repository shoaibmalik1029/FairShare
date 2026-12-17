const mongoose = require('mongoose');

const choreHistorySchema = new mongoose.Schema(
  {
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const choreSchema = new mongoose.Schema(
  {
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Chore title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    rotationOrder: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],
    currentIndex: {
      type: Number,
      default: 0,
      min: 0,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    frequencyDays: {
      type: Number,
      default: 7,
      min: 1,
      max: 90,
    },
    dueDate: {
      type: Date,
      default: Date.now,
    },
    lastCompletedAt: {
      type: Date,
      default: null,
    },
    history: {
      type: [choreHistorySchema],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Chore', choreSchema);
