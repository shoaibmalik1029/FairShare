import { useEffect, useState, useCallback } from 'react';
import { ArrowRight, BellRing, CheckCircle2, HandCoins, Scale } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { formatPaisa, formatSignedPaisa } from '../../utils/money';
import { triggerConfetti } from '../../utils/confetti';
import Card from '../ui/Card';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard } from '../ui/Loader';
import SettlementModal from './SettlementModal';

export default function BalancesTab({ householdId, members, currentUserId }) {
  const [data, setData] = useState({ balances: [], simplifiedDebts: [] });
  const [loading, setLoading] = useState(true);
  const [settlePrefill, setSettlePrefill] = useState(null);
  const [nudgingKey, setNudgingKey] = useState(null);

  const handleNudge = async (debt, key) => {
    setNudgingKey(key);
    try {
      await api.post(`/households/${householdId}/balances/nudge`, {
        toUserId: debt.from.userId,
        amount: debt.amount,
      });
      toast.success(`Payment reminder sent to ${debt.from.name}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not send reminder'));
    } finally {
      setNudgingKey(null);
    }
  };

  const fetchBalances = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/households/${householdId}/balances`);
      setData(res.data.data || { balances: [], simplifiedDebts: [] });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to compute balances'));
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    fetchBalances();
  }, [fetchBalances]);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="mb-3 text-lg font-semibold text-[#172B4D] dark:text-white">
          Member Net Balances
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.balances.map((b) => {
            const isOwed = b.net > 0;
            const owes = b.net < 0;
            const isMe = String(b.userId) === String(currentUserId);
            return (
              <Card
                key={b.userId}
                className={
                  isOwed
                    ? 'border-[#CDEEE4] bg-[#EAF8F4]/70 dark:border-[#087F75]/35 dark:bg-[#087F75]/15'
                    : owes
                    ? 'border-[#E88775]/40 bg-[#FDF2F0]/70 dark:border-[#E88775]/30 dark:bg-rose-950/20'
                    : ''
                }
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${
                        isOwed
                          ? 'bg-[#DDF4EE] text-[#087F75]'
                          : owes
                          ? 'bg-[#FCE3DE] text-[#C94F3B]'
                          : 'bg-slate-200 text-[#526783]'
                      }`}
                    >
                      {b.name.charAt(0).toUpperCase()}
                    </div>
                    <p className="text-sm font-semibold text-[#172B4D] dark:text-slate-200">
                      {b.name} {isMe ? '(You)' : ''}
                    </p>
                  </div>
                </div>
                <p
                  className={`mt-3 text-2xl font-bold tabular-nums ${
                    isOwed
                      ? 'text-[#159B78]'
                      : owes
                      ? 'text-[#D95D48] dark:text-[#E88775]'
                      : 'text-[#172B4D] dark:text-slate-200'
                  }`}
                >
                  {formatSignedPaisa(b.net)}
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                  {isOwed
                    ? 'Is owed by household'
                    : owes
                    ? 'Owes household'
                    : 'All settled up'}
                </p>
              </Card>
            );
          })}
        </div>
      </div>

      <div>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-[#172B4D] dark:text-white">
          <Scale className="h-5 w-5 text-[#087F75] dark:text-[#2BB896]" />
          Who Owes Whom (Simplified Debts)
        </h2>

        {data.simplifiedDebts.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Everyone is settled up!"
            description="No pending payments between household members."
          />
        ) : (
          <div className="space-y-3">
            {data.simplifiedDebts.map((debt, idx) => (
              <Card
                key={`${debt.from.userId}-${debt.to.userId}-${idx}`}
                className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex flex-wrap items-center gap-2.5 text-sm">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FDF2F0] text-xs font-bold text-[#D95D48]">
                    {debt.from.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="font-semibold text-[#D95D48] dark:text-[#E88775]">
                    {debt.from.name}
                  </span>
                  <span className="text-[#64748B]">owes</span>
                  <ArrowRight className="h-4 w-4 text-[#64748B]" />
                  <span className="font-semibold text-[#159B78]">
                    {debt.to.name}
                  </span>
                  <span className="rounded-xl bg-[#DDF4EE] px-3 py-1 font-bold tabular-nums text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]">
                    {formatPaisa(debt.amount)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {String(debt.from.userId) !== String(currentUserId) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="rounded-full px-3.5"
                      loading={nudgingKey === `${debt.from.userId}-${debt.to.userId}-${idx}`}
                      onClick={() =>
                        handleNudge(debt, `${debt.from.userId}-${debt.to.userId}-${idx}`)
                      }
                    >
                      <BellRing className="h-3.5 w-3.5" />
                      Nudge
                    </Button>
                  )}
                  <Button
                    size="sm"
                    className="rounded-full px-4"
                    onClick={() =>
                      setSettlePrefill({
                        fromUser: debt.from.userId,
                        toUser: debt.to.userId,
                        amount: debt.amount,
                      })
                    }
                  >
                    <HandCoins className="h-4 w-4" />
                    Settle Up
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <SettlementModal
        isOpen={Boolean(settlePrefill)}
        onClose={() => setSettlePrefill(null)}
        householdId={householdId}
        members={members}
        prefill={settlePrefill}
        onSaved={async () => {
          const res = await api.get(`/households/${householdId}/balances`);
          const next = res.data.data || { balances: [], simplifiedDebts: [] };
          setData(next);
          if ((next.simplifiedDebts || []).length === 0) {
            triggerConfetti();
          }
        }}
      />
    </div>
  );
}
