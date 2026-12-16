import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Download,
  Pencil,
  Trash2,
  Receipt,
  Search,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { CATEGORY_COLORS, EXPENSE_CATEGORIES } from '../../utils/constants';
import { formatPaisa } from '../../utils/money';
import Card from '../ui/Card';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import ConfirmDialog from '../ui/ConfirmDialog';
import { SkeletonCard } from '../ui/Loader';
import ExpenseFormModal from './ExpenseFormModal';

export default function ExpensesTab({
  householdId,
  members,
  myRole,
  currentUserId,
}) {
  const [expenses, setExpenses] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [member, setMember] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (category) params.category = category;
      if (member) params.member = member;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await api.get(`/households/${householdId}/expenses`, {
        params,
      });
      setExpenses(res.data.data.expenses || []);
      setPagination(
        res.data.data.pagination || { page: 1, totalPages: 1, total: 0 }
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load expenses'));
    } finally {
      setLoading(false);
    }
  }, [householdId, page, search, category, member, startDate, endDate]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const res = await api.get(`/households/${householdId}/export/csv`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `household-${householdId}-expenses.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to export CSV'));
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(
        `/households/${householdId}/expenses/${deleteTarget._id}`
      );
      toast.success('Expense deleted');
      setDeleteTarget(null);
      fetchExpenses();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete expense'));
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('');
    setMember('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const selectClass =
    'rounded-xl border border-[#E2E8F0] bg-white/95 px-3 py-2 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#172B4D] dark:text-white">
            Expenses ({pagination.total})
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            All amounts stored in exact paisa and split cleanly across roommates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={handleExportCsv}
            loading={exporting}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            onClick={() => {
              setEditingExpense(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search by title..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#E2E8F0] bg-white/95 py-2 pl-9 pr-3 text-sm text-[#172B4D] placeholder-[#64748B]/70 focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className={selectClass}
          >
            <option value="">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={member}
            onChange={(e) => {
              setMember(e.target.value);
              setPage(1);
            }}
            className={selectClass}
          >
            <option value="">All Members</option>
            {members.map((m) => (
              <option key={m.userId} value={String(m.userId)}>
                {m.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            aria-label="Start date"
            className={selectClass}
          />

          <div className="flex gap-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              aria-label="End date"
              className={`w-full ${selectClass}`}
            />
            {(search || category || member || startDate || endDate) && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Clear
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Expense List */}
      {loading ? (
        <div className="space-y-3">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      ) : expenses.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No expenses found"
          description="Try adjusting your filters or add a new shared expense."
          action={
            <Button
              onClick={() => {
                setEditingExpense(null);
                setFormOpen(true);
              }}
            >
              Add Expense
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {expenses.map((exp) => {
            const creatorId = String(exp.createdBy?._id || exp.createdBy);
            const canModify =
              myRole === 'admin' || creatorId === String(currentUserId);
            const dotColor = CATEGORY_COLORS[exp.category] || '#64748B';

            return (
              <Card
                key={exp._id}
                className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <span
                    className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-[#172B4D] dark:text-white">
                        {exp.title}
                      </h4>
                      <span className="rounded-full bg-[#DDF4EE] px-2.5 py-0.5 text-xs font-medium text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]">
                        {exp.category}
                      </span>
                      <span className="rounded-full border border-[#E2E8F0] bg-[#EEF4F8]/70 px-2 py-0.5 text-xs capitalize text-[#526783] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {exp.splitType}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      Paid by <strong className="text-[#172B4D] dark:text-slate-200">{exp.paidBy?.name || 'Unknown'}</strong> on{' '}
                      {new Date(exp.date).toLocaleDateString()}
                      {exp.note ? ` · ${exp.note}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <span className="text-lg font-bold tabular-nums text-[#172B4D] dark:text-white">
                    {formatPaisa(exp.amount)}
                  </span>
                  {canModify && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Edit expense"
                        onClick={() => {
                          setEditingExpense(exp);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Delete expense"
                        className="text-[#D95D48] hover:bg-[#E88775]/15 dark:text-[#E88775]"
                        onClick={() => setDeleteTarget(exp)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-[#64748B] dark:text-slate-400">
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
        </div>
      )}

      <ExpenseFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        householdId={householdId}
        members={members}
        currentUserId={currentUserId}
        expenseToEdit={editingExpense}
        onSaved={fetchExpenses}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Expense"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? Balances will be recalculated automatically.`}
        confirmText="Delete"
      />
    </div>
  );
}
