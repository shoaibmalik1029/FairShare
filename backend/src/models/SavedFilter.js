const mongoose = require('mongoose');

const savedFilterSchema = new mongoose.Schema(
  {
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'Filter name is required'],
      trim: true,
      maxlength: [80, 'Filter name cannot exceed 80 characters'],
    },
    filters: {
      search: { type: String, default: '' },
      category: { type: String, default: '' },
      member: { type: String, default: '' },
      startDate: { type: String, default: '' },
      endDate: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

savedFilterSchema.index({ householdId: 1, userId: 1 });

module.exports = mongoose.model('SavedFilter', savedFilterSchema);
