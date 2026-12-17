import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Download,
  Pencil,
  Trash2,
  Receipt,
  Search,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  Flag,
  CheckCircle2,
  Bookmark,
  X,
  RotateCcw,
  FileJson,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { CATEGORY_COLORS, EXPENSE_CATEGORIES } from '../../utils/constants';
import { formatPaisa } from '../../utils/money';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import EmptyState from '../ui/EmptyState';
import ConfirmDialog from '../ui/ConfirmDialog';
import { SkeletonCard, SkeletonHandoff } from '../ui/Loader';
import SearchExpand from '../ui/SearchExpand';
import SelectDropdown from '../ui/SelectDropdown';
import SwipeableRow from '../ui/SwipeableRow';
import CollapsibleItem from '../ui/CollapsibleItem';
import MemberHoverCard from '../ui/MemberHoverCard';
import ExpenseFormModal from './ExpenseFormModal';

export default function ExpensesTab({
  householdId,
  members,
  myRole,
  currentUserId,
  customCategories = [],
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
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingJson, setExportingJson] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [collapsingIds, setCollapsingIds] = useState(() => new Set());
  const [pdfMonth, setPdfMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [receiptModal, setReceiptModal] = useState(null);
  const [receiptUrl, setReceiptUrl] = useState('');
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  // Saved filters state
  const [savedFilters, setSavedFilters] = useState([]);
  const [savingFilter, setSavingFilter] = useState(false);

  // Comments modal state
  const [commentsExpense, setCommentsExpense] = useState(null);
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const allCategories = [
    ...EXPENSE_CATEGORIES,
    ...(customCategories || [])
      .map((c) => c.name)
      .filter((name) => !EXPENSE_CATEGORIES.includes(name)),
  ];

  const getCategoryColor = (cat) => {
    const custom = (customCategories || []).find((c) => c.name === cat);
    return custom?.color || CATEGORY_COLORS[cat] || '#64748B';
  };

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (showTrash) params.includeDeleted = 'only';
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
  }, [householdId, page, showTrash, search, category, member, startDate, endDate]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const fetchSavedFilters = useCallback(async () => {
    try {
      const res = await api.get(`/households/${householdId}/saved-filters`);
      setSavedFilters(res.data.data.savedFilters || []);
    } catch {
      // Ignore
    }
  }, [householdId]);

  useEffect(() => {
    fetchSavedFilters();
  }, [fetchSavedFilters]);

  const handleSaveFilter = async () => {
    const name = window.prompt('Name this filter preset:');
    if (!name || !name.trim()) return;
    setSavingFilter(true);
    try {
      await api.post(`/households/${householdId}/saved-filters`, {
        name: name.trim(),
        filters: { search, category, member, startDate, endDate },
      });
      toast.success('Filter saved');
      fetchSavedFilters();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save filter'));
    } finally {
      setSavingFilter(false);
    }
  };

  const handleApplySavedFilter = (preset) => {
    const f = preset.filters || {};
    setSearch(f.search || '');
    setCategory(f.category || '');
    setMember(f.member || '');
    setStartDate(f.startDate || '');
    setEndDate(f.endDate || '');
    setPage(1);
  };

  const handleDeleteSavedFilter = async (filterId) => {
    try {
      await api.delete(`/households/${householdId}/saved-filters/${filterId}`);
      setSavedFilters((prev) => prev.filter((f) => f._id !== filterId));
    } catch {
      toast.error('Failed to delete saved filter');
    }
  };

  const handleOpenComments = async (exp) => {
    setCommentsExpense(exp);
    setNewComment('');
    setLoadingComments(true);
    try {
      const res = await api.get(
        `/households/${householdId}/expenses/${exp._id}/comments`
      );
      setComments(res.data.data.comments || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load comments'));
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !commentsExpense) return;
    setPostingComment(true);
    try {
      const res = await api.post(
        `/households/${householdId}/expenses/${commentsExpense._id}/comments`,
        { text: newComment.trim() }
      );
      setComments((prev) => [...prev, res.data.data.comment]);
      setNewComment('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not post comment'));
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!commentsExpense) return;
    try {
      await api.delete(
        `/households/${householdId}/expenses/${commentsExpense._id}/comments/${commentId}`
      );
      setComments((prev) => prev.filter((c) => c._id !== commentId));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete comment'));
    }
  };

  const handleDisputeExpense = async (exp) => {
    const reason = window.prompt('Why are you flagging this expense?');
    if (reason === null) return;
    try {
      await api.patch(
        `/households/${householdId}/expenses/${exp._id}/dispute`,
        { reason }
      );
      toast.success('Expense flagged for review');
      fetchExpenses();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not flag expense'));
    }
  };

  const handleResolveDispute = async (exp) => {
    try {
      await api.patch(
        `/households/${householdId}/expenses/${exp._id}/resolve-dispute`
      );
      toast.success('Dispute marked as resolved');
      fetchExpenses();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not resolve dispute'));
    }
  };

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

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const res = await api.get(`/households/${householdId}/export/pdf`, {
        params: { month: pdfMonth },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(
        new Blob([res.data], { type: 'application/pdf' })
      );
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `fairshare-${pdfMonth}-statement.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Monthly PDF downloaded');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to download PDF statement'));
    } finally {
      setExportingPdf(false);
    }
  };

  const handleOpenReceipt = async (exp) => {
    setReceiptModal(exp);
    setReceiptUrl('');
    setLoadingReceipt(true);
    try {
      const res = await api.get(
        `/households/${householdId}/expenses/${exp._id}/receipt`,
        { responseType: 'blob' }
      );
      const url = window.URL.createObjectURL(res.data);
      setReceiptUrl(url);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load receipt image'));
      setReceiptModal(null);
    } finally {
      setLoadingReceipt(false);
    }
  };

  const handleCloseReceipt = () => {
    if (receiptUrl) window.URL.revokeObjectURL(receiptUrl);
    setReceiptUrl('');
    setReceiptModal(null);
  };

  const handleDeleteReceipt = async () => {
    if (!receiptModal) return;
    try {
      await api.delete(
        `/households/${householdId}/expenses/${receiptModal._id}/receipt`
      );
      toast.success('Receipt removed');
      handleCloseReceipt();
      fetchExpenses();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to remove receipt'));
    }
  };

  const handleExportJson = async () => {
    setExportingJson(true);
    try {
      const res = await api.get(`/households/${householdId}/export/json`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(
        new Blob([res.data], { type: 'application/json' })
      );
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `fairshare-${householdId}-backup.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('JSON backup downloaded');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to export JSON'));
    } finally {
      setExportingJson(false);
    }
  };

  const handleRestore = async (expenseId) => {
    try {
      await api.patch(`/households/${householdId}/expenses/${expenseId}/restore`);
      toast.success('Expense restored');
      fetchExpenses();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not restore expense'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id;
    const targetTitle = deleteTarget.title;
    setDeleting(true);
    try {
      await api.delete(
        `/households/${householdId}/expenses/${targetId}`
      );
      setDeleteTarget(null);
      setCollapsingIds((prev) => new Set(prev).add(targetId));
      setTimeout(() => {
        setCollapsingIds((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
        fetchExpenses();
      }, 270);
      toast(
        (tObj) => (
          <div className="flex items-center gap-3 text-xs">
            <span>Deleted &ldquo;{targetTitle}&rdquo;</span>
            <button
              type="button"
              onClick={() => {
                toast.dismiss(tObj.id);
                handleRestore(targetId);
              }}
              className="font-bold text-[#087F75] underline"
            >
              Undo
            </button>
          </div>
        ),
        { duration: 6000 }
      );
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
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={pdfMonth}
            onChange={(e) => setPdfMonth(e.target.value)}
            aria-label="Statement month"
            className={selectClass}
          />
          <Button
            variant="secondary"
            onClick={handleExportPdf}
            loading={exportingPdf}
          >
            <FileText className="h-4 w-4" />
            Monthly PDF
          </Button>
          <Button
            variant="secondary"
            onClick={handleExportCsv}
            loading={exporting}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="secondary"
            onClick={handleExportJson}
            loading={exportingJson}
          >
            <FileJson className="h-4 w-4" />
            JSON
          </Button>
          <Button
            variant={showTrash ? 'primary' : 'secondary'}
            onClick={() => {
              setShowTrash((v) => !v);
              setPage(1);
            }}
          >
            <Trash2 className="h-4 w-4" />
            {showTrash ? 'Viewing Trash' : 'Trash'}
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
        <div className="flex flex-wrap items-center gap-3">
          <SearchExpand
            value={search}
            placeholder="Search by title..."
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
          />

          <SelectDropdown
            ariaLabel="Filter by category"
            value={category}
            onChange={(val) => {
              setCategory(val);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Categories' },
              ...allCategories.map((c) => ({
                value: c,
                label: c,
                color: getCategoryColor(c),
              })),
            ]}
            className="min-w-[165px] flex-1 sm:flex-initial"
          />

          <SelectDropdown
            ariaLabel="Filter by member"
            value={member}
            onChange={(val) => {
              setMember(val);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Members' },
              ...members.map((m) => ({
                value: String(m.userId),
                label: m.name,
              })),
            ]}
            className="min-w-[155px] flex-1 sm:flex-initial"
          />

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

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              aria-label="End date"
              className={selectClass}
            />
            {(search || category || member || startDate || endDate) && (
              <div className="flex gap-1">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleSaveFilter}
                  loading={savingFilter}
                  title="Save current filter"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="sm" onClick={resetFilters}>
                  Clear
                </Button>
              </div>
            )}
          </div>
        </div>

        {savedFilters.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E2E8F0]/70 pt-3 dark:border-slate-800">
            <span className="text-[11px] font-medium text-[#64748B]">
              Saved views:
            </span>
            {savedFilters.map((preset) => (
              <span
                key={preset._id}
                className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#EEF4F8] px-2.5 py-0.5 text-xs text-[#172B4D] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <button
                  type="button"
                  onClick={() => handleApplySavedFilter(preset)}
                  className="font-medium hover:text-[#087F75]"
                >
                  {preset.name}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSavedFilter(preset._id)}
                  aria-label="Delete saved filter"
                  className="text-[#64748B] hover:text-[#D95D48]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </Card>

      {/* Expense List */}
      <SkeletonHandoff
        loading={loading}
        skeleton={
          <div className="space-y-3">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </div>
        }
      >
        {expenses.length === 0 ? (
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
          {expenses.map((exp, idx) => {
            const creatorId = String(exp.createdBy?._id || exp.createdBy);
            const payerId = String(exp.paidBy?._id || exp.paidBy);
            const canModify =
              myRole === 'admin' || creatorId === String(currentUserId);
            const canResolve =
              myRole === 'admin' ||
              creatorId === String(currentUserId) ||
              payerId === String(currentUserId);
            const dotColor = getCategoryColor(exp.category);
            const payerMember = members.find(
              (m) => String(m.userId) === payerId
            ) || exp.paidBy;

            return (
              <div
                key={exp._id}
                style={{ '--stagger-i': Math.min(idx, 10) }}
                className="stagger-item"
              >
              <CollapsibleItem
                collapsing={collapsingIds.has(exp._id)}
              >
                <SwipeableRow
                  rightLabel="Comments"
                  onSwipeRight={() => handleOpenComments(exp)}
                  leftLabel="Delete"
                  onSwipeLeft={
                    canModify && !showTrash ? () => setDeleteTarget(exp) : undefined
                  }
                >
                  <Card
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
                      {exp.currency && exp.currency !== 'PKR' && (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {exp.originalAmount} {exp.currency}
                        </span>
                      )}
                      {exp.disputeStatus === 'disputed' && (
                        <span className="rounded-full bg-[#FCE3DE] px-2 py-0.5 text-[11px] font-medium text-[#C94F3B] dark:bg-rose-950/60 dark:text-[#E88775]">
                          Disputed{exp.disputeReason ? `: ${exp.disputeReason}` : ''}
                        </span>
                      )}
                      {exp.disputeStatus === 'resolved' && (
                        <span className="rounded-full bg-[#DDF4EE] px-2 py-0.5 text-[11px] font-medium text-[#087F75]">
                          Dispute resolved
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      Paid by{' '}
                      <MemberHoverCard member={payerMember}>
                        <strong className="text-[#172B4D] dark:text-slate-200">
                          {exp.paidBy?.name || 'Unknown'}
                        </strong>
                      </MemberHoverCard>{' '}
                      on {new Date(exp.date).toLocaleDateString()}
                      {exp.note ? ` · ${exp.note}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  {exp.receipt?.fileId && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOpenReceipt(exp)}
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      Receipt
                    </Button>
                  )}
                  <span className="text-lg font-bold tabular-nums text-[#172B4D] dark:text-white">
                    {formatPaisa(exp.amount)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Comments"
                      title="Comments"
                      onClick={() => handleOpenComments(exp)}
                    >
                      <MessageSquare className="h-4 w-4" />
                    </Button>
                    {exp.disputeStatus === 'disputed' ? (
                      canResolve && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label="Resolve dispute"
                          title="Resolve dispute"
                          className="text-[#159B78]"
                          onClick={() => handleResolveDispute(exp)}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </Button>
                      )
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Flag expense"
                        title="Flag / dispute expense"
                        onClick={() => handleDisputeExpense(exp)}
                      >
                        <Flag className="h-4 w-4" />
                      </Button>
                    )}
                    {canModify && showTrash && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleRestore(exp._id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </Button>
                    )}
                    {canModify && !showTrash && (
                      <>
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
                      </>
                    )}
                  </div>
                </div>
                  </Card>
                </SwipeableRow>
              </CollapsibleItem>
              </div>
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
      </SkeletonHandoff>

      <ExpenseFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        householdId={householdId}
        members={members}
        currentUserId={currentUserId}
        expenseToEdit={editingExpense}
        customCategories={customCategories}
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

      <Modal
        isOpen={Boolean(receiptModal)}
        onClose={handleCloseReceipt}
        title={`Receipt — ${receiptModal?.title || ''}`}
        maxWidth="max-w-lg"
      >
        {loadingReceipt ? (
          <p className="py-10 text-center text-sm text-[#64748B]">
            Loading receipt...
          </p>
        ) : receiptUrl ? (
          <div className="space-y-4">
            <img
              src={receiptUrl}
              alt="Expense receipt"
              className="max-h-[65vh] w-full rounded-xl object-contain"
            />
            {(myRole === 'admin' ||
              String(receiptModal?.createdBy?._id || receiptModal?.createdBy) ===
                String(currentUserId)) && (
              <div className="flex justify-end">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleDeleteReceipt}
                  className="text-[#D95D48]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove Receipt
                </Button>
              </div>
            )}
          </div>
        ) : null}
      </Modal>
      <Modal
        isOpen={Boolean(commentsExpense)}
        onClose={() => setCommentsExpense(null)}
        title={`Comments — ${commentsExpense?.title || ''}`}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {loadingComments ? (
              <p className="py-4 text-center text-xs text-[#64748B]">
                Loading comments...
              </p>
            ) : comments.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#64748B]">
                No comments yet. Ask a question or add a note!
              </p>
            ) : (
              comments.map((c) => {
                const canDel =
                  myRole === 'admin' ||
                  String(c.userId?._id || c.userId) === String(currentUserId);
                return (
                  <div
                    key={c._id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#EEF4F8]/60 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    <div>
                      <p className="font-semibold text-[#172B4D] dark:text-white">
                        {c.userId?.name || 'Member'}{' '}
                        <span className="font-normal text-[#64748B]">
                          · {new Date(c.createdAt).toLocaleString()}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[#526783] dark:text-slate-300">
                        {c.text}
                      </p>
                    </div>
                    {canDel && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(c._id)}
                        className="text-[#64748B] hover:text-[#D95D48]"
                        aria-label="Delete comment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
          <form onSubmit={handleAddComment} className="flex gap-2">
            <input
              type="text"
              placeholder="Write a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              maxLength={500}
              className="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <Button type="submit" loading={postingComment} disabled={!newComment.trim()}>
              Post
            </Button>
          </form>
        </div>
      </Modal>
    </div>
  );
}
