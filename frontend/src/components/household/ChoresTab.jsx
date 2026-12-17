import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Modal from '../ui/Modal';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard, SkeletonHandoff } from '../ui/Loader';

export default function ChoresTab({
  householdId,
  members,
  myRole,
  currentUserId,
}) {
  const [chores, setChores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [frequencyDays, setFrequencyDays] = useState('7');
  const [dueDate, setDueDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [submitting, setSubmitting] = useState(false);
  const [completingId, setCompletingId] = useState(null);

  const fetchChores = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/households/${householdId}/chores`);
      setChores(res.data.data.chores || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load chores'));
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    fetchChores();
  }, [fetchChores]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await api.post(`/households/${householdId}/chores`, {
        title: title.trim(),
        frequencyDays: Number(frequencyDays) || 7,
        dueDate,
        rotationOrder: members.map((m) => String(m.userId)),
      });
      toast.success('Chore added to rotation');
      setTitle('');
      setModalOpen(false);
      fetchChores();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create chore'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (choreId) => {
    setCompletingId(choreId);
    try {
      const res = await api.patch(
        `/households/${householdId}/chores/${choreId}/complete`
      );
      const nextName = res.data.data.chore?.assignedTo?.name || 'next member';
      toast.success(`Completed! Rotated to ${nextName}`);
      fetchChores();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not complete chore'));
    } finally {
      setCompletingId(null);
    }
  };

  const handleDelete = async (choreId) => {
    try {
      await api.delete(`/households/${householdId}/chores/${choreId}`);
      toast.success('Chore deleted');
      fetchChores();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete chore'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#172B4D] dark:text-white">
            Chores Rota ({chores.length})
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Tick off tasks when done — assignment automatically rotates to the next roommate.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Chore
        </Button>
      </div>

      <SkeletonHandoff
        loading={loading}
        skeleton={
          <div className="space-y-3">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </div>
        }
      >
        {chores.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No chores set up yet"
          description="Create weekly rotating chores like trash, kitchen cleanup, or bathroom duty."
          action={<Button onClick={() => setModalOpen(true)}>Add Chore</Button>}
        />
      ) : (
        <div className="space-y-3">
          {chores.map((c, idx) => {
            const isAssignedToMe =
              String(c.assignedTo?._id || c.assignedTo) === String(currentUserId);
            const canDelete =
              myRole === 'admin' ||
              String(c.createdBy) === String(currentUserId);

            return (
              <Card
                key={c._id}
                style={{ '--stagger-i': Math.min(idx, 10) }}
                className="stagger-item flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-semibold text-[#172B4D] dark:text-white">
                      {c.title}
                    </h4>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        isAssignedToMe
                          ? 'bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]'
                          : 'bg-[#EEF4F8] text-[#526783] dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      Up next: {c.assignedTo?.name || 'Unassigned'}
                      {isAssignedToMe ? ' (You)' : ''}
                    </span>
                  </div>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <RotateCw className="h-3.5 w-3.5" />
                      Every {c.frequencyDays} days
                    </span>
                    <span>·</span>
                    <span>Due: {new Date(c.dueDate).toLocaleDateString()}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    loading={completingId === c._id}
                    onClick={() => handleComplete(c._id)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Complete & Rotate
                  </Button>
                  {canDelete && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Delete chore"
                      className="text-[#D95D48]"
                      onClick={() => handleDelete(c._id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      </SkeletonHandoff>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Rotating Chore"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Chore Title"
            placeholder="e.g., Take out trash"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Repeat Every (days)"
              type="number"
              min="1"
              max="90"
              value={frequencyDays}
              onChange={(e) => setFrequencyDays(e.target.value)}
            />
            <Input
              label="First Due Date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Chore
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
