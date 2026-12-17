const mongoose = require('mongoose');
const { SavedFilter } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');

async function getSavedFilters(req, res, next) {
  try {
    const savedFilters = await SavedFilter.find({
      householdId: req.household._id,
      userId: req.user._id,
    })
      .sort({ createdAt: -1 })
      .lean();

    return sendSuccess(res, 'Saved filters fetched', { savedFilters });
  } catch (error) {
    return next(error);
  }
}

async function createSavedFilter(req, res, next) {
  try {
    const { name, filters } = req.body;
    const savedFilter = await SavedFilter.create({
      householdId: req.household._id,
      userId: req.user._id,
      name: String(name).trim(),
      filters: {
        search: filters?.search ? String(filters.search) : '',
        category: filters?.category ? String(filters.category) : '',
        member: filters?.member ? String(filters.member) : '',
        startDate: filters?.startDate ? String(filters.startDate) : '',
        endDate: filters?.endDate ? String(filters.endDate) : '',
      },
    });

    return sendSuccess(res, 'Filter saved', { savedFilter }, 201);
  } catch (error) {
    return next(error);
  }
}

async function deleteSavedFilter(req, res, next) {
  try {
    const { filterId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(filterId)) {
      return next(new AppError('Invalid filter ID format.', 400));
    }

    const deleted = await SavedFilter.findOneAndDelete({
      _id: filterId,
      householdId: req.household._id,
      userId: req.user._id,
    });
    if (!deleted) {
      return next(new AppError('Saved filter not found.', 404));
    }

    return sendSuccess(res, 'Saved filter deleted', { deletedFilterId: filterId });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getSavedFilters,
  createSavedFilter,
  deleteSavedFilter,
};
