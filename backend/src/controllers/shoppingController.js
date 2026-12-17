const mongoose = require('mongoose');
const { ShoppingItem } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');
const { emitHouseholdUpdate } = require('../services/socketService');

async function getShoppingItems(req, res, next) {
  try {
    const items = await ShoppingItem.find({ householdId: req.household._id })
      .populate('addedBy', 'name')
      .populate('checkedBy', 'name')
      .sort({ checked: 1, createdAt: -1 })
      .lean();

    return sendSuccess(res, 'Shopping list fetched', { items });
  } catch (error) {
    return next(error);
  }
}

async function addShoppingItem(req, res, next) {
  try {
    const { name, quantity, estimatedPrice } = req.body;
    const item = await ShoppingItem.create({
      householdId: req.household._id,
      name: String(name).trim(),
      quantity: quantity ? String(quantity).trim() : '1',
      estimatedPrice: Number.isInteger(Number(estimatedPrice))
        ? Math.max(0, Number(estimatedPrice))
        : 0,
      addedBy: req.user._id,
    });

    await item.populate('addedBy', 'name');
    emitHouseholdUpdate(req.household._id, 'shopping:updated', {
      itemId: item._id,
    });
    return sendSuccess(res, 'Item added to shopping list', { item }, 201);
  } catch (error) {
    return next(error);
  }
}

async function toggleShoppingItem(req, res, next) {
  try {
    const { itemId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return next(new AppError('Invalid item ID format.', 400));
    }

    const item = await ShoppingItem.findOne({
      _id: itemId,
      householdId: req.household._id,
    });
    if (!item) {
      return next(new AppError('Shopping item not found.', 404));
    }

    item.checked = !item.checked;
    item.checkedBy = item.checked ? req.user._id : null;
    await item.save();
    await item.populate([
      { path: 'addedBy', select: 'name' },
      { path: 'checkedBy', select: 'name' },
    ]);

    emitHouseholdUpdate(req.household._id, 'shopping:updated', {
      itemId: item._id,
    });

    return sendSuccess(res, 'Item updated', { item });
  } catch (error) {
    return next(error);
  }
}

async function markShoppingItemConverted(req, res, next) {
  try {
    const { itemId } = req.params;
    const { expenseId } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return next(new AppError('Invalid item ID format.', 400));
    }

    const item = await ShoppingItem.findOneAndUpdate(
      { _id: itemId, householdId: req.household._id },
      {
        $set: {
          checked: true,
          checkedBy: req.user._id,
          convertedExpenseId: expenseId || null,
        },
      },
      { new: true }
    )
      .populate('addedBy', 'name')
      .populate('checkedBy', 'name');

    if (!item) {
      return next(new AppError('Shopping item not found.', 404));
    }

    return sendSuccess(res, 'Item marked as converted', { item });
  } catch (error) {
    return next(error);
  }
}

async function deleteShoppingItem(req, res, next) {
  try {
    const { itemId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return next(new AppError('Invalid item ID format.', 400));
    }

    const deleted = await ShoppingItem.findOneAndDelete({
      _id: itemId,
      householdId: req.household._id,
    });
    if (!deleted) {
      return next(new AppError('Shopping item not found.', 404));
    }

    return sendSuccess(res, 'Item removed', { deletedItemId: itemId });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getShoppingItems,
  addShoppingItem,
  toggleShoppingItem,
  markShoppingItemConverted,
  deleteShoppingItem,
};
