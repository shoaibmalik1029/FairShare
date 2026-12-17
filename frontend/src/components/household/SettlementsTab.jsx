import { useEffect, useState, useCallback } from 'react';
import { Plus, HandCoins, ArrowRight, Check, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { formatPaisa } from '../../utils/money';
import { triggerConfetti } from '../../utils/confetti';
import Card from '../ui/Card';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard, SkeletonHandoff } from '../ui/Loader';
import CheckmarkDraw from '../ui/CheckmarkDraw';
import MemberHoverCard from '../ui/MemberHoverCard';
import SettlementModal from './SettlementModal';

const STATUS_BADGES = {
  pending: {
    label: 'Pending confirmation',
    className:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  confirmed: {
    label: 'Confirmed',
    className:
      'bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]',
  },
  rejected: {
    label: 'Rejected',
    className:
      'bg-[#E88775]/20 text-[#B94635] dark:bg-red-950/50 dark:text-[#E88775]',
  },
};

export default function SettlementsTab({
  householdId,
  members,
  currentUserId,
  myRole,
}) {
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [actingId, setActingId] = useState(null);

  const fetchSettlements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/households/${householdId}/settlements`);
      setSettlements(res.data.data.settlements || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load settlements'));
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    fetchSettlements();
  }, [fetchSettlements]);

  const handleConfirm = async (settlementId) => {
    setActingId(settlementId);
    try {
      await api.patch(
        `/households/${householdId}/settlements/${settlementId}/confirm`
      );
      triggerConfetti();
      toast.success('Settlement confirmed');
      fetchSettlements();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not confirm settlement'));
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (settlementId) => {
    setActingId(settlementId);
    try {
      await api.patch(
        `/households/${householdId}/settlements/${settlementId}/reject`
      );
      toast.success('Settlement rejected');
      fetchSettlements();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not reject settlement'));
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#172B4D] dark:text-white">
            Settlements ({settlements.length})
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Balances update as soon as the receiver confirms the payment.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Record Settlement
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
        {settlements.length === 0 ? (
        <EmptyState
          icon={HandCoins}
          title="No settlements recorded yet"
          description="Record a payment when a roommate settles part or all of their balance."
          action={
            <Button onClick={() => setModalOpen(true)}>Record Settlement</Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {settlements.map((s, idx) => {
            const status = s.status || 'confirmed';
            const badge = STATUS_BADGES[status] || STATUS_BADGES.confirmed;
            const toUserId = String(s.toUser?._id || s.toUser);
            const fromUserId = String(s.fromUser?._id || s.fromUser);
            const fromMember = members.find((m) => String(m.userId) === fromUserId) || s.fromUser;
            const toMember = members.find((m) => String(m.userId) === toUserId) || s.toUser;
            const canAct =
              status === 'pending' &&
              (toUserId === String(currentUserId) || myRole === 'admin');

            return (
              <Card
                key={s._id}
                style={{ '--stagger-i': Math.min(idx, 10) }}
                className="stagger-item flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]">
                    <HandCoins className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <MemberHoverCard member={fromMember}>
                        <span className="font-semibold text-[#172B4D] dark:text-white">
                          {s.fromUser?.name || 'Member'}
                        </span>
                      </MemberHoverCard>
                      <span className="text-[#64748B]">paid</span>
                      <ArrowRight className="h-4 w-4 text-[#64748B]" />
                      <MemberHoverCard member={toMember}>
                        <span className="font-semibold text-[#172B4D] dark:text-white">
                          {s.toUser?.name || 'Member'}
                        </span>
                      </MemberHoverCard>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badge.className}`}
                      >
                        {status === 'confirmed' && <CheckmarkDraw size={12} />}
                        {badge.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                      {new Date(s.date).toLocaleDateString()}
                      {s.note ? ` · ${s.note}` : ''}
                      {s.rejectedReason ? ` · Reason: ${s.rejectedReason}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`text-lg font-bold tabular-nums ${
                      status === 'rejected'
                        ? 'text-[#64748B] line-through'
                        : 'text-[#159B78]'
                    }`}
                  >
                    {formatPaisa(s.amount)}
                  </span>

                  {canAct && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        loading={actingId === s._id}
                        onClick={() => handleConfirm(s._id)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Confirm
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={actingId === s._id}
                        onClick={() => handleReject(s._id)}
                        className="text-[#D95D48] hover:border-[#D95D48]"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      </SkeletonHandoff>

      <SettlementModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        householdId={householdId}
        members={members}
        onSaved={fetchSettlements}
      />
    </div>
  );
}
