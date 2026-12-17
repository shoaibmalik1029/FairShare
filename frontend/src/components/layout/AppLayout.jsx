import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  ChevronRight,
  ChevronLeft,
  Building2,
  Repeat,
  ClipboardList,
  ShoppingCart,
  HelpCircle,
  Languages,
  Plus,
  ArrowUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { triggerCopySpark } from '../../utils/spark';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useHousehold } from '../../context/HouseholdContext';
import NotificationBell from './NotificationBell';
import OnboardingTourModal from './OnboardingTourModal';
import SpeedDialFab from './SpeedDialFab';
import SelectDropdown from '../ui/SelectDropdown';
import Button from '../ui/Button';
import CheckmarkDraw from '../ui/CheckmarkDraw';
import ExpenseFormModal from '../household/ExpenseFormModal';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning,';
  if (hour < 17) return 'Good afternoon,';
  return 'Good evening,';
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const SUB_TITLES = {
  dashboard: "Here's what's happening with your household this month.",
  expenses: 'Review, filter, add, and split shared household expenses.',
  balances: 'Live member net balances and simplified settlement suggestions.',
  settlements: 'Track, confirm, and record direct payments between roommates.',
  recurring: 'Automate monthly rent, internet, and recurring household bills.',
  chores: 'Rotate weekly household chores fairly among roommates.',
  shopping: 'Maintain a shared shopping list and turn items into expenses.',
  members: 'Manage household roommates, invite codes, and join requests.',
  budgets: 'Configure monthly spending targets across categories.',
  activity: 'Chronological audit trail of every household update.',
  households: 'Create, join, or switch between your shared households.',
  profile: 'Manage your name, avatar color, email verification, and password.',
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();
  const { households, activeHousehold, loadHousehold } = useHousehold();
  const { id: routeHouseholdId, tab: routeTab } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('fairshare_sidebar_collapsed') === '1'
  );
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [pendingSettlements, setPendingSettlements] = useState(0);
  const [tourOpen, setTourOpen] = useState(
    () => !localStorage.getItem('fairshare_tour_done')
  );

  const navContainerRef = useRef(null);
  const itemRefs = useRef({});
  const [pillStyle, setPillStyle] = useState({ top: 0, height: 0, visible: false });

  const isHouseholdsPage = location.pathname === '/households';
  const isProfilePage = location.pathname === '/profile';
  const currentTab = isProfilePage
    ? 'profile'
    : isHouseholdsPage
    ? 'households'
    : routeTab || 'dashboard';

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

  const pendingJoinCount = useMemo(
    () =>
      (displayedHousehold?.joinRequests || []).filter(
        (r) => r.status === 'pending'
      ).length,
    [displayedHousehold]
  );

  // Fetch pending settlements count for sidebar badge
  const fetchPendingSettlements = useCallback(async () => {
    if (!targetHouseholdId) {
      setPendingSettlements(0);
      return;
    }
    try {
      const res = await api.get(`/households/${targetHouseholdId}/settlements`);
      const list = res.data?.data?.settlements || [];
      const count = list.filter(
        (s) =>
          s.status === 'pending' &&
          (String(s.toUser?._id || s.toUser) === String(user?._id) ||
            myRole === 'admin')
      ).length;
      setPendingSettlements(count);
    } catch {
      // Ignore badge fetch errors
    }
  }, [targetHouseholdId, user?._id, myRole]);

  useEffect(() => {
    fetchPendingSettlements();
  }, [fetchPendingSettlements, location.pathname]);

  // Scroll-reactive floating top bar + rAF-throttled Scroll Progress Ribbon
  useEffect(() => {
    let ticking = false;
    const updateScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 48);
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(
        docHeight > 0 ? Math.min(100, Math.max(0, (y / docHeight) * 100)) : 0
      );
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('fairshare_sidebar_collapsed', next ? '1' : '0');
      return next;
    });
  };

  const navItems = useMemo(
    () => [
      { id: 'dashboard', label: 'Dashboard', icon: Home },
      { id: 'expenses', label: 'Expenses', icon: ReceiptText },
      { id: 'balances', label: 'Balances', icon: Scale },
      {
        id: 'settlements',
        label: 'Settlements',
        icon: HandCoins,
        badge: pendingSettlements,
      },
      { id: 'recurring', label: 'Recurring', icon: Repeat },
      { id: 'chores', label: 'Chores', icon: ClipboardList },
      { id: 'shopping', label: 'Shopping', icon: ShoppingCart },
      {
        id: 'members',
        label: 'Members',
        icon: Users,
        badge: myRole === 'admin' ? pendingJoinCount : 0,
      },
      { id: 'budgets', label: 'Budgets', icon: PiggyBank },
      { id: 'activity', label: 'Activity', icon: History },
    ],
    [pendingSettlements, pendingJoinCount, myRole]
  );

  // Update sliding active pill geometry when route or collapsed state changes
  useLayoutEffect(() => {
    if (isHouseholdsPage || isProfilePage || !targetHouseholdId) {
      setPillStyle((p) => ({ ...p, visible: false }));
      return;
    }
    const activeId = routeTab || 'dashboard';
    const el = itemRefs.current[activeId];
    if (el) {
      setPillStyle({
        top: el.offsetTop,
        height: el.offsetHeight,
        visible: true,
      });
    } else {
      setPillStyle((p) => ({ ...p, visible: false }));
    }
  }, [currentTab, routeTab, isHouseholdsPage, isProfilePage, targetHouseholdId, collapsed, lang]);

  const handleLogout = () => {
    logout();
    toast.success('Signed out');
    navigate('/login');
  };

  const handleCopyInvite = async (e) => {
    if (!displayedHousehold?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(displayedHousehold.inviteCode);
      triggerCopySpark(e);
      setCopied(true);
      toast.success('Invite code copied!');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy invite code');
    }
  };

  const firstName = (user?.name || 'Friend').split(' ')[0];

  const renderSidebarContent = (isCollapsed = false) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Brand Header */}
        <Link
          to={targetHouseholdId ? `/households/${targetHouseholdId}/dashboard` : '/households'}
          onClick={() => setMobileOpen(false)}
          className="mb-4 flex flex-col items-center text-center"
        >
          <img
            src="/logo.jpg"
            alt="Fairshare — Manage House Expenses Together"
            className={`rounded-2xl bg-white object-contain shadow-glass-sm transition-all duration-200 ${
              isCollapsed ? 'h-11 w-11 p-1' : 'h-20 w-auto p-1.5'
            }`}
          />
        </Link>

        {/* Multi-Household Quick Switcher */}
        {!isCollapsed && (
          <div className="mb-4 space-y-1.5">
            {households.length > 0 && (
              <SelectDropdown
                ariaLabel="Switch household"
                icon={Building2}
                value={targetHouseholdId || ''}
                options={households.map((h) => ({
                  value: h._id,
                  label: h.name,
                }))}
                onChange={(nextId) => {
                  if (nextId) {
                    setMobileOpen(false);
                    navigate(`/households/${nextId}/${routeTab || 'dashboard'}`);
                  }
                }}
                buttonClassName="py-1.5 text-xs"
              />
            )}
            <Link
              to="/households"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-[11px] font-medium transition ${
                isHouseholdsPage
                  ? 'border-[#087F75]/25 bg-[#DDF4EE] text-[#087F75] dark:border-[#087F75]/40 dark:bg-[#087F75]/20 dark:text-[#2BB896]'
                  : 'border-[#E2E8F0] bg-white/60 text-[#526783] hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300'
              }`}
            >
              <span>{t('manageHouseholds')}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* Primary Single Navigation with Sliding Indicator Pill */}
        <nav
          ref={navContainerRef}
          className="relative space-y-1"
          aria-label="Main navigation"
        >
          {pillStyle.visible && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 rounded-xl bg-[#DDF4EE] shadow-glass-sm transition-[transform,height] duration-250 ease-out dark:bg-[#087F75]/25"
              style={{
                transform: `translateY(${pillStyle.top}px)`,
                height: `${pillStyle.height}px`,
              }}
            />
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            if (!targetHouseholdId) {
              return (
                <div
                  key={item.id}
                  title="Create or join a household first"
                  className={`flex cursor-not-allowed items-center rounded-xl py-2.5 text-sm font-medium text-[#64748B]/50 dark:text-slate-600 ${
                    isCollapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span>{item.label}</span>}
                </div>
              );
            }

            const to = `/households/${targetHouseholdId}/${item.id}`;
            const isActive =
              !isHouseholdsPage &&
              !isProfilePage &&
              (currentTab === item.id ||
                (item.id === 'dashboard' && !routeTab));

            return (
              <NavLink
                key={item.id}
                ref={(el) => {
                  itemRefs.current[item.id] = el;
                }}
                to={to}
                title={isCollapsed ? t(item.id) || item.label : undefined}
                onClick={() => setMobileOpen(false)}
                className={`relative z-10 flex items-center rounded-xl py-2.5 text-sm transition ${
                  isCollapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                } ${
                  isActive
                    ? 'font-semibold text-[#087F75] dark:text-[#2BB896]'
                    : 'font-medium text-[#526783] hover:bg-white/60 hover:text-[#172B4D] dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span>{t(item.id) || item.label}</span>}
                </span>
                {item.badge > 0 && (
                  <span
                    className={`flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white ${
                      isCollapsed ? 'absolute -right-0.5 -top-0.5 h-4 min-w-[16px]' : ''
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile & Sign Out */}
      <div className="mt-4 space-y-2 border-t border-[#E2E8F0]/80 pt-3 dark:border-slate-800">
        <Link
          to="/profile"
          title={isCollapsed ? user?.name : undefined}
          onClick={() => setMobileOpen(false)}
          className={`flex items-center rounded-2xl border border-[#E2E8F0] bg-white/80 py-2 transition hover:border-[#087F75]/40 dark:border-slate-800 dark:bg-slate-800/70 ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{
                backgroundColor:
                  user?.avatar && user.avatar.startsWith('#')
                    ? user.avatar
                    : '#087F75',
              }}
            >
              {getInitials(user?.name)}
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#172B4D] dark:text-white">
                  {user?.name}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-[#159B78]" />
                  <span className="capitalize">{myRole || 'Member'}</span>
                </p>
              </div>
            )}
          </div>
          {!isCollapsed && <ChevronRight className="h-4 w-4 shrink-0 text-[#64748B]" />}
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          title={isCollapsed ? t('signOut') : undefined}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white/70 px-3 py-2 text-sm font-medium text-[#526783] transition hover:border-[#E88775] hover:bg-[#E88775]/10 hover:text-[#B94635] dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:text-[#E88775]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>{t('signOut')}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="fairshare-canvas flex min-h-screen">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden shrink-0 p-4 pr-0 transition-[width] duration-250 ease-out lg:block ${
          collapsed ? 'w-24' : 'w-64'
        }`}
      >
        <div className="glass-sidebar relative sticky top-4 h-[calc(100vh-2rem)] rounded-3xl">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute -right-3 top-8 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#526783] shadow-sm transition hover:border-[#087F75] hover:text-[#087F75] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
          {renderSidebarContent(collapsed)}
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
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Normal Non-Sticky Header */}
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

          <div className="flex flex-wrap items-center gap-2">

                {/* Quick Expense Button */}
              {targetHouseholdId && displayedHousehold?.members?.length > 0 && (
                <Button
                  size="sm"
                  onClick={() => setQuickExpenseOpen(true)}
                  className="hidden rounded-full sm:inline-flex"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Quick Expense
                </Button>
              )}

              <NotificationBell />

              {/* Urdu / English RTL Toggle */}
              <button
                type="button"
                onClick={toggleLang}
                aria-label="Switch language"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#172B4D] shadow-glass-sm backdrop-blur-md transition hover:border-[#087F75]/40 dark:border-slate-800 dark:bg-slate-900/85 dark:text-slate-200"
              >
                <Languages className="h-3.5 w-3.5 text-[#087F75] dark:text-[#2BB896]" />
                <span>{lang === 'en' ? 'اردو' : 'EN'}</span>
              </button>

              {/* Onboarding Tour Button */}
              <button
                type="button"
                onClick={() => setTourOpen(true)}
                aria-label="Open guided tour"
                className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white/85 px-2.5 py-1.5 text-xs font-medium text-[#526783] shadow-glass-sm backdrop-blur-md transition hover:border-[#087F75]/40 hover:text-[#172B4D] dark:border-slate-800 dark:bg-slate-900/85 dark:text-slate-300"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{t('tour')}</span>
              </button>

              {/* Light / Dark Mode Pill Toggle (Dark Mode Wipe) */}
              <div
                role="group"
                aria-label="Theme switcher"
                className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-white/85 p-1 shadow-glass-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85"
              >
                <button
                  type="button"
                  onClick={(e) => theme === 'dark' && toggleTheme(e)}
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
                  onClick={(e) => theme === 'light' && toggleTheme(e)}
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

              {/* Morphing Household Invite Code Pill */}
              {displayedHousehold?.inviteCode && (
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  aria-label="Copy invite code"
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs shadow-glass-sm backdrop-blur-md transition-all duration-200 ${
                    copied
                      ? 'border-[#087F75]/40 bg-[#DDF4EE] font-semibold text-[#087F75] dark:bg-[#087F75]/30 dark:text-[#2BB896]'
                      : 'border-[#E2E8F0] bg-white/85 text-[#172B4D] hover:border-[#087F75]/40 dark:border-slate-800 dark:bg-slate-900/85 dark:text-white'
                  }`}
                >
                  {copied ? (
                    <>
                      <CheckmarkDraw size={14} />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <span className="hidden text-[#64748B] dark:text-slate-400 sm:inline">
                        Invite:
                      </span>
                      <span className="font-mono font-bold tracking-wider">
                        {displayedHousehold.inviteCode}
                      </span>
                      <Copy className="h-3.5 w-3.5 text-[#087F75] dark:text-[#2BB896]" />
                    </>
                  )}
                </button>
              )}
          </div>
        </header>

        {/* Compact Dynamic Island Pill on Scroll */}
        <div className="pointer-events-none sticky top-3 z-40 flex h-0 justify-center overflow-visible px-4">
          {scrolled && (
            <div className="menu-pop origin-top pointer-events-auto relative inline-flex h-10 items-center gap-2.5 rounded-full bg-[#101E33]/95 px-3.5 text-xs text-white shadow-[0_16px_40px_-8px_rgba(16,30,51,0.48),0_0_0_1px_rgba(43,184,150,0.35)] backdrop-blur-xl dark:bg-[#09121E]/95">
              {/* Glowing bottom scroll progress bar */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
                <div
                  className="absolute bottom-0 left-0 h-[3px] bg-gradient-to-r from-[#087F75] via-[#2BB896] to-[#42CFA8] shadow-[0_0_10px_rgba(43,184,150,0.85)] transition-[width] duration-75"
                  style={{ width: `${scrollProgress}%` }}
                />
              </div>

              <img
                src="/logo.jpg"
                alt="Fairshare"
                className="h-6 w-6 rounded-full bg-white object-contain p-0.5"
              />
              <span className="font-semibold capitalize text-[#42CFA8]">
                {t(currentTab) || currentTab}
              </span>

              <span className="h-4 w-px bg-white/15" />

              {targetHouseholdId && displayedHousehold?.members?.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuickExpenseOpen(true)}
                  aria-label="Quick add expense"
                  className="inline-flex items-center gap-1 rounded-full bg-[#087F75] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#0A9A8E]"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add</span>
                </button>
              )}

              <button
                type="button"
                onClick={(e) => toggleTheme(e)}
                aria-label="Toggle theme"
                className="rounded-full p-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                {theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-slate-200" />
                )}
              </button>

              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                aria-label="Scroll back to top"
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#42CFA8] transition hover:bg-white/20"
              >
                <ArrowUp className="h-3 w-3" />
                <span>{Math.round(scrollProgress)}%</span>
              </button>
            </div>
          )}
        </div>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-2 sm:px-6 lg:px-8 lg:pb-8">
          <Outlet />
        </main>
      </div>

      {/* Animated Mobile Bottom Dock */}
      {targetHouseholdId && (
        <nav
          aria-label="Mobile quick dock"
          className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-2xl border border-[#E2E8F0]/90 bg-white/90 px-2 py-1.5 shadow-xl backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/90 lg:hidden"
        >
          <NavLink
            to={`/households/${targetHouseholdId}/dashboard`}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[10px] font-medium transition ${
              currentTab === 'dashboard'
                ? 'text-[#087F75] dark:text-[#2BB896]'
                : 'text-[#64748B]'
            }`}
          >
            <Home className="h-4 w-4" />
            <span>Home</span>
          </NavLink>
          <NavLink
            to={`/households/${targetHouseholdId}/expenses`}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[10px] font-medium transition ${
              currentTab === 'expenses'
                ? 'text-[#087F75] dark:text-[#2BB896]'
                : 'text-[#64748B]'
            }`}
          >
            <ReceiptText className="h-4 w-4" />
            <span>Expenses</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setQuickExpenseOpen(true)}
            aria-label="Quick add expense"
            className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-[#087F75] text-white shadow-lg transition hover:scale-105 active:scale-95"
          >
            <Plus className="h-5 w-5" />
          </button>
          <NavLink
            to={`/households/${targetHouseholdId}/balances`}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[10px] font-medium transition ${
              currentTab === 'balances'
                ? 'text-[#087F75] dark:text-[#2BB896]'
                : 'text-[#64748B]'
            }`}
          >
            <Scale className="h-4 w-4" />
            <span>Balances</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[10px] font-medium text-[#64748B]"
          >
            <Menu className="h-4 w-4" />
            <span>More</span>
          </button>
        </nav>
      )}

      <OnboardingTourModal
        isOpen={tourOpen}
        onClose={() => setTourOpen(false)}
      />

      {targetHouseholdId && displayedHousehold?.members && (
        <SpeedDialFab
          onQuickExpense={() => setQuickExpenseOpen(true)}
          onNavigateTab={(tabId) =>
            navigate(`/households/${targetHouseholdId}/${tabId}`)
          }
        />
      )}

      {targetHouseholdId && displayedHousehold?.members && (
        <ExpenseFormModal
          isOpen={quickExpenseOpen}
          onClose={() => setQuickExpenseOpen(false)}
          householdId={targetHouseholdId}
          members={displayedHousehold.members}
          currentUserId={user?._id}
          customCategories={displayedHousehold.customCategories || []}
          onSaved={() => {
            loadHousehold(targetHouseholdId);
            fetchPendingSettlements();
          }}
        />
      )}
    </div>
  );
}
