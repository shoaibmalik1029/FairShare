import { useEffect, useMemo, useState } from 'react';
import { ImagePlus, Sparkles, ScanText, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { EXPENSE_CATEGORIES } from '../../utils/constants';
import { parseNaturalLanguageExpense } from '../../utils/nlExpenseParser';
import { formatPaisa, paisaToRupees, rupeesToPaisa } from '../../utils/money';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';
import SelectDropdown from '../ui/SelectDropdown';

export default function ExpenseFormModal({
  isOpen,
  onClose,
  householdId,
  members,
  currentUserId,
  expenseToEdit = null,
  customCategories = [],
  prefill = null,
  onSaved,
}) {
  const [nlInput, setNlInput] = useState('');
  const [title, setTitle] = useState('');
  const [amountRs, setAmountRs] = useState('');
  const [currency, setCurrency] = useState('PKR');
  const [ratesToPkr, setRatesToPkr] = useState({
    PKR: 1,
    USD: 278,
    SAR: 74.1,
    EUR: 302,
    GBP: 355,
    AED: 75.7,
  });
  const [category, setCategory] = useState('Groceries');
  const [paidBy, setPaidBy] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [splitType, setSplitType] = useState('equal');

  const [equalSelected, setEqualSelected] = useState({});
  const [customSharesRs, setCustomSharesRs] = useState({});
  const [percentages, setPercentages] = useState({});
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [scanningOcr, setScanningOcr] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [shake, setShake] = useState(false);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 400);
  };

  const allCategories = useMemo(() => {
    const names = [...EXPENSE_CATEGORIES];
    for (const c of customCategories || []) {
      if (c?.name && !names.includes(c.name)) names.push(c.name);
    }
    return names;
  }, [customCategories]);

  useEffect(() => {
    if (!isOpen) return;
    api
      .get('/exchange-rates')
      .then((res) => {
        if (res.data?.data?.ratesToPkr) {
          setRatesToPkr(res.data.data.ratesToPkr);
        }
      })
      .catch(() => {});
  }, [isOpen]);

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
      const expCurrency = expenseToEdit.currency || 'PKR';
      setCurrency(expCurrency);
      if (expCurrency !== 'PKR' && expenseToEdit.originalAmount) {
        setAmountRs(String(expenseToEdit.originalAmount));
      } else {
        setAmountRs(paisaToRupees(expenseToEdit.amount));
      }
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
      setNlInput('');
      setTitle(prefill?.title || '');
      setAmountRs(prefill?.amountRs || '');
      setCurrency('PKR');
      setCategory(prefill?.category || 'Groceries');
      setPaidBy(String(currentUserId || allIds[0] || ''));
      setDate(new Date().toISOString().split('T')[0]);
      setNote(prefill?.note || '');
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
    setReceiptFile(null);
    setReceiptPreview('');
  }, [isOpen, expenseToEdit, members, currentUserId, prefill]);

  useEffect(() => {
    return () => {
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    };
  }, [receiptPreview]);

  const handleReceiptSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Receipt image must be 2 MB or smaller');
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Only image files are supported');
      return;
    }
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const exchangeRate = Number(ratesToPkr[currency] || 1);
  const rawInputNum = Number(amountRs) || 0;
  const totalPaisa =
    currency === 'PKR'
      ? rupeesToPaisa(amountRs)
      : Math.round(rawInputNum * exchangeRate * 100);

  const handleParseNl = () => {
    const parsed = parseNaturalLanguageExpense(nlInput, members, allCategories);
    if (!parsed) return;
    if (parsed.title) setTitle(parsed.title);
    if (parsed.amount) setAmountRs(parsed.amount);
    if (parsed.currency) setCurrency(parsed.currency);
    if (parsed.category) setCategory(parsed.category);
    if (parsed.participantIds.length > 0) {
      setSplitType('equal');
      const nextEq = {};
      members.forEach((m) => {
        const id = String(m.userId);
        nextEq[id] =
          parsed.participantIds.includes(id) || id === String(paidBy);
      });
      setEqualSelected(nextEq);
    }
    toast.success('Parsed expense details!');
  };

  const handleScanReceiptOcr = async () => {
    if (!receiptFile) return;
    setScanningOcr(true);
    try {
      const Tesseract = await import('tesseract.js');
      const { data } = await Tesseract.recognize(receiptFile, 'eng');
      const text = data?.text || '';
      const nums = Array.from(text.matchAll(/\b\d{2,6}(?:[.,]\d{2})?\b/g))
        .map((m) => parseFloat(m[0].replace(',', '.')))
        .filter((n) => Number.isFinite(n) && n > 0 && n < 1000000);
      if (nums.length > 0) {
        const maxAmount = Math.max(...nums);
        setAmountRs(maxAmount.toFixed(2));
        toast.success(`Detected amount: Rs. ${maxAmount.toFixed(2)}`);
      } else {
        toast.error('Could not detect a clear amount on receipt');
      }
      const dateMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
      if (dateMatch) {
        setDate(dateMatch[1]);
      }
    } catch {
      toast.error('Receipt OCR failed');
    } finally {
      setScanningOcr(false);
    }
  };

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
      currency,
      originalAmount: currency === 'PKR' ? null : rawInputNum,
      exchangeRate: currency === 'PKR' ? 1 : exchangeRate,
    };

    setSubmitting(true);
    try {
      let savedId = expenseToEdit?._id;
      if (expenseToEdit) {
        await api.put(
          `/households/${householdId}/expenses/${expenseToEdit._id}`,
          payload
        );
      } else {
        const res = await api.post(
          `/households/${householdId}/expenses`,
          payload
        );
        savedId = res.data?.data?.expense?._id;
      }

      if (receiptFile && savedId) {
        const formData = new FormData();
        formData.append('receipt', receiptFile);
        await api.post(
          `/households/${householdId}/expenses/${savedId}/receipt`,
          formData,
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
      }

      toast.success(expenseToEdit ? 'Expense updated' : 'Expense added');
      onSaved();
      onClose();
    } catch (err) {
      triggerShake();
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
      <form onSubmit={handleSubmit} className={`space-y-4 ${shake ? 'shake-error' : ''}`}>
        {!expenseToEdit && (
          <div className="rounded-xl border border-[#087F75]/25 bg-[#DDF4EE]/40 p-3 dark:border-[#087F75]/30 dark:bg-[#087F75]/10">
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#087F75] dark:text-[#2BB896]">
              <Sparkles className="h-3.5 w-3.5" />
              Quick Natural-Language Entry
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder='e.g., "Paid 1200 for pizza with Ali"'
                value={nlInput}
                onChange={(e) => setNlInput(e.target.value)}
                className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleParseNl}
                disabled={!nlInput.trim()}
              >
                Parse
              </Button>
            </div>
          </div>
        )}

        <Input
          label="Title"
          placeholder="e.g., Weekly Groceries"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#172B4D] dark:text-slate-300">
              Currency
            </label>
            <SelectDropdown
              ariaLabel="Currency"
              value={currency}
              onChange={(val) => setCurrency(val)}
              options={Object.keys(ratesToPkr).map((cur) => ({
                value: cur,
                label: cur,
              }))}
            />
          </div>
          <div>
            <Input
              label={`Amount (${currency})`}
              type="number"
              step="0.01"
              min="0.01"
              placeholder="1200.00"
              value={amountRs}
              onChange={(e) => setAmountRs(e.target.value)}
              required
            />
            {currency !== 'PKR' && totalPaisa > 0 && (
              <p className="mt-1 text-[11px] font-medium text-[#087F75] dark:text-[#2BB896]">
                ≈ {formatPaisa(totalPaisa)} (1 {currency} = {exchangeRate} PKR)
              </p>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#172B4D] dark:text-slate-300">
              Category
            </label>
            <SelectDropdown
              ariaLabel="Category"
              value={category}
              onChange={(val) => setCategory(val)}
              options={allCategories.map((cat) => ({
                value: cat,
                label: cat,
              }))}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#172B4D] dark:text-slate-300">
              Paid By
            </label>
            <SelectDropdown
              ariaLabel="Paid By"
              value={paidBy}
              onChange={(val) => setPaidBy(val)}
              options={members.map((m) => ({
                value: String(m.userId),
                label: m.name,
              }))}
            />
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
            <div className="relative grid grid-cols-3 rounded-xl bg-white/90 p-1 shadow-sm dark:bg-slate-800">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-1 left-1 w-[calc(33.333%-0.25rem)] rounded-lg bg-[#DDF4EE] transition-transform duration-200 ease-out dark:bg-[#087F75]/30"
                style={{
                  transform: `translateX(${
                    ['equal', 'custom', 'percentage'].indexOf(splitType) * 100
                  }%)`,
                }}
              />
              {['equal', 'custom', 'percentage'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSplitType(mode)}
                  className={`relative z-10 rounded-lg px-3 py-1 text-center text-xs font-medium capitalize transition ${
                    splitType === mode
                      ? 'font-semibold text-[#087F75] dark:text-[#2BB896]'
                      : 'text-[#64748B] hover:text-[#172B4D] dark:text-slate-400'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Split Preview Bar */}
          {members.length > 0 && (() => {
            const palette = ['#087F75', '#4D9BF5', '#F5B749', '#917BF2', '#F2915B', '#3BB4C1'];
            const slices = members
              .map((m, idx) => {
                const uid = String(m.userId);
                let weight = 0;
                if (splitType === 'equal') {
                  weight = equalSelected[uid] ? 1 : 0;
                } else if (splitType === 'custom') {
                  weight = Math.max(0, rupeesToPaisa(customSharesRs[uid] || 0));
                } else {
                  weight = Math.max(0, Number(percentages[uid] || 0));
                }
                return { uid, name: m.name.split(' ')[0], weight, color: palette[idx % palette.length] };
              })
              .filter((s) => s.weight > 0);
            const totalW = slices.reduce((sum, s) => sum + s.weight, 0);
            if (totalW <= 0) return null;
            return (
              <div className="mb-3 space-y-1.5">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  {slices.map((s) => (
                    <div
                      key={s.uid}
                      title={`${s.name}: ${((s.weight / totalW) * 100).toFixed(0)}%`}
                      style={{
                        width: `${(s.weight / totalW) * 100}%`,
                        backgroundColor: s.color,
                      }}
                      className="h-full transition-all duration-200"
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {slices.map((s) => (
                    <span
                      key={s.uid}
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-[#526783] dark:text-slate-400"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      {s.name} ({Math.round((s.weight / totalW) * 100)}%)
                    </span>
                  ))}
                </div>
              </div>
            );
          })()}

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

        {/* Optional Receipt Image Upload */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#172B4D] dark:text-slate-300">
            Receipt Photo (optional, max 2 MB)
          </label>
          {receiptPreview ? (
            <div className="relative inline-flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#EEF4F8]/60 p-2 dark:border-slate-700 dark:bg-slate-800/60">
              <img
                src={receiptPreview}
                alt="Receipt preview"
                className="h-14 w-14 rounded-lg object-cover"
              />
              <span className="max-w-[160px] truncate text-xs text-[#526783] dark:text-slate-300">
                {receiptFile?.name}
              </span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={scanningOcr}
                onClick={handleScanReceiptOcr}
              >
                <ScanText className="h-3.5 w-3.5" />
                Scan OCR
              </Button>
              <button
                type="button"
                onClick={() => {
                  setReceiptFile(null);
                  setReceiptPreview('');
                }}
                aria-label="Remove selected receipt"
                className="rounded-lg p-1 text-[#64748B] hover:bg-white dark:hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#CBD5E1] px-3.5 py-2 text-xs font-medium text-[#526783] transition hover:border-[#087F75] hover:text-[#087F75] dark:border-slate-700 dark:text-slate-300">
              <ImagePlus className="h-4 w-4" />
              <span>
                {expenseToEdit?.receipt?.fileId
                  ? 'Replace existing receipt'
                  : 'Attach receipt image'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleReceiptSelect}
                className="hidden"
              />
            </label>
          )}
        </div>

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
