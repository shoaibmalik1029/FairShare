import { useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

/**
 * Expandable search pill: compact icon button that smoothly expands into a full input.
 */
export default function SearchExpand({
  value,
  onChange,
  placeholder = 'Search...',
  className = '',
}) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);
  const expanded = focused || Boolean(value);

  return (
    <div
      onClick={() => {
        setFocused(true);
        inputRef.current?.focus();
      }}
      className={`relative flex h-10 cursor-text items-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-white/95 transition-[width,border-color,box-shadow] duration-250 ease-out dark:border-slate-700 dark:bg-slate-900 ${
        expanded
          ? 'w-full border-[#087F75] ring-2 ring-[#087F75]/15 sm:w-64'
          : 'w-10 hover:border-[#087F75]/50'
      } ${className}`}
    >
      <Search className="pointer-events-none absolute left-3 h-4 w-4 shrink-0 text-[#64748B]" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={expanded ? placeholder : ''}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value)}
        aria-label={placeholder}
        className={`h-full w-full bg-transparent pl-9 pr-8 text-sm text-[#172B4D] placeholder-[#64748B]/70 focus:outline-none dark:text-slate-100 ${
          expanded ? 'opacity-100' : 'cursor-pointer opacity-0'
        } transition-opacity duration-150`}
      />
      {value && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onChange('');
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute right-2 rounded-md p-1 text-[#64748B] hover:bg-slate-100 hover:text-[#172B4D] dark:hover:bg-slate-800"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
