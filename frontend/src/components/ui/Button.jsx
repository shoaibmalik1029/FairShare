export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  className = '',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-900 disabled:opacity-50 disabled:cursor-not-allowed';

  const variants = {
    primary:
      'bg-[#087F75] text-white hover:bg-[#06675F] focus:ring-[#087F75] shadow-sm',
    secondary:
      'bg-white/90 text-[#172B4D] border border-[#E2E8F0] hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-700 focus:ring-[#526783]',
    danger:
      'bg-[#D95D48] text-white hover:bg-[#C24C38] focus:ring-[#E88775] shadow-sm',
    success:
      'bg-[#087F75] text-white hover:bg-[#06675F] focus:ring-[#159B78] shadow-sm',
    ghost:
      'bg-transparent text-[#526783] hover:bg-[#DDF4EE]/60 hover:text-[#172B4D] dark:text-slate-300 dark:hover:bg-slate-800 focus:ring-[#087F75]',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}
