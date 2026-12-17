import { useEffect, useState, useCallback } from 'react';
import { History, Minus, Pencil, Plus, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import Card from '../ui/Card';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard } from '../ui/Loader';

function getActionBadge(action = '') {
  if (action.includes('EXPENSE_ADDED')) {
    return {
      icon: Plus,
      cls: 'bg-[#DDF4EE] text-[#159B78] dark:bg-[#087F75]/25 dark:text-[#2BB896]',
    };
  }
  if (action.includes('SETTLEMENT')) {
    return {
      icon: Minus,
      cls: 'bg-[#FEF0DF] text-[#D97706] dark:bg-amber-950/50 dark:text-amber-400',
    };
  }
  if (action.includes('MEMBER') || action.includes('JOIN')) {
    return {
      icon: Users,
      cls: 'bg-[#E2EEFD] text-[#3B82F6] dark:bg-blue-950/50 dark:text-blue-400',
    };
  }
  return {
    icon: Pencil,
    cls: 'bg-slate-100 text-[#526783] dark:bg-slate-800 dark:text-slate-300',
  };
}

export default function ActivityTab({ householdId }) {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const fetchActivity = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/households/${householdId}/activity`, {
        params: { page, limit: 15 },
      });
      setLogs(res.data.data.logs || []);
      setPagination(
        res.data.data.pagination || { page: 1, totalPages: 1, total: 0 }
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load activity log'));
    } finally {
      setLoading(false);
    }
  }, [householdId, page]);

  useEffect(() => {
    fetchActivity();
  }, [fetchActivity]);

  if (loading) {
    return <SkeletonCard lines={6} />;
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-[#172B4D] dark:text-white">
          <History className="h-5 w-5 text-[#087F75] dark:text-[#2BB896]" />
          Activity Log ({pagination.total})
        </h2>
      </div>

      {logs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No activity yet"
          description="Household actions will appear here chronologically."
        />
      ) : (
        <>
          <ul className="divide-y divide-[#E2E8F0]/80 dark:divide-slate-800">
            {logs.map((log, idx) => {
              const { icon: Icon, cls } = getActionBadge(log.action);
              return (
                <li
                  key={log._id}
                  style={{ '--stagger-i': Math.min(idx, 10) }}
                  className="stagger-item flex flex-col justify-between gap-2 py-3 text-sm sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${cls}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-medium text-[#172B4D] dark:text-slate-200">
                        {log.message}
                      </p>
                      <span className="text-[11px] text-[#64748B]">
                        {log.action}
                      </span>
                      {log.changes?.before && log.changes?.after && (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {Object.keys(log.changes.after).map((field) => (
                            <span
                              key={field}
                              className="rounded-md bg-[#EEF4F8] px-2 py-0.5 text-[11px] text-[#526783] dark:bg-slate-800 dark:text-slate-300"
                            >
                              {field}:{' '}
                              <span className="line-through opacity-70">
                                {String(log.changes.before[field])}
                              </span>{' '}
                              → <strong>{String(log.changes.after[field])}</strong>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 pl-11 text-xs text-[#64748B] sm:pl-0">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </li>
              );
            })}
          </ul>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-[#64748B]">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
