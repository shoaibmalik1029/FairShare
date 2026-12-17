import { useCallback, useEffect, useState } from 'react';
import {
  CheckSquare,
  Plus,
  ReceiptText,
  ShoppingCart,
  Square,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { formatPaisa, paisaToRupees, rupeesToPaisa } from '../../utils/money';
import Card from '../ui/Card';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard, SkeletonHandoff } from '../ui/Loader';
import CheckmarkDraw from '../ui/CheckmarkDraw';
import SwipeableRow from '../ui/SwipeableRow';
import CollapsibleItem from '../ui/CollapsibleItem';
import ExpenseFormModal from './ExpenseFormModal';

export default function ShoppingTab({
  householdId,
  members,
  currentUserId,
  customCategories = [],
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [estimatedRs, setEstimatedRs] = useState('');
  const [adding, setAdding] = useState(false);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [convertingItem, setConvertingItem] = useState(null);
  const [collapsingIds, setCollapsingIds] = useState(() => new Set());

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/households/${householdId}/shopping`);
      setItems(res.data.data.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load shopping list'));
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      await api.post(`/households/${householdId}/shopping`, {
        name: name.trim(),
        quantity: quantity.trim() || '1',
        estimatedPrice: estimatedRs ? rupeesToPaisa(estimatedRs) : 0,
      });
      setName('');
      setQuantity('1');
      setEstimatedRs('');
      fetchItems();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add item'));
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (itemId) => {
    try {
      await api.patch(`/households/${householdId}/shopping/${itemId}/toggle`);
      fetchItems();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update item'));
    }
  };

  const handleDelete = async (itemId) => {
    try {
      await api.delete(`/households/${householdId}/shopping/${itemId}`);
      setCollapsingIds((prev) => new Set(prev).add(itemId));
      setTimeout(() => {
        setCollapsingIds((prev) => {
          const next = new Set(prev);
          next.delete(itemId);
          return next;
        });
        fetchItems();
      }, 270);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete item'));
    }
  };

  const handleOpenConvert = (item) => {
    setConvertingItem(item);
    setExpenseModalOpen(true);
  };

  const handleExpenseSaved = async () => {
    if (convertingItem) {
      try {
        await api.patch(
          `/households/${householdId}/shopping/${convertingItem._id}/converted`,
          {}
        );
      } catch {
        // Ignore
      }
      setConvertingItem(null);
    }
    fetchItems();
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-[#172B4D] dark:text-white">
          Shared Shopping List ({items.length})
        </h2>
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          Add groceries or supplies, tick them off, and turn any item directly into a shared expense.
        </p>
      </div>

      {/* Quick Add Form */}
      <Card className="p-4">
        <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            placeholder="Item name (e.g., Dish soap, Milk)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="sm:col-span-5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <input
            type="text"
            placeholder="Qty (e.g., 2 L)"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="sm:col-span-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Est. Rs."
            value={estimatedRs}
            onChange={(e) => setEstimatedRs(e.target.value)}
            className="sm:col-span-3 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <Button type="submit" loading={adding} className="sm:col-span-2">
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </form>
      </Card>

      <SkeletonHandoff
        loading={loading}
        skeleton={
          <div className="space-y-3">
            <SkeletonCard lines={2} />
          </div>
        }
      >
        {items.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="Shopping list is empty"
          description="Add household items above so roommates know what to pick up."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <CollapsibleItem
              key={item._id}
              collapsing={collapsingIds.has(item._id)}
            >
              <SwipeableRow
                rightLabel={item.checked ? 'Uncheck' : 'Tick off'}
                onSwipeRight={() => handleToggle(item._id)}
                leftLabel="Delete"
                onSwipeLeft={() => handleDelete(item._id)}
              >
                <Card
                  className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggle(item._id)}
                      className="text-[#087F75] dark:text-[#2BB896]"
                      aria-label="Toggle item"
                    >
                      {item.checked ? (
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#087F75] text-white">
                          <CheckmarkDraw size={14} />
                        </span>
                      ) : (
                        <Square className="h-5 w-5 text-[#64748B]" />
                      )}
                    </button>
                <div>
                  <p
                    className={`text-sm font-semibold ${
                      item.checked
                        ? 'text-[#64748B] line-through'
                        : 'text-[#172B4D] dark:text-white'
                    }`}
                  >
                    {item.name}{' '}
                    <span className="font-normal text-xs text-[#64748B]">
                      ({item.quantity})
                    </span>
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Added by {item.addedBy?.name || 'Member'}
                    {item.estimatedPrice > 0
                      ? ` · Est. ${formatPaisa(item.estimatedPrice)}`
                      : ''}
                    {item.convertedExpenseId ? ' · Logged as expense' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!item.convertedExpenseId && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleOpenConvert(item)}
                  >
                    <ReceiptText className="h-3.5 w-3.5" />
                    Turn into Expense
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-[#D95D48]"
                  onClick={() => handleDelete(item._id)}
                  aria-label="Delete item"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
                </Card>
              </SwipeableRow>
            </CollapsibleItem>
          ))}
        </div>
      )}
      </SkeletonHandoff>

      <ExpenseFormModal
        isOpen={expenseModalOpen}
        onClose={() => {
          setExpenseModalOpen(false);
          setConvertingItem(null);
        }}
        householdId={householdId}
        members={members}
        currentUserId={currentUserId}
        customCategories={customCategories}
        prefill={
          convertingItem
            ? {
                title: convertingItem.name,
                amountRs:
                  convertingItem.estimatedPrice > 0
                    ? paisaToRupees(convertingItem.estimatedPrice)
                    : '',
                category: 'Groceries',
                note: `From shopping list (${convertingItem.quantity})`,
              }
            : null
        }
        onSaved={handleExpenseSaved}
      />
    </div>
  );
}
