import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, PiggyBank, Plus, RefreshCw, Tag, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { CATEGORY_COLORS, EXPENSE_CATEGORIES } from '../../utils/constants';
import { formatPaisa, paisaToRupees, rupeesToPaisa } from '../../utils/money';
import Card from '../ui/Card';
import Button from '../ui/Button';
import { SkeletonCard } from '../ui/Loader';

export default function BudgetsTab({
  household,
  myRole,
  onHouseholdUpdated,
}) {
  const isAdmin = myRole === 'admin';
  const [freshBudgets, setFreshBudgets] = useState(household.budgets || []);
  const [spentByCategory, setSpentByCategory] = useState({});
  const [limits, setLimits] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [customCategories, setCustomCategories] = useState(
    household.customCategories || []
  );
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#087F75');
  const [savingCats, setSavingCats] = useState(false);

  const allCategories = useMemo(() => {
    const names = [...EXPENSE_CATEGORIES];
    for (const c of customCategories) {
      if (c?.name && !names.includes(c.name)) names.push(c.name);
    }
    return names;
  }, [customCategories]);

  // Always fetch latest household budgets + this month's category spend when opening Budgets
  const fetchBudgetData = useCallback(async () => {
    if (!household?._id) return;
    setLoading(true);
    try {
      const [hhRes, dashRes] = await Promise.all([
        api.get(`/households/${household._id}`),
        api.get(`/households/${household._id}/dashboard`),
      ]);

      const latestHh = hhRes.data.data.household;
      const latestBudgets = latestHh?.budgets || [];
      const latestCustomCats = latestHh?.customCategories || [];
      setFreshBudgets(latestBudgets);
      setCustomCategories(latestCustomCats);

      const spentMap = {};
      (dashRes.data.data.spendByCategory || []).forEach((row) => {
        spentMap[row.category] = row.total || 0;
      });
      setSpentByCategory(spentMap);

      const mergedCats = [
        ...EXPENSE_CATEGORIES,
        ...latestCustomCats
          .map((c) => c.name)
          .filter((n) => !EXPENSE_CATEGORIES.includes(n)),
      ];
      const inputMap = {};
      mergedCats.forEach((cat) => {
        const found = latestBudgets.find((b) => b.category === cat);
        inputMap[cat] = found ? paisaToRupees(found.monthlyLimit) : '0.00';
      });
      setLimits(inputMap);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load budgets'));
    } finally {
      setLoading(false);
    }
  }, [household?._id]);

  useEffect(() => {
    fetchBudgetData();
  }, [fetchBudgetData]);

  const budgetRows = useMemo(() => {
    return allCategories.map((category) => {
      const found = freshBudgets.find((b) => b.category === category);
      const limit = found ? Number(found.monthlyLimit) || 0 : 0;
      const spent = spentByCategory[category] || 0;
      const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const exceeded = limit > 0 && spent > limit;
      const remaining = limit - spent;
      return { category, limit, spent, percent, exceeded, remaining };
    });
  }, [allCategories, freshBudgets, spentByCategory]);

  const summary = useMemo(() => {
    const withLimits = budgetRows.filter((r) => r.limit > 0);
    const totalLimit = withLimits.reduce((s, r) => s + r.limit, 0);
    const totalSpent = withLimits.reduce((s, r) => s + r.spent, 0);
    const percent =
      totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
    return {
      totalLimit,
      totalSpent,
      percent,
      hasAnyBudget: totalLimit > 0,
    };
  }, [budgetRows]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      const budgets = allCategories.map((category) => ({
        category,
        monthlyLimit: Math.max(0, rupeesToPaisa(limits[category] || 0)),
      }));
      await api.put(`/households/${household._id}/budgets`, { budgets });
      toast.success('Monthly budgets updated');
      await fetchBudgetData();
      onHouseholdUpdated();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save budgets'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCustomCategories = async (nextList) => {
    setSavingCats(true);
    try {
      const res = await api.put(`/households/${household._id}/categories`, {
        customCategories: nextList,
      });
      setCustomCategories(res.data.data.customCategories || []);
      toast.success('Custom categories updated');
      await fetchBudgetData();
      onHouseholdUpdated();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update custom categories'));
    } finally {
      setSavingCats(false);
    }
  };

  const handleAddCustomCategory = (e) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    if (allCategories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      toast.error('Category already exists');
      return;
    }
    const next = [...customCategories, { name: trimmed, color: newCatColor }];
    setNewCatName('');
    handleSaveCustomCategories(next);
  };

  const handleRemoveCustomCategory = (name) => {
    const next = customCategories.filter((c) => c.name !== name);
    handleSaveCustomCategories(next);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonCard lines={2} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Summary Header Card */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[#172B4D] dark:text-white">
              <PiggyBank className="h-5 w-5 text-[#087F75] dark:text-[#2BB896]" />
              Monthly Category Budgets
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              {isAdmin
                ? 'Set a monthly spending limit (in Rs.) for each category. Members can view all assigned budgets in real time.'
                : 'View the monthly budget assigned by your household admin and this month’s spending progress.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!isAdmin && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#EEF4F8] px-3 py-1 text-xs font-medium text-[#526783] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Lock className="h-3.5 w-3.5" />
                View only (Admin sets limits)
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={fetchBudgetData}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        </div>

        {/* Overall Monthly Budget Progress */}
        <div className="mt-5 rounded-2xl border border-[#E2E8F0] bg-[#EEF4F8]/60 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                Total Monthly Budget Assigned
              </p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-[#172B4D] dark:text-white">
                {summary.hasAnyBudget
                  ? formatPaisa(summary.totalLimit)
                  : 'No limits assigned yet'}
              </p>
            </div>
            {summary.hasAnyBudget && (
              <div className="text-right">
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Spent this month:{' '}
                  <strong className="text-[#172B4D] dark:text-white">
                    {formatPaisa(summary.totalSpent)}
                  </strong>
                </p>
                <p
                  className={`text-xs font-semibold ${
                    summary.percent > 100
                      ? 'text-[#D95D48] dark:text-[#E88775]'
                      : 'text-[#159B78]'
                  }`}
                >
                  {summary.percent}% of total budget used
                </p>
              </div>
            )}
          </div>
          {summary.hasAnyBudget && (
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  summary.percent > 100 ? 'bg-[#E88775]' : 'bg-[#159B78]'
                }`}
                style={{ width: `${Math.min(100, summary.percent)}%` }}
              />
            </div>
          )}
        </div>
      </Card>

      {/* Admin Editable View vs Member Clean Read-Only View */}
      {isAdmin ? (
        <Card>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-2">
              {budgetRows.map((row) => (
                <div
                  key={row.category}
                  className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white/75 p-4 dark:border-slate-800 dark:bg-slate-900/70"
                >
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor={`budget-${row.category}`}
                      className="flex items-center gap-2.5 text-sm font-semibold text-[#172B4D] dark:text-slate-200"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            CATEGORY_COLORS[row.category] || '#64748B',
                        }}
                      />
                      {row.category}
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[#64748B]">
                        Rs.
                      </span>
                      <input
                        id={`budget-${row.category}`}
                        type="number"
                        step="0.01"
                        min="0"
                        value={limits[row.category] ?? '0.00'}
                        onChange={(e) =>
                          setLimits((prev) => ({
                            ...prev,
                            [row.category]: e.target.value,
                          }))
                        }
                        className="w-32 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-right text-sm font-semibold tabular-nums text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
                    <span>Spent this month: {formatPaisa(row.spent)}</span>
                    {row.limit > 0 && (
                      <span
                        className={
                          row.exceeded
                            ? 'font-semibold text-[#D95D48] dark:text-[#E88775]'
                            : 'font-semibold text-[#159B78]'
                        }
                      >
                        {row.percent}% used
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" loading={saving}>
                Save Budgets
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {budgetRows.map((row) => (
            <Card key={row.category} className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{
                      backgroundColor:
                        CATEGORY_COLORS[row.category] || '#64748B',
                    }}
                  />
                  <h3 className="text-sm font-semibold text-[#172B4D] dark:text-white">
                    {row.category}
                  </h3>
                </div>
                <span
                  className={`rounded-xl px-3 py-1 text-xs font-bold tabular-nums ${
                    row.limit > 0
                      ? 'bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]'
                      : 'bg-[#EEF4F8] text-[#64748B] dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {row.limit > 0 ? formatPaisa(row.limit) : 'No limit set'}
                </span>
              </div>

              {row.limit > 0 ? (
                <>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        row.exceeded ? 'bg-[#E88775]' : 'bg-[#159B78]'
                      }`}
                      style={{ width: `${Math.min(100, row.percent)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B] dark:text-slate-400">
                      Spent:{' '}
                      <strong className="text-[#172B4D] dark:text-slate-200">
                        {formatPaisa(row.spent)}
                      </strong>{' '}
                      ({row.percent}%)
                    </span>
                    {row.exceeded ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#D95D48] dark:text-[#E88775]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Over by {formatPaisa(Math.abs(row.remaining))}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#159B78]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {formatPaisa(row.remaining)} left
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Spent this month:{' '}
                  <strong className="text-[#172B4D] dark:text-slate-200">
                    {formatPaisa(row.spent)}
                  </strong>
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Admin Custom Categories */}
      {isAdmin && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#172B4D] dark:text-white">
                <Tag className="h-4 w-4 text-[#087F75] dark:text-[#2BB896]" />
                Custom Expense Categories
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Add household-specific categories (e.g., Maid, Water Can, Parking).
              </p>
            </div>
          </div>

          <form onSubmit={handleAddCustomCategory} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="New category name..."
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              maxLength={50}
              className="flex-1 min-w-[180px] rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <input
              type="color"
              value={newCatColor}
              onChange={(e) => setNewCatColor(e.target.value)}
              aria-label="Category color"
              className="h-9 w-12 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
            />
            <Button type="submit" size="sm" loading={savingCats}>
              <Plus className="h-4 w-4" />
              Add Category
            </Button>
          </form>

          {customCategories.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {customCategories.map((c) => (
                <span
                  key={c.name}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#EEF4F8]/70 px-3 py-1 text-xs font-medium text-[#172B4D] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: c.color || '#087F75' }}
                  />
                  {c.name}
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomCategory(c.name)}
                    className="text-[#64748B] hover:text-[#D95D48]"
                    aria-label={`Remove ${c.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
