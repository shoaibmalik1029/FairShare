import { useEffect, useState, useCallback } from 'react';
import { Plus, HandCoins, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { formatPaisa } from '../../utils/money';
import Card from '../ui/Card';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard } from '../ui/Loader';
import SettlementModal from './SettlementModal';

export default function SettlementsTab({ householdId, members }) {
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#172B4D] dark:text-white">
            Settlements ({settlements.length})
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Payments recorded here immediately recalculate live balances.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Record Settlement
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      ) : settlements.length === 0 ? (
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
          {settlements.map((s) => (
            <Card
              key={s._id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]">
                  <HandCoins className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold text-[#172B4D] dark:text-white">
                      {s.fromUser?.name || 'Member'}
                    </span>
                    <span className="text-[#64748B]">paid</span>
                    <ArrowRight className="h-4 w-4 text-[#64748B]" />
                    <span className="font-semibold text-[#172B4D] dark:text-white">
                      {s.toUser?.name || 'Member'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                    {new Date(s.date).toLocaleDateString()}
                    {s.note ? ` · ${s.note}` : ''}
                  </p>
                </div>
              </div>
              <span className="text-lg font-bold tabular-nums text-[#159B78]">
                {formatPaisa(s.amount)}
              </span>
            </Card>
          ))}
        </div>
      )}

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
