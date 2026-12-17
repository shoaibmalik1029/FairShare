import { useState } from 'react';
import {
  ClipboardList,
  HandCoins,
  Plus,
  ReceiptText,
  ShoppingCart,
} from 'lucide-react';

/**
 * Floating Speed-Dial FAB on desktop that fans out quick actions.
 */
export default function SpeedDialFab({
  onQuickExpense,
  onNavigateTab,
}) {
  const [open, setOpen] = useState(false);

  const actions = [
    {
      label: 'Add Expense',
      icon: ReceiptText,
      onClick: () => onQuickExpense?.(),
    },
    {
      label: 'Settlements',
      icon: HandCoins,
      onClick: () => onNavigateTab?.('settlements'),
    },
    {
      label: 'Chores Rota',
      icon: ClipboardList,
      onClick: () => onNavigateTab?.('chores'),
    },
    {
      label: 'Shopping List',
      icon: ShoppingCart,
      onClick: () => onNavigateTab?.('shopping'),
    },
  ];

  return (
    <div className="fixed bottom-6 right-6 z-40 hidden flex-col items-end gap-2.5 lg:flex">
      {open && (
        <div className="flex flex-col items-end gap-2">
          {actions.map((act, idx) => {
            const Icon = act.icon;
            return (
              <button
                key={act.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  act.onClick();
                }}
                style={{ '--stagger-i': actions.length - 1 - idx }}
                className="stagger-item inline-flex items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-white/95 px-4 py-2 text-xs font-semibold text-[#172B4D] shadow-lg backdrop-blur-md transition hover:border-[#087F75] hover:text-[#087F75] dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100"
              >
                <span>{act.label}</span>
                <Icon className="h-4 w-4 text-[#087F75] dark:text-[#2BB896]" />
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Quick actions menu"
        className="flex h-13 w-13 items-center justify-center rounded-full bg-[#087F75] p-3.5 text-white shadow-xl transition-transform duration-200 hover:bg-[#06675F] hover:scale-105 active:scale-95"
      >
        <Plus
          className={`h-6 w-6 transition-transform duration-200 ${
            open ? 'rotate-45' : ''
          }`}
        />
      </button>
    </div>
  );
}
