import { useEffect, useState } from 'react';
import { Lock, PiggyBank } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import { CATEGORY_COLORS, EXPENSE_CATEGORIES } from '../../utils/constants';
import { paisaToRupees, rupeesToPaisa } from '../../utils/money';
import Card from '../ui/Card';
import Button from '../ui/Button';

export default function BudgetsTab({
  household,
  myRole,
  onHouseholdUpdated,
}) {
  const isAdmin = myRole === 'admin';
  const [limits, setLimits] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const map = {};
    EXPENSE_CATEGORIES.forEach((cat) => {
      const found = (household.budgets || []).find((b) => b.category === cat);
      map[cat] = found ? paisaToRupees(found.monthlyLimit) : '0.00';
    });
    setLimits(map);
  }, [household.budgets]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      const budgets = EXPENSE_CATEGORIES.map((category) => ({
        category,
        monthlyLimit: Math.max(0, rupeesToPaisa(limits[category] || 0)),
      }));
      await api.put(`/households/${household._id}/budgets`, { budgets });
      toast.success('Monthly budgets updated');
      onHouseholdUpdated();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save budgets'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-[#172B4D] dark:text-white">
            <PiggyBank className="h-5 w-5 text-[#087F75] dark:text-[#2BB896]" />
            Monthly Category Budgets
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
            Set a monthly spending limit (in Rs.) for each category. Set 0 for
            no limit.
          </p>
        </div>

        {!isAdmin && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#EEF4F8] px-3 py-1 text-xs font-medium text-[#526783] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Lock className="h-3.5 w-3.5" />
            Admin only can edit
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid gap-3.5 sm:grid-cols-2">
          {EXPENSE_CATEGORIES.map((cat) => (
            <div
              key={cat}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white/75 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/70"
            >
              <label
                htmlFor={`budget-${cat}`}
                className="flex items-center gap-2.5 text-sm font-medium text-[#172B4D] dark:text-slate-200"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: CATEGORY_COLORS[cat] || '#64748B' }}
                />
                {cat}
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#64748B]">Rs.</span>
                <input
                  id={`budget-${cat}`}
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={!isAdmin}
                  value={limits[cat] ?? '0.00'}
                  onChange={(e) =>
                    setLimits((prev) => ({ ...prev, [cat]: e.target.value }))
                  }
                  className="w-32 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-right text-sm font-semibold tabular-nums text-[#172B4D] focus:border-[#087F75] focus:outline-none disabled:opacity-65 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
          ))}
        </div>

        {isAdmin && (
          <div className="flex justify-end pt-2">
            <Button type="submit" loading={saving}>
              Save Budgets
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}
