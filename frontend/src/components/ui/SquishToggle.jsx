/**
 * Squishy spring toggle switch with horizontal mid-press stretch.
 */
export default function SquishToggle({
  checked = false,
  onChange,
  disabled = false,
  ariaLabel = 'Toggle',
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={`group relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#087F75]/40 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked
          ? 'bg-[#087F75] dark:bg-[#159B78]'
          : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`h-5 w-5 rounded-full bg-white shadow-sm transition-all duration-200 ease-out group-active:w-6 ${
          checked
            ? 'translate-x-5 group-active:translate-x-4'
            : 'translate-x-0'
        }`}
      />
    </button>
  );
}
