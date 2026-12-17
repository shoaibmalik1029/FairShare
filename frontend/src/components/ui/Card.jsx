import { useRef, useState } from 'react';

export default function Card({
  children,
  className = '',
  spotlight = false,
  onMouseMove,
  onMouseLeave,
  style,
  ...props
}) {
  const cardRef = useRef(null);
  const [cursor, setCursor] = useState(null);

  const handleMouseMove = (e) => {
    if (spotlight && cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const rx = (y / rect.height - 0.5) * -3;
      const ry = (x / rect.width - 0.5) * 3;
      setCursor({ x, y, rx, ry });
    }
    onMouseMove?.(e);
  };

  const handleMouseLeave = (e) => {
    if (cursor) setCursor(null);
    onMouseLeave?.(e);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        ...(spotlight && cursor
          ? {
              transform: `perspective(800px) rotateX(${cursor.rx.toFixed(
                2
              )}deg) rotateY(${cursor.ry.toFixed(2)}deg)`,
            }
          : {}),
        ...style,
      }}
      className={`glass-surface relative overflow-hidden rounded-2xl p-5 transition-[colors,transform,box-shadow] duration-200 ${className}`}
      {...props}
    >
      {/* Border Beam: cursor-tracking edge glow */}
      {spotlight && cursor && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl p-[1.5px] transition-opacity duration-200"
            style={{
              background: `radial-gradient(180px circle at ${cursor.x}px ${cursor.y}px, rgba(43, 184, 150, 0.75), transparent 70%)`,
              WebkitMask:
                'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-200"
            style={{
              background: `radial-gradient(240px circle at ${cursor.x}px ${cursor.y}px, rgba(8, 127, 117, 0.11), transparent 70%)`,
            }}
          />
        </>
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
