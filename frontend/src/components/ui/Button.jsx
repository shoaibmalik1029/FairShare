import { useRef, useState } from 'react';
import CheckmarkDraw from './CheckmarkDraw';

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  success = false,
  magnetic,
  className = '',
  onMouseMove,
  onMouseLeave,
  onMouseDown,
  ...props
}) {
  const btnRef = useRef(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [ripples, setRipples] = useState([]);

  const isMagnetic =
    magnetic !== undefined
      ? magnetic
      : variant === 'primary' || variant === 'danger' || variant === 'success';

  const handleMouseMove = (e) => {
    if (isMagnetic && !disabled && !loading && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const relX = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2);
      const relY = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2);
      setOffset({
        x: Math.max(-4, Math.min(4, relX * 4)),
        y: Math.max(-4, Math.min(4, relY * 4)),
      });
    }
    onMouseMove?.(e);
  };

  const handleMouseLeave = (e) => {
    if (offset.x !== 0 || offset.y !== 0) {
      setOffset({ x: 0, y: 0 });
    }
    onMouseLeave?.(e);
  };

  const handleMouseDown = (e) => {
    if (!disabled && !loading && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const id = Date.now() + Math.random();
      const sizePx = Math.max(rect.width, rect.height);
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setRipples((prev) => [...prev.slice(-2), { id, x, y, size: sizePx }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 500);
    }
    onMouseDown?.(e);
  };

  const base =
    'relative overflow-hidden inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-[background-color,box-shadow,transform,opacity] duration-150 ease-out focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-900 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98]';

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
      ref={btnRef}
      type={type}
      disabled={disabled || loading}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      style={
        isMagnetic && (offset.x !== 0 || offset.y !== 0)
          ? { transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }
          : undefined
      }
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          className="btn-ripple"
          style={{
            left: `${r.x}px`,
            top: `${r.y}px`,
            width: `${r.size}px`,
            height: `${r.size}px`,
          }}
        />
      ))}
      {loading && (
        <>
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          <span className="btn-progress-bar" aria-hidden="true" />
        </>
      )}
      {!loading && success && <CheckmarkDraw size={15} />}
      {children}
    </button>
  );
}
