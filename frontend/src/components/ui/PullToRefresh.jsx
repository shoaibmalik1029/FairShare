import { useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

/**
 * Elastic pull-to-refresh wrapper active when scrolled to the top of the page.
 */
export default function PullToRefresh({ onRefresh, children }) {
  const [pullY, setPullY] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startYRef = useRef(0);
  const pullingRef = useRef(false);

  const THRESHOLD = 64;

  const handleTouchStart = (e) => {
    if (window.scrollY > 4 || refreshing) return;
    startYRef.current = e.touches[0].clientY;
    pullingRef.current = true;
  };

  const handleTouchMove = (e) => {
    if (!pullingRef.current) return;
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0) {
      // Elastic resistance
      setPullY(Math.min(88, delta * 0.48));
    } else {
      pullingRef.current = false;
      setPullY(0);
    }
  };

  const handleTouchEnd = async () => {
    if (!pullingRef.current) return;
    pullingRef.current = false;
    if (pullY >= THRESHOLD && onRefresh) {
      setRefreshing(true);
      setPullY(44);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
        setPullY(0);
      }
    } else {
      setPullY(0);
    }
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {(pullY > 6 || refreshing) && (
        <div
          className="flex items-center justify-center overflow-hidden transition-all duration-200"
          style={{ height: `${pullY}px` }}
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-[#DDF4EE] px-3 py-1 text-xs font-semibold text-[#087F75] shadow-sm dark:bg-[#087F75]/25 dark:text-[#2BB896]">
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            {refreshing
              ? 'Refreshing...'
              : pullY >= THRESHOLD
              ? 'Release to refresh'
              : 'Pull to refresh'}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}
