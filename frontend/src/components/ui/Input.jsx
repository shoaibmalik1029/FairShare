export default function Input({
  label,
  error,
  className = '',
  id,
  ...props
}) {
  const inputId = id || props.name;
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-[#172B4D] dark:text-slate-300"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full rounded-xl border bg-white/95 px-3.5 py-2.5 text-sm text-[#172B4D] placeholder-[#64748B]/70 transition focus:border-[#087F75] focus:outline-none focus:ring-2 focus:ring-[#087F75]/20 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500 ${
          error
            ? 'border-[#E88775] dark:border-[#E88775]'
            : 'border-[#E2E8F0] dark:border-slate-700'
        } ${className}`}
        {...props}
      />
      {error && (
        <p className="mt-1 text-xs text-[#C94F3B] dark:text-[#E88775]">{error}</p>
      )}
    </div>
  );
}
