import { useRef, useState } from 'react';

/**
 * Origin-aware frosted-glass mini preview card shown on hovering/focusing a roommate's name.
 */
export default function MemberHoverCard({ member, children }) {
  const [open, setOpen] = useState(false);
  const timerRef = useRef(null);

  if (!member?.name) return children;

  const show = () => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setOpen(true), 150);
  };

  const hide = () => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setOpen(false), 100);
  };

  const initial = member.name.trim().charAt(0).toUpperCase() || 'M';

  return (
    <span
      className="relative inline-block"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      <span className="cursor-default underline decoration-[#087F75]/30 decoration-dotted underline-offset-2">
        {children}
      </span>

      {open && (
        <span className="menu-pop origin-bottom-left absolute bottom-full left-0 z-50 mb-2 flex w-56 items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white/95 p-3 text-left shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DDF4EE] text-xs font-bold text-[#087F75] dark:bg-[#087F75]/30 dark:text-[#2BB896]">
            {initial}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-[#172B4D] dark:text-white">
              {member.name}
            </span>
            {member.email && (
              <span className="block truncate text-[11px] text-[#64748B] dark:text-slate-400">
                {member.email}
              </span>
            )}
            {member.role && (
              <span className="mt-0.5 inline-block rounded-full bg-[#EEF4F8] px-2 py-0.5 text-[10px] font-medium capitalize text-[#526783] dark:bg-slate-800 dark:text-slate-300">
                {member.isGuest ? 'Guest' : member.role}
              </span>
            )}
          </span>
        </span>
      )}
    </span>
  );
}
