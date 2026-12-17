import { useRef, useState } from 'react';

/**
 * Horizontal swipe wrapper for list cards:
 * - Swipe left past threshold -> triggers `onSwipeLeft` (e.g. Delete)
 * - Swipe right past threshold -> triggers `onSwipeRight` (e.g. Quick action / Toggle)
 */
export default function SwipeableRow({
  children,
  onSwipeLeft,
  onSwipeRight,
  leftLabel = 'Delete',
  rightLabel = 'Action',
  disabled = false,
}) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lockedRef = useRef(null); // 'x' | 'y' | null

  const THRESHOLD = 72;

  const handlePointerDown = (e) => {
    if (disabled) return;
    if (e.target.closest('button, a, input, select')) return;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    lockedRef.current = null;
    setDragging(true);
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    const deltaX = e.clientX - startXRef.current;
    const deltaY = e.clientY - startYRef.current;

    if (!lockedRef.current) {
      if (Math.abs(deltaX) > 6 || Math.abs(deltaY) > 6) {
        lockedRef.current = Math.abs(deltaX) > Math.abs(deltaY) ? 'x' : 'y';
      }
    }

    if (lockedRef.current !== 'x') return;
    const minX = onSwipeLeft ? -110 : 0;
    const maxX = onSwipeRight ? 110 : 0;
    setDx(Math.max(minX, Math.min(maxX, deltaX)));
  };

  const finishSwipe = () => {
    if (!dragging) return;
    setDragging(false);
    if (dx <= -THRESHOLD && onSwipeLeft) {
      onSwipeLeft();
    } else if (dx >= THRESHOLD && onSwipeRight) {
      onSwipeRight();
    }
    setDx(0);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Revealed background actions */}
      {onSwipeRight && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center bg-[#087F75] px-5 text-xs font-semibold text-white transition-opacity"
          style={{ opacity: dx > 12 ? Math.min(1, dx / THRESHOLD) : 0 }}
        >
          {rightLabel}
        </div>
      )}
      {onSwipeLeft && (
        <div
          className="pointer-events-none absolute inset-y-0 right-0 flex items-center bg-[#D95D48] px-5 text-xs font-semibold text-white transition-opacity"
          style={{ opacity: dx < -12 ? Math.min(1, -dx / THRESHOLD) : 0 }}
        >
          {leftLabel}
        </div>
      )}

      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        onPointerLeave={finishSwipe}
        style={{
          transform: `translate3d(${dx}px, 0, 0)`,
          transition: dragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          touchAction: 'pan-y',
        }}
      >
        {children}
      </div>
    </div>
  );
}
