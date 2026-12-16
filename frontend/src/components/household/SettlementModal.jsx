import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { paisaToRupees, rupeesToPaisa } from '../../utils/money';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';

export default function SettlementModal({
  isOpen,
  onClose,
  householdId,
  members,
  prefill = null,
  onSaved,
}) {
  const [fromUser, setFromUser] = useState('');
  const [toUser, setToUser] = useState('');
  const [amountRs, setAmountRs] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (prefill) {
      setFromUser(String(prefill.fromUser || ''));
      setToUser(String(prefill.toUser || ''));
      setAmountRs(prefill.amount ? paisaToRupees(prefill.amount) : '');
      setNote(prefill.note || 'Settling up');
    } else {
      setFromUser(String(members[0]?.userId || ''));
      setToUser(String(members[1]?.userId || members[0]?.userId || ''));
      setAmountRs('');
      setNote('');
    }
    setDate(new Date().toISOString().split('T')[0]);
  }, [isOpen, prefill, members]);

  const paisa = rupeesToPaisa(amountRs);
  const canSubmit =
    Boolean(fromUser) &&
    Boolean(toUser) &&
    fromUser !== toUser &&
    paisa > 0 &&
    !submitting;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    try {
      await api.post(`/households/${householdId}/settlements`, {
        fromUser,
        toUser,
        amount: paisa,
        note: note.trim(),
        date,
      });
      toast.success('Settlement recorded');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not record settlement'));
    } finally {
      setSubmitting(false);
    }
  };

  const selectClass =
    'w-full rounded-xl border border-[#E2E8F0] bg-white/95 px-3.5 py-2.5 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record Settlement">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#172B4D] dark:text-slate-300">
              From (Payer)
            </label>
            <select
              value={fromUser}
              onChange={(e) => setFromUser(e.target.value)}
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
              To (Recipient)
            </label>
            <select
              value={toUser}
              onChange={(e) => setToUser(e.target.value)}
              className={selectClass}
            >
              {members.map((m) => (
                <option key={m.userId} value={String(m.userId)}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {fromUser && toUser && fromUser === toUser && (
          <p className="text-xs text-[#D95D48] dark:text-[#E88775]">
            Payer and recipient must be different members.
          </p>
        )}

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
          <Input
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>

        <Input
          label="Note (optional)"
          placeholder="Bank transfer / Cash"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!canSubmit} loading={submitting}>
            Record Settlement
          </Button>
        </div>
      </form>
    </Modal>
  );
}
