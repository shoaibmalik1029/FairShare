import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Repeat,
  Pause,
  Play,
  Trash2,
  Zap,
  CalendarClock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { CATEGORY_COLORS, EXPENSE_CATEGORIES } from '../../utils/constants';
import { formatPaisa, rupeesToPaisa } from '../../utils/money';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Modal from '../ui/Modal';
import EmptyState from '../ui/EmptyState';
import ConfirmDialog from '../ui/ConfirmDialog';
import SquishToggle from '../ui/SquishToggle';
import { SkeletonCard } from '../ui/Loader';

export default function RecurringTab({
  householdId,
  members,
  myRole,
  currentUserId,
}) {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [runningDue, setRunningDue] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [amountRs, setAmountRs] = useState('');
  const [category, setCategory] = useState('Rent');
  const [paidBy, setPaidBy] = useState('');
  const [frequency, setFrequency] = useState('monthly');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [nextRunAt, setNextRunAt] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchRecurring = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/households/${householdId}/recurring`);
      setRules(res.data.data.recurringExpenses || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load recurring expenses'));
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    fetchRecurring();
  }, [fetchRecurring]);

  useEffect(() => {
    if (modalOpen) {
      const firstId = String(currentUserId || members[0]?.userId || '');
      setTitle('');
      setAmountRs('');
      setCategory('Rent');
      setPaidBy(firstId);
      setFrequency('monthly');
      setDayOfMonth('1');
      setNextRunAt(new Date().toISOString().split('T')[0]);
      setNote('');
    }
  }, [modalOpen, currentUserId, members]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const amountPaisa = rupeesToPaisa(amountRs);
    if (!title.trim()) return toast.error('Title is required');
    if (amountPaisa <= 0) return toast.error('Amount must be greater than 0');

    setSubmitting(true);
    try {
      await api.post(`/households/${householdId}/recurring`, {
        title: title.trim(),
        amount: amountPaisa,
        category,
        paidBy,
        splitType: 'equal',
        splits: members.map((m) => ({ userId: String(m.userId) })),
        frequency,
        dayOfMonth: Number(dayOfMonth) || 1,
        nextRunAt,
        note: note.trim(),
      });
      toast.success('Recurring expense created');
      setModalOpen(false);
      fetchRecurring();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create recurring expense'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (rule) => {
    try {
      const res = await api.patch(
        `/households/${householdId}/recurring/${rule._id}/toggle`
      );
      toast.success(res.data.message || 'Updated');
      fetchRecurring();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update recurring expense'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(
        `/households/${householdId}/recurring/${deleteTarget._id}`
      );
      toast.success('Recurring expense deleted');
      setDeleteTarget(null);
      fetchRecurring();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete recurring expense'));
    } finally {
      setDeleting(false);
    }
  };

  const handleRunDue = async () => {
    setRunningDue(true);
    try {
      const res = await api.post(`/households/${householdId}/recurring/run-due`);
      toast.success(res.data.message || 'Checked due recurring expenses');
      fetchRecurring();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to run due expenses'));
    } finally {
      setRunningDue(false);
    }
  };

  const selectClass =
    'w-full rounded-xl border border-[#E2E8F0] bg-white/95 px-3.5 py-2.5 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#172B4D] dark:text-white">
            Recurring Expenses ({rules.length})
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Rent, internet, and bills auto-generate on schedule and on login.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={handleRunDue}
            loading={runningDue}
          >
            <Zap className="h-4 w-4" />
            Run Due Now
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Recurring
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      ) : rules.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No recurring expenses yet"
          description="Set up monthly rent, Wi-Fi, or utility bills so they log automatically."
          action={
            <Button onClick={() => setModalOpen(true)}>Add Recurring</Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {rules.map((r) => {
            const creatorId = String(r.createdBy?._id || r.createdBy);
            const canModify =
              myRole === 'admin' || creatorId === String(currentUserId);
            const dotColor = CATEGORY_COLORS[r.category] || '#64748B';

            return (
              <Card
                key={r._id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <span
                    className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-[#172B4D] dark:text-white">
                        {r.title}
                      </h4>
                      <span className="rounded-full bg-[#DDF4EE] px-2.5 py-0.5 text-xs font-medium text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]">
                        {r.category}
                      </span>
                      <span className="rounded-full border border-[#E2E8F0] bg-[#EEF4F8]/70 px-2 py-0.5 text-xs capitalize text-[#526783] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {r.frequency}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          r.active
                            ? 'bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {r.active ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <p className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                      <span>
                        Paid by{' '}
                        <strong className="text-[#172B4D] dark:text-slate-200">
                          {r.paidBy?.name || 'Member'}
                        </strong>
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" />
                        Next: {new Date(r.nextRunAt).toLocaleDateString()}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span className="text-lg font-bold tabular-nums text-[#172B4D] dark:text-white">
                    {formatPaisa(r.amount)}
                  </span>
                  {canModify && (
                    <div className="flex items-center gap-2">
                      <SquishToggle
                        checked={Boolean(r.active)}
                        onChange={() => handleToggle(r)}
                        ariaLabel={r.active ? 'Pause recurring expense' : 'Resume recurring expense'}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Delete recurring expense"
                        className="text-[#D95D48] hover:bg-[#E88775]/15 dark:text-[#E88775]"
                        onClick={() => setDeleteTarget(r)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Recurring Expense"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Title"
            placeholder="e.g., Monthly Apartment Rent"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Amount (Rs.)"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="45000.00"
              value={amountRs}
              onChange={(e) => setAmountRs(e.target.value)}
              required
            />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#172B4D] dark:text-slate-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={selectClass}
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#172B4D] dark:text-slate-300">
                Paid By
              </label>
              <select
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                className={selectClass}
              >
                {members.map((m) => (
                  <option key={m.userId} value={String(m.userId)}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#172B4D] dark:text-slate-300">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className={selectClass}
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="daily">Daily</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Next Run Date"
              type="date"
              value={nextRunAt}
              onChange={(e) => setNextRunAt(e.target.value)}
              required
            />
            {frequency === 'monthly' && (
              <Input
                label="Day of Month (1–28)"
                type="number"
                min="1"
                max="28"
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
              />
            )}
          </div>

          <Input
            label="Note (optional)"
            placeholder="Split equally among all household members"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Recurring
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Recurring Expense"
        message={`Stop "${deleteTarget?.title}" from generating future expenses? Existing expenses will remain.`}
        confirmText="Delete"
      />
    </div>
  );
}
