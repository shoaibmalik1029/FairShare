import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { EXPENSE_CATEGORIES } from '../../utils/constants';
import { formatPaisa, paisaToRupees, rupeesToPaisa } from '../../utils/money';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';

export default function ExpenseFormModal({
  isOpen,
  onClose,
  householdId,
  members,
  currentUserId,
  expenseToEdit = null,
  onSaved,
}) {
  const [title, setTitle] = useState('');
  const [amountRs, setAmountRs] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [paidBy, setPaidBy] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [splitType, setSplitType] = useState('equal');

  const [equalSelected, setEqualSelected] = useState({});
  const [customSharesRs, setCustomSharesRs] = useState({});
  const [percentages, setPercentages] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const allIds = members.map((m) => String(m.userId));
    const defaultEqual = {};
    const defaultCustom = {};
    const defaultPct = {};

    allIds.forEach((id) => {
      defaultEqual[id] = true;
      defaultCustom[id] = '0';
      defaultPct[id] = '0';
    });

    if (expenseToEdit) {
      setTitle(expenseToEdit.title || '');
      setAmountRs(paisaToRupees(expenseToEdit.amount));
      setCategory(expenseToEdit.category || 'Groceries');
      setPaidBy(
        String(expenseToEdit.paidBy?._id || expenseToEdit.paidBy || '')
      );
      setDate(
        expenseToEdit.date
          ? new Date(expenseToEdit.date).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0]
      );
      setNote(expenseToEdit.note || '');
      setSplitType(expenseToEdit.splitType || 'equal');

      const splitMap = new Map(
        (expenseToEdit.splits || []).map((s) => [
          String(s.userId?._id || s.userId),
          s.share,
        ])
      );

      if (expenseToEdit.splitType === 'equal') {
        allIds.forEach((id) => {
          defaultEqual[id] = splitMap.has(id);
        });
      } else if (expenseToEdit.splitType === 'custom') {
        allIds.forEach((id) => {
          defaultCustom[id] = splitMap.has(id)
            ? paisaToRupees(splitMap.get(id))
            : '0';
        });
      } else if (expenseToEdit.splitType === 'percentage') {
        const total = expenseToEdit.amount || 1;
        let sumPct = 0;
        allIds.forEach((id, idx) => {
          if (idx === allIds.length - 1) {
            defaultPct[id] = String(Number((100 - sumPct).toFixed(2)));
          } else {
            const share = splitMap.get(id) || 0;
            const pct = Number(((share * 100) / total).toFixed(2));
            sumPct += pct;
            defaultPct[id] = String(pct);
          }
        });
      }
    } else {
      setTitle('');
      setAmountRs('');
      setCategory('Groceries');
      setPaidBy(String(currentUserId || allIds[0] || ''));
      setDate(new Date().toISOString().split('T')[0]);
      setNote('');
      setSplitType('equal');

      if (allIds.length > 0) {
        const base = Math.floor(100 / allIds.length);
        const rem = 100 - base * allIds.length;
        allIds.forEach((id, idx) => {
          defaultPct[id] = String(base + (idx === 0 ? rem : 0));
        });
      }
    }

    setEqualSelected(defaultEqual);
    setCustomSharesRs(defaultCustom);
    setPercentages(defaultPct);
  }, [isOpen, expenseToEdit, members, currentUserId]);

  const totalPaisa = rupeesToPaisa(amountRs);

  const selectedEqualIds = useMemo(
    () =>
      members
        .map((m) => String(m.userId))
        .filter((id) => Boolean(equalSelected[id])),
    [members, equalSelected]
  );

  const customAssignedPaisa = useMemo(
    () =>
      members.reduce(
        (sum, m) => sum + rupeesToPaisa(customSharesRs[String(m.userId)] || 0),
        0
      ),
    [members, customSharesRs]
  );

  const remainingCustomPaisa = totalPaisa - customAssignedPaisa;

  const percentageSum = useMemo(
    () =>
      members.reduce((sum, m) => {
        const val = Number(percentages[String(m.userId)] || 0);
        return sum + (Number.isFinite(val) ? val : 0);
      }, 0),
    [members, percentages]
  );

  const isSplitValid = useMemo(() => {
    if (totalPaisa <= 0) return false;
    if (splitType === 'equal') return selectedEqualIds.length > 0;
    if (splitType === 'custom') {
      const hasNegative = members.some(
        (m) => Number(customSharesRs[String(m.userId)] || 0) < 0
      );
      return !hasNegative && remainingCustomPaisa === 0;
    }
    if (splitType === 'percentage') {
      const hasInvalid = members.some((m) => {
        const v = Number(percentages[String(m.userId)] || 0);
        return !Number.isFinite(v) || v < 0 || v > 100;
      });
      return !hasInvalid && Math.abs(percentageSum - 100) < 1e-4;
    }
    return false;
  }, [
    totalPaisa,
    splitType,
    selectedEqualIds.length,
    members,
    customSharesRs,
    remainingCustomPaisa,
    percentages,
    percentageSum,
  ]);

  const canSubmit =
    title.trim().length > 0 && Boolean(paidBy) && isSplitValid && !submitting;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;

    let splitsPayload = [];
    if (splitType === 'equal') {
      splitsPayload = selectedEqualIds.map((userId) => ({ userId }));
    } else if (splitType === 'custom') {
      splitsPayload = members.map((m) => ({
        userId: String(m.userId),
        share: rupeesToPaisa(customSharesRs[String(m.userId)] || 0),
      }));
    } else if (splitType === 'percentage') {
      splitsPayload = members.map((m) => ({
        userId: String(m.userId),
        percentage: Number(percentages[String(m.userId)] || 0),
      }));
    }

    const payload = {
      title: title.trim(),
      amount: totalPaisa,
      category,
      paidBy,
      splitType,
      splits: splitsPayload,
      date,
      note: note.trim(),
    };

    setSubmitting(true);
    try {
      if (expenseToEdit) {
        await api.put(
          `/households/${householdId}/expenses/${expenseToEdit._id}`,
          payload
        );
        toast.success('Expense updated');
      } else {
        await api.post(`/households/${householdId}/expenses`, payload);
        toast.success('Expense added');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save expense'));
    } finally {
      setSubmitting(false);
    }
  };

  const selectClass =
    'w-full rounded-xl border border-[#E2E8F0] bg-white/95 px-3.5 py-2.5 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={expenseToEdit ? 'Edit Expense' : 'Add Expense'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Title"
          placeholder="e.g., Weekly Groceries"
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
            placeholder="1200.00"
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
          <Input
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>

        {/* Dynamic Split Editor */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#EEF4F8]/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#172B4D] dark:text-slate-200">
              Split Method
            </span>
            <div className="inline-flex rounded-xl bg-white/90 p-1 shadow-sm dark:bg-slate-800">
              {['equal', 'custom', 'percentage'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSplitType(mode)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium capitalize transition ${
                    splitType === mode
                      ? 'bg-[#DDF4EE] text-[#087F75] font-semibold dark:bg-[#087F75]/30 dark:text-[#2BB896]'
                      : 'text-[#64748B] hover:text-[#172B4D] dark:text-slate-400'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {splitType === 'equal' && (
            <div className="space-y-2">
              {members.map((m) => {
                const uid = String(m.userId);
                const checked = Boolean(equalSelected[uid]);
                const perPerson =
                  checked && selectedEqualIds.length > 0 && totalPaisa > 0
                    ? Math.floor(totalPaisa / selectedEqualIds.length)
                    : 0;
                return (
                  <label
                    key={uid}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0]/70 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <span className="flex items-center gap-2.5 text-[#172B4D] dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setEqualSelected((prev) => ({
                            ...prev,
                            [uid]: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#087F75] focus:ring-[#087F75]"
                      />
                      {m.name}
                    </span>
                    <span className="text-xs font-medium text-[#64748B]">
                      {checked ? formatPaisa(perPerson) : 'Rs. 0.00'}
                    </span>
                  </label>
                );
              })}
              {selectedEqualIds.length === 0 && (
                <p className="text-xs text-[#D95D48]">
                  Select at least one member.
                </p>
              )}
            </div>
          )}

          {splitType === 'custom' && (
            <div className="space-y-2">
              {members.map((m) => {
                const uid = String(m.userId);
                return (
                  <div
                    key={uid}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0]/70 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <span className="truncate font-medium text-[#172B4D] dark:text-slate-200">
                      {m.name}
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={customSharesRs[uid] ?? '0'}
                      onChange={(e) =>
                        setCustomSharesRs((prev) => ({
                          ...prev,
                          [uid]: e.target.value,
                        }))
                      }
                      className="w-32 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-right text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                );
              })}
              <div
                className={`mt-2 flex justify-between text-xs font-semibold ${
                  remainingCustomPaisa === 0 && totalPaisa > 0
                    ? 'text-[#159B78]'
                    : 'text-[#D95D48] dark:text-[#E88775]'
                }`}
              >
                <span>Remaining to assign:</span>
                <span>{formatPaisa(remainingCustomPaisa)}</span>
              </div>
            </div>
          )}

          {splitType === 'percentage' && (
            <div className="space-y-2">
              {members.map((m) => {
                const uid = String(m.userId);
                const pct = Number(percentages[uid] || 0);
                const approxPaisa =
                  totalPaisa > 0 ? Math.round((totalPaisa * pct) / 100) : 0;
                return (
                  <div
                    key={uid}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0]/70 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <span className="truncate font-medium text-[#172B4D] dark:text-slate-200">
                      {m.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#64748B]">
                        ({formatPaisa(approxPaisa)})
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={percentages[uid] ?? '0'}
                        onChange={(e) =>
                          setPercentages((prev) => ({
                            ...prev,
                            [uid]: e.target.value,
                          }))
                        }
                        className="w-24 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-right text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                      <span className="text-xs text-[#64748B]">%</span>
                    </div>
                  </div>
                );
              })}
              <div
                className={`mt-2 flex justify-between text-xs font-semibold ${
                  Math.abs(percentageSum - 100) < 1e-4
                    ? 'text-[#159B78]'
                    : 'text-[#D95D48] dark:text-[#E88775]'
                }`}
              >
                <span>Total Percentage (must equal 100%):</span>
                <span>{percentageSum.toFixed(1)}%</span>
              </div>
            </div>
          )}
        </div>

        <Input
          label="Note (optional)"
          placeholder="Any extra details..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!canSubmit} loading={submitting}>
            {expenseToEdit ? 'Save Changes' : 'Add Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
