import { useEffect, useRef, useState } from 'react';

/**
 * Smoothly rolls a numeric value from its previous state to the target value.
 */
export default function RollingNumber({
  value = 0,
  formatter = (v) => String(v),
  duration = 480,
}) {
  const [display, setDisplay] = useState(Number(value) || 0);
  const prevRef = useRef(Number(value) || 0);

  useEffect(() => {
    const target = Number(value) || 0;
    const startVal = prevRef.current;
    if (startVal === target) {
      setDisplay(target);
      return undefined;
    }

    const reduceMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reduceMotion) {
      prevRef.current = target;
      setDisplay(target);
      return undefined;
    }

    let rafId = null;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (target - startVal) * eased);
      setDisplay(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      prevRef.current = target;
    };
  }, [value, duration]);

  return <>{formatter(display)}</>;
}
