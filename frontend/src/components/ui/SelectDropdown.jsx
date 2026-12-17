import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import CheckmarkDraw from './CheckmarkDraw';

/**
 * Origin-aware frosted-glass dropdown menu replacing boring native <select> elements.
 * Automatically flips upward if space below is tight and animates from its trigger origin.
 */
export default function SelectDropdown({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  icon: LeadingIcon = null,
  className = '',
  buttonClassName = '',
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState('bottom'); // 'bottom' | 'top'
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  const selectedOption = options.find((o) => String(o.value) === String(value));

  const toggleOpen = () => {
    if (!open && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setPlacement(spaceBelow < 220 && rect.top > 220 ? 'top' : 'bottom');
      const idx = options.findIndex((o) => String(o.value) === String(value));
      setActiveIndex(idx >= 0 ? idx : 0);
    }
    setOpen((v) => !v);
  };

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleKeyDown = (e) => {
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        toggleOpen();
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % Math.max(1, options.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) =>
        (i - 1 + Math.max(1, options.length)) % Math.max(1, options.length)
      );
    } else if (e.key === 'Enter' && options[activeIndex]) {
      e.preventDefault();
      onChange(options[activeIndex].value);
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white/95 px-3.5 py-2 text-left text-sm text-[#172B4D] shadow-sm transition hover:border-[#087F75]/50 focus:border-[#087F75] focus:outline-none focus:ring-2 focus:ring-[#087F75]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${buttonClassName}`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {LeadingIcon && (
            <LeadingIcon className="h-4 w-4 shrink-0 text-[#087F75] dark:text-[#2BB896]" />
          )}
          {selectedOption?.color && (
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: selectedOption.color }}
            />
          )}
          <span className="truncate font-medium">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#087F75]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`menu-pop absolute z-50 w-full min-w-[180px] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white/95 p-1.5 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95 ${
            placement === 'top'
              ? 'bottom-full mb-1.5 origin-bottom'
              : 'top-full mt-1.5 origin-top'
          }`}
        >
          <div className="max-h-60 space-y-0.5 overflow-y-auto">
            {options.map((opt, idx) => {
              const isSelected = String(opt.value) === String(value);
              const isActive = idx === activeIndex;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${
                    isSelected
                      ? 'bg-[#DDF4EE] font-semibold text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]'
                      : isActive
                      ? 'bg-[#EEF4F8] text-[#172B4D] dark:bg-slate-800 dark:text-white'
                      : 'text-[#526783] hover:bg-[#EEF4F8]/70 dark:text-slate-300 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 truncate">
                    {opt.color && (
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: opt.color }}
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {isSelected && <CheckmarkDraw size={15} />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
