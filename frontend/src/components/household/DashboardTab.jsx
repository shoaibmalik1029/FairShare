import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Wallet,
  ReceiptText,
  PieChart as PieIcon,
  UserPlus,
  BarChart3,
  Zap,
  Scale,
  Plus,
  Minus,
  Users,
  TrendingUp,
  TrendingDown,
  HandCoins,
  ArrowRight,
  Pencil,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LabelList,
} from 'recharts';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import {
  formatCompactRs,
  formatPaisa,
  formatSignedPaisa,
} from '../../utils/money';
import { CATEGORY_COLORS } from '../../utils/constants';
import Card from '../ui/Card';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard } from '../ui/Loader';
import OdometerNumber from '../ui/OdometerNumber';
import SettlementModal from './SettlementModal';

function formatActivityTime(isoDate) {
  const date = new Date(isoDate);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  const time = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  if (isToday) return `Today, ${time}`;
  if (isYesterday) return `Yesterday, ${time}`;
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function extractAmountFromMessage(msg = '') {
  const match = msg.match(/Rs\.\s?[\d,]+(?:\.\d{2})?/);
  return match ? match[0] : null;
}

function getActivityMeta(item) {
  const action = item.action || '';
  if (action.includes('EXPENSE_ADDED')) {
    return {
      icon: Plus,
      bg: 'bg-[#DDF4EE] text-[#159B78] dark:bg-[#087F75]/25 dark:text-[#2BB896]',
    };
  }
  if (action.includes('SETTLEMENT')) {
    return {
      icon: Minus,
      bg: 'bg-[#FEF0DF] text-[#D97706] dark:bg-amber-950/50 dark:text-amber-400',
    };
  }
  if (action.includes('MEMBER') || action.includes('JOIN')) {
    return {
      icon: Users,
      bg: 'bg-[#E2EEFD] text-[#3B82F6] dark:bg-blue-950/50 dark:text-blue-400',
    };
  }
  return {
    icon: Pencil,
    bg: 'bg-slate-100 text-[#526783] dark:bg-slate-800 dark:text-slate-300',
  };
}

function BarTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl bg-[#172B4D] px-3 py-1.5 text-xs font-medium text-white shadow-lg">
      {item.shortLabel}: {formatPaisa(item.paisa)}
    </div>
  );
}

function DonutTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl bg-[#172B4D] px-3 py-1.5 text-xs font-medium text-white shadow-lg">
      {item.name}: {formatPaisa(item.paisa)}
    </div>
  );
}

export default function DashboardTab({ household, currentUserId }) {
  const householdId = household?._id;
  const [data, setData] = useState(null);
  const [balancesData, setBalancesData] = useState({
    balances: [],
    simplifiedDebts: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [settleOpen, setSettleOpen] = useState(false);
  const [settlePrefill, setSettlePrefill] = useState(null);

  const fetchAll = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setError('');
    try {
      const [dashRes, balRes] = await Promise.all([
        api.get(`/households/${householdId}/dashboard`),
        api.get(`/households/${householdId}/balances`),
      ]);
      setData(dashRes.data.data);
      setBalancesData(
        balRes.data.data || { balances: [], simplifiedDebts: [] }
      );
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to load dashboard');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const budgetMetrics = useMemo(() => {
    const list = data?.budgetStatus || [];
    const withLimits = list.filter((b) => b.limit > 0);
    const totalLimit = withLimits.reduce((sum, b) => sum + b.limit, 0);
    const totalSpent = withLimits.reduce((sum, b) => sum + b.spent, 0);
    const percent =
      totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
    return {
      totalLimit,
      percent,
      exceeded: list.filter((b) => b.exceeded),
    };
  }, [data]);

  const pendingCount = useMemo(
    () =>
      (household?.joinRequests || []).filter((r) => r.status === 'pending')
        .length,
    [household]
  );

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <SkeletonCard lines={6} />
          <SkeletonCard lines={6} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="text-center">
        <p className="text-sm text-[#C94F3B] dark:text-[#E88775]">{error}</p>
        <Button variant="secondary" className="mt-3" onClick={fetchAll}>
          Retry
        </Button>
      </Card>
    );
  }

  const net = data?.myNet || 0;
  const totalSpendThisMonth = data?.totalSpendThisMonth || 0;

  const pieData = (data?.spendByCategory || []).map((item) => ({
    name: item.category,
    value: item.total / 100,
    paisa: item.total,
    percent:
      totalSpendThisMonth > 0
        ? ((item.total / totalSpendThisMonth) * 100).toFixed(1)
        : '0.0',
  }));

  const barData = (data?.monthlyTrend || []).map((item) => ({
    shortLabel: (item.label || '').split(' ')[0] || item.month,
    totalRupees: item.total / 100,
    paisa: item.total,
    compactLabel: formatCompactRs(item.total),
  }));

  const debts = balancesData?.simplifiedDebts || [];
  const defaultDebt =
    debts.find(
      (d) =>
        String(d.from.userId) === String(currentUserId) ||
        String(d.to.userId) === String(currentUserId)
    ) ||
    debts[0] ||
    null;

  const openSettleModal = (debt) => {
    if (debt) {
      setSettlePrefill({
        fromUser: debt.from.userId,
        toUser: debt.to.userId,
        amount: debt.amount,
      });
    } else {
      setSettlePrefill(null);
    }
    setSettleOpen(true);
  };

  const recentItems = (data?.recentActivity || []).slice(0, 4);
  const insights = data?.insights || {};

  return (
    <div className="space-y-5">
      {/* Row 1: 4 Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Your Balance */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-[#CDEEE4] bg-[#EAF8F4]/90 p-4 shadow-glass-sm backdrop-blur-md dark:border-[#087F75]/35 dark:bg-[#087F75]/15">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/30 dark:text-[#2BB896]">
            <Wallet className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#526783] dark:text-slate-400">
              Your Balance
            </p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span
                className={`truncate text-lg font-bold sm:text-xl ${
                  net > 0
                    ? 'text-[#159B78]'
                    : net < 0
                    ? 'text-[#D95D48] dark:text-[#E88775]'
                    : 'text-[#172B4D] dark:text-white'
                }`}
              >
                <OdometerNumber value={net} formatter={formatSignedPaisa} />
              </span>
              {net >= 0 ? (
                <TrendingUp className="h-4 w-4 shrink-0 text-[#159B78]" />
              ) : (
                <TrendingDown className="h-4 w-4 shrink-0 text-[#E88775]" />
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Spent This Month */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-[#DAE8F8] bg-[#EFF6FD]/90 p-4 shadow-glass-sm backdrop-blur-md dark:border-sky-900/40 dark:bg-sky-950/25">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCEBFA] text-[#2563EB] dark:bg-sky-900/50 dark:text-sky-300">
            <ReceiptText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#526783] dark:text-slate-400">
              Spent This Month
            </p>
            <p className="mt-0.5 truncate text-lg font-bold text-[#172B4D] dark:text-white sm:text-xl">
              <OdometerNumber value={totalSpendThisMonth} formatter={formatPaisa} />
            </p>
          </div>
        </div>

        {/* Card 3: Budget Used */}
        <Link
          to={`/households/${householdId}/budgets`}
          className="flex items-center gap-3.5 rounded-2xl border border-[#F5E5CE] bg-[#FDF6EC]/90 p-4 shadow-glass-sm backdrop-blur-md transition hover:border-[#E5C99F] dark:border-amber-900/40 dark:bg-amber-950/20"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F6E4C5] text-[#B45309] dark:bg-amber-900/40 dark:text-amber-300">
            <PieIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#526783] dark:text-slate-400">
              Budget Used
            </p>
            <p className="mt-0.5 text-lg font-bold text-[#172B4D] dark:text-white sm:text-xl">
              {budgetMetrics.totalLimit > 0 ? `${budgetMetrics.percent}%` : 'No limits'}
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-amber-900/10 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  budgetMetrics.percent > 100
                    ? 'bg-[#E88775]'
                    : 'bg-[#159B78]'
                }`}
                style={{
                  width: `${Math.min(100, Math.max(0, budgetMetrics.percent))}%`,
                }}
              />
            </div>
          </div>
        </Link>

        {/* Card 4: Pending Join Requests */}
        <Link
          to={`/households/${householdId}/members`}
          className="flex items-center gap-3.5 rounded-2xl border border-[#E4DDF9] bg-[#F3F0FD]/90 p-4 shadow-glass-sm backdrop-blur-md transition hover:border-[#CBBDF5] dark:border-indigo-900/40 dark:bg-indigo-950/25"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E5DDFB] text-[#6D28D9] dark:bg-indigo-900/50 dark:text-indigo-300">
            <UserPlus className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-snug text-[#172B4D] dark:text-white">
              {pendingCount} Pending
              <br />
              Join {pendingCount === 1 ? 'Request' : 'Requests'}
            </p>
          </div>
        </Link>
      </div>

      {/* Budget Exceeded Warnings */}
      {budgetMetrics.exceeded.length > 0 && (
        <div className="rounded-2xl border border-[#E88775]/50 bg-[#FDF2F0]/90 px-4 py-3 text-[#8E3526] shadow-glass-sm dark:border-[#E88775]/40 dark:bg-rose-950/30 dark:text-rose-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D95D48]" />
            <div className="text-xs sm:text-sm">
              <span className="font-semibold">Budget exceeded: </span>
              {budgetMetrics.exceeded
                .map(
                  (b) =>
                    `${b.category} (${formatPaisa(b.spent)} / ${formatPaisa(
                      b.limit
                    )})`
                )
                .join(' · ')}
            </div>
          </div>
        </div>
      )}

      {/* Spending Insights Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card spotlight className="p-3.5">
          <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Month-over-Month
          </p>
          <p className="mt-1 text-base font-bold text-[#172B4D] dark:text-white">
            {insights.momChangePercent === null ||
            insights.momChangePercent === undefined
              ? 'First active month'
              : `${insights.momChangePercent > 0 ? '+' : ''}${
                  insights.momChangePercent
                }% vs last month`}
          </p>
        </Card>
        <Card spotlight className="p-3.5">
          <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Top Spender This Month
          </p>
          <p className="mt-1 truncate text-base font-bold text-[#172B4D] dark:text-white">
            {insights.topSpender
              ? `${insights.topSpender.name} (${formatPaisa(
                  insights.topSpender.total
                )})`
              : 'No expenses yet'}
          </p>
        </Card>
        <Card spotlight className="p-3.5">
          <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Daily Average
          </p>
          <p className="mt-1 text-base font-bold tabular-nums text-[#172B4D] dark:text-white">
            <OdometerNumber value={insights.dailyAverage || 0} formatter={formatPaisa} /> / day
          </p>
        </Card>
        <Card spotlight className="p-3.5">
          <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            End-of-Month Forecast
          </p>
          <p className="mt-1 text-base font-bold tabular-nums text-[#087F75] dark:text-[#2BB896]">
            <OdometerNumber value={insights.projectedMonthEnd || 0} formatter={formatPaisa} />
          </p>
        </Card>
      </div>

      {/* Row 2: Spending by Category + 6-Month Spend Trend */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Donut Chart Card */}
        <Card className="lg:col-span-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#172B4D] dark:text-white">
              <PieIcon className="h-4 w-4 text-[#087F75] dark:text-[#2BB896]" />
              Spending by Category
            </h2>
            <span className="rounded-lg border border-[#E2E8F0] bg-[#EEF4F8]/70 px-2.5 py-1 text-xs font-medium text-[#526783] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              This Month
            </span>
          </div>

          {pieData.length === 0 ? (
            <EmptyState
              title="No expenses this month"
              description="Add an expense to see your category breakdown."
            />
          ) : (
            <div className="flex flex-col items-center gap-6 sm:flex-row">
              <div className="relative h-52 w-52 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={86}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {pieData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={CATEGORY_COLORS[entry.name] || '#64748B'}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<DonutTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-sm font-bold text-[#172B4D] dark:text-white">
                    {formatPaisa(totalSpendThisMonth)}
                  </span>
                  <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                    Total
                  </span>
                </div>
              </div>

              <div className="w-full flex-1 space-y-2.5">
                {pieData.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 text-xs sm:text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            CATEGORY_COLORS[item.name] || '#64748B',
                        }}
                      />
                      <span className="truncate font-medium text-[#172B4D] dark:text-slate-200">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 tabular-nums">
                      <span className="font-semibold text-[#172B4D] dark:text-white">
                        {formatPaisa(item.paisa)}
                      </span>
                      <span className="w-11 text-right text-xs text-[#64748B] dark:text-slate-400">
                        {item.percent}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* 6-Month Bar Chart Card */}
        <Card className="lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#172B4D] dark:text-white">
              <BarChart3 className="h-4 w-4 text-[#087F75] dark:text-[#2BB896]" />
              6-Month Spend Trend
            </h2>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barData}
                margin={{ top: 24, right: 8, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="fairshareBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#42CFA8" />
                    <stop offset="100%" stopColor="#179B7A" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                  opacity={0.7}
                />
                <XAxis
                  dataKey="shortLabel"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) =>
                    v === 0 ? '0k' : `${Math.round(v / 1000)}k`
                  }
                />
                <Tooltip content={<BarTooltip />} cursor={{ fill: 'rgba(8, 127, 117, 0.06)' }} />
                <Bar
                  dataKey="totalRupees"
                  fill="url(#fairshareBar)"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={42}
                >
                  <LabelList
                    dataKey="compactLabel"
                    position="top"
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      fill: '#172B4D',
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Row 3: Recent Activity + Who Owes Whom */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Recent Activity */}
        <Card className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#172B4D] dark:text-white">
              <Zap className="h-4 w-4 text-amber-500" />
              Recent Activity
            </h2>
            <Link
              to={`/households/${householdId}/activity`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F75] hover:underline dark:text-[#2BB896]"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentItems.length === 0 ? (
            <EmptyState
              title="No recent activity"
              description="Household expenses, settlements, and member updates will appear here."
            />
          ) : (
            <ul className="divide-y divide-[#E2E8F0]/80 dark:divide-slate-800">
              {recentItems.map((item) => {
                const { icon: Icon, bg } = getActivityMeta(item);
                const amountBadge = extractAmountFromMessage(item.message);
                return (
                  <li
                    key={item._id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${bg}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#172B4D] dark:text-slate-100">
                          {item.message}
                        </p>
                        {item.userId?.name && (
                          <p className="text-xs text-[#64748B] dark:text-slate-400">
                            by {item.userId.name}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {amountBadge && (
                        <p className="text-xs font-semibold text-[#159B78]">
                          {amountBadge}
                        </p>
                      )}
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {formatActivityTime(item.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Who Owes Whom */}
        <Card className="flex flex-col justify-between lg:col-span-5">
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-[#172B4D] dark:text-white">
              <Scale className="h-4 w-4 text-[#087F75] dark:text-[#2BB896]" />
              Who owes whom
            </h2>

            {debts.length === 0 ? (
              <div className="rounded-xl bg-[#DDF4EE]/60 px-4 py-6 text-center text-sm text-[#087F75] dark:bg-[#087F75]/15 dark:text-[#2BB896]">
                Everyone in this household is settled up!
              </div>
            ) : (
              <ul className="divide-y divide-[#E2E8F0]/80 dark:divide-slate-800">
                {debts.slice(0, 4).map((debt, idx) => {
                  const isToMe = String(debt.to.userId) === String(currentUserId);
                  const isFromMe =
                    String(debt.from.userId) === String(currentUserId);
                  const label = isToMe
                    ? `${debt.from.name} owes you`
                    : isFromMe
                    ? `You owe ${debt.to.name}`
                    : `${debt.from.name} owes ${debt.to.name}`;

                  const initial = (
                    isFromMe ? debt.to.name : debt.from.name
                  )
                    .charAt(0)
                    .toUpperCase();

                  return (
                    <li
                      key={`${debt.from.userId}-${debt.to.userId}-${idx}`}
                      onClick={() => openSettleModal(debt)}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-1.5 py-3 transition hover:bg-[#EEF4F8]/70 dark:hover:bg-slate-800/50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            isFromMe
                              ? 'bg-[#FDF2F0] text-[#D95D48] dark:bg-rose-950/50 dark:text-[#E88775]'
                              : 'bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]'
                          }`}
                        >
                          {initial}
                        </div>
                        <span className="truncate text-sm font-medium text-[#172B4D] dark:text-slate-200">
                          {label}
                        </span>
                      </div>

                      <span
                        className={`shrink-0 text-sm font-bold tabular-nums ${
                          isFromMe
                            ? 'text-[#D95D48] dark:text-[#E88775]'
                            : 'text-[#159B78]'
                        }`}
                      >
                        {isFromMe
                          ? `-${formatPaisa(debt.amount)}`
                          : `+${formatPaisa(debt.amount)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <Button
            onClick={() => openSettleModal(defaultDebt)}
            className="mt-4 w-full rounded-full py-2.5 text-sm font-semibold"
          >
            <HandCoins className="h-4 w-4" />
            Settle Up
          </Button>
        </Card>
      </div>

      <SettlementModal
        isOpen={settleOpen}
        onClose={() => setSettleOpen(false)}
        householdId={householdId}
        members={household.members || []}
        prefill={settlePrefill}
        onSaved={fetchAll}
      />
    </div>
  );
}
