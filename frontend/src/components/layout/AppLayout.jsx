import { useMemo, useState } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  Home,
  ReceiptText,
  Scale,
  HandCoins,
  Users,
  PiggyBank,
  History,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Copy,
  Check,
  ChevronRight,
  Building2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useHousehold } from '../../context/HouseholdContext';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning,';
  if (hour < 17) return 'Good afternoon,';
  return 'Good evening,';
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const SUB_TITLES = {
  dashboard: "Here's what's happening with your household this month.",
  expenses: 'Review, filter, add, and split shared household expenses.',
  balances: 'Live member net balances and simplified settlement suggestions.',
  settlements: 'Track and record direct payments between roommates.',
  members: 'Manage household roommates, invite codes, and join requests.',
  budgets: 'Configure monthly spending targets across categories.',
  activity: 'Chronological audit trail of every household update.',
  households: 'Create, join, or switch between your shared households.',
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { households, activeHousehold } = useHousehold();
  const { id: routeHouseholdId, tab: routeTab } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const isHouseholdsPage = location.pathname === '/households';
  const currentTab = isHouseholdsPage
    ? 'households'
    : routeTab || 'dashboard';

  // Use the URL household if inside one, otherwise fall back to last visited or first household
  const targetHouseholdId = useMemo(() => {
    if (routeHouseholdId) return routeHouseholdId;
    const saved = localStorage.getItem('lastHouseholdId');
    if (saved && households.some((h) => String(h._id) === String(saved))) {
      return saved;
    }
    return households[0]?._id || null;
  }, [routeHouseholdId, households]);

  const displayedHousehold = useMemo(() => {
    if (activeHousehold && String(activeHousehold._id) === String(targetHouseholdId)) {
      return activeHousehold;
    }
    return (
      households.find((h) => String(h._id) === String(targetHouseholdId)) || null
    );
  }, [activeHousehold, households, targetHouseholdId]);

  const myRole = useMemo(() => {
    if (displayedHousehold?.myRole) return displayedHousehold.myRole;
    const me = displayedHousehold?.members?.find(
      (m) => String(m.userId) === String(user?._id)
    );
    return me?.role || null;
  }, [displayedHousehold, user?._id]);

  const handleLogout = () => {
    logout();
    toast.success('Signed out');
    navigate('/login');
  };

  const handleCopyInvite = async () => {
    if (!displayedHousehold?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(displayedHousehold.inviteCode);
      setCopied(true);
      toast.success('Invite code copied!');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy invite code');
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'expenses', label: 'Expenses', icon: ReceiptText },
    { id: 'balances', label: 'Balances', icon: Scale },
    { id: 'settlements', label: 'Settlements', icon: HandCoins },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'budgets', label: 'Budgets', icon: PiggyBank },
    { id: 'activity', label: 'Activity', icon: History },
  ];

  const firstName = (user?.name || 'Friend').split(' ')[0];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-5">
      <div>
        {/* Brand Header */}
        <Link
          to={targetHouseholdId ? `/households/${targetHouseholdId}/dashboard` : '/households'}
          onClick={() => setMobileOpen(false)}
          className="mb-5 flex flex-col items-center text-center"
        >
          <div className="mb-1.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/20 dark:text-[#2BB896]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
            >
              <path d="M3 10.5 12 3l9 7.5" />
              <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
              <path d="M9.5 21v-5.5a2.5 2.5 0 0 1 5 0V21" />
            </svg>
          </div>
          <span className="text-xl font-bold tracking-tight text-[#172B4D] dark:text-white">
            SplitNest
          </span>
          <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
            Shared Household Budget
          </span>
        </Link>

        {/* Household Switcher Link */}
        <Link
          to="/households"
          onClick={() => setMobileOpen(false)}
          className={`mb-4 flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${
            isHouseholdsPage
              ? 'border-[#087F75]/25 bg-[#DDF4EE] text-[#087F75] dark:border-[#087F75]/40 dark:bg-[#087F75]/20 dark:text-[#2BB896]'
              : 'border-[#E2E8F0] bg-white/70 text-[#526783] hover:bg-white dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-[#087F75] dark:text-[#2BB896]" />
            <span className="truncate font-semibold text-[#172B4D] dark:text-slate-100">
              {displayedHousehold?.name || 'Select Household'}
            </span>
          </span>
          <span className="ml-2 shrink-0 text-[11px] text-[#087F75] dark:text-[#2BB896]">
            {isHouseholdsPage ? 'Viewing' : 'Switch'}
          </span>
        </Link>

        {/* Primary Single Navigation */}
        <nav className="space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            if (!targetHouseholdId) {
              return (
                <div
                  key={item.id}
                  title="Create or join a household first"
                  className="flex cursor-not-allowed items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#64748B]/50 dark:text-slate-600"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
              );
            }

            const to = `/households/${targetHouseholdId}/${item.id}`;
            const isActive =
              !isHouseholdsPage &&
              (currentTab === item.id ||
                (item.id === 'dashboard' && !routeTab));

            return (
              <NavLink
                key={item.id}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition ${
                  isActive
                    ? 'bg-[#DDF4EE] font-semibold text-[#087F75] shadow-glass-sm dark:bg-[#087F75]/25 dark:text-[#2BB896]'
                    : 'font-medium text-[#526783] hover:bg-white/75 hover:text-[#172B4D] dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile & Sign Out */}
      <div className="mt-6 space-y-2.5 pt-4 border-t border-[#E2E8F0]/80 dark:border-slate-800">
        <Link
          to="/households"
          onClick={() => setMobileOpen(false)}
          className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white/80 px-3 py-2.5 transition hover:border-[#087F75]/40 dark:border-slate-800 dark:bg-slate-800/70"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#087F75] text-xs font-bold text-white">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#172B4D] dark:text-white">
                {user?.name}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-400">
                <span className="h-2 w-2 rounded-full bg-[#159B78]" />
                <span className="capitalize">{myRole || 'Member'}</span>
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#64748B]" />
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white/70 px-3.5 py-2 text-sm font-medium text-[#526783] transition hover:border-[#E88775] hover:bg-[#E88775]/10 hover:text-[#B94635] dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:text-[#E88775]"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="splitnest-canvas flex min-h-screen">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-64 shrink-0 p-4 pr-0 lg:block">
        <div className="glass-sidebar sticky top-4 h-[calc(100vh-2rem)] rounded-3xl">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#172B4D]/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="glass-sidebar relative z-10 h-full w-64 rounded-r-3xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-[#64748B] hover:bg-[#EEF4F8] dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Main Header (No secondary nav bar) */}
        <header className="mx-auto flex w-full max-w-7xl flex-wrap items-start justify-between gap-4 px-4 pt-5 pb-3 sm:px-6 lg:px-8 lg:pt-6">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="mt-1 rounded-xl border border-[#E2E8F0] bg-white/85 p-2 text-[#172B4D] shadow-glass-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-medium text-[#526783] dark:text-slate-400">
                {getGreeting()}
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-[#172B4D] dark:text-white sm:text-3xl">
                {firstName} <span aria-hidden="true">👋</span>
              </h1>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400 sm:text-sm">
                {SUB_TITLES[currentTab] || SUB_TITLES.dashboard}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Light / Dark Mode Pill Toggle */}
            <div
              role="group"
              aria-label="Theme switcher"
              className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-white/85 p-1 shadow-glass-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85"
            >
              <button
                type="button"
                onClick={() => theme === 'dark' && toggleTheme()}
                aria-label="Light mode"
                className={`rounded-full p-1.5 transition ${
                  theme === 'light'
                    ? 'bg-amber-50 text-amber-500 shadow-sm'
                    : 'text-[#64748B] hover:text-slate-200'
                }`}
              >
                <Sun className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => theme === 'light' && toggleTheme()}
                aria-label="Dark mode"
                className={`rounded-full p-1.5 transition ${
                  theme === 'dark'
                    ? 'bg-slate-800 text-[#2BB896] shadow-sm'
                    : 'text-[#64748B] hover:text-[#172B4D]'
                }`}
              >
                <Moon className="h-4 w-4" />
              </button>
            </div>

            {/* Household Invite Code Pill */}
            {displayedHousehold?.inviteCode && (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white/85 px-3.5 py-1.5 text-xs shadow-glass-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
                <span className="text-[#64748B] dark:text-slate-400">
                  Invite Code:
                </span>
                <span className="font-mono font-bold tracking-wider text-[#172B4D] dark:text-white">
                  {displayedHousehold.inviteCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  aria-label="Copy invite code"
                  className="rounded-md p-1 text-[#087F75] hover:bg-[#DDF4EE] dark:text-[#2BB896] dark:hover:bg-slate-800"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-8 pt-2 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
