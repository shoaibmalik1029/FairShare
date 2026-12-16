import { Inbox } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description = '',
  action = null,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E2E8F0] bg-white/60 px-6 py-10 text-center backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/40">
      <div className="mb-3 rounded-2xl bg-[#DDF4EE] p-3 text-[#087F75] dark:bg-[#087F75]/20 dark:text-[#2BB896]">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="text-base font-semibold text-[#172B4D] dark:text-white">
        {title}
      </h4>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-[#64748B] dark:text-slate-400">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
