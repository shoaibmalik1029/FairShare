import { useState } from 'react';
import { Building2, HandCoins, ReceiptText, Repeat } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';

const STEPS = [
  {
    icon: Building2,
    title: 'Households & Invite Codes',
    body: 'Create a flat or join one with a 6-character invite code. Admins can also add guest roommates without accounts.',
  },
  {
    icon: ReceiptText,
    title: 'Smart Expense Splits, OCR & Quick Entry',
    body: 'Split equally, by custom amounts, or percentages in PKR or foreign currencies. Attach receipts, scan totals with OCR, or type "Paid 1200 for pizza with Ali".',
  },
  {
    icon: HandCoins,
    title: 'Confirmed Settlements & Nudges',
    body: 'Balances are computed live. When a roommate logs a payment, balances update once the receiver confirms — and you can nudge debtors anytime.',
  },
  {
    icon: Repeat,
    title: 'Recurring Bills, Chores & Shopping',
    body: 'Automate monthly rent/Wi-Fi, rotate weekly chores fairly, maintain a shared shopping list, and export monthly PDF or JSON statements.',
  },
];

export default function OnboardingTourModal({ isOpen, onClose }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const Icon = current.icon;

  const handleFinish = () => {
    localStorage.setItem('fairshare_tour_done', '1');
    setStep(0);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleFinish} title="Welcome to Fairshare">
      <div className="space-y-5">
        <div className="flex items-start gap-4 rounded-2xl bg-[#EEF4F8]/80 p-4 dark:bg-slate-800/70">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#172B4D] dark:text-white">
              {current.title}
            </h3>
            <p className="mt-1 text-sm text-[#526783] dark:text-slate-300">
              {current.body}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            {STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-2 w-2 rounded-full ${
                  idx === step ? 'bg-[#087F75]' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="secondary" size="sm" onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            )}
            {step < STEPS.length - 1 ? (
              <Button size="sm" onClick={() => setStep((s) => s + 1)}>
                Next
              </Button>
            ) : (
              <Button size="sm" onClick={handleFinish}>
                Get Started
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
