const SPARK_COLORS = ['#087F75', '#2BB896', '#42CFA8', '#F5B749'];

/**
 * Emits 8 tiny teal/mint particle sparks from the click coordinates.
 */
export function triggerCopySpark(event) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const x = event?.clientX ?? window.innerWidth / 2;
  const y = event?.clientY ?? 36;

  for (let i = 0; i < 8; i += 1) {
    const dot = document.createElement('span');
    const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.3;
    const dist = 18 + Math.random() * 14;
    const tx = Math.cos(angle) * dist;
    const ty = Math.sin(angle) * dist;

    dot.style.position = 'fixed';
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    dot.style.width = '5px';
    dot.style.height = '5px';
    dot.style.borderRadius = '9999px';
    dot.style.backgroundColor = SPARK_COLORS[i % SPARK_COLORS.length];
    dot.style.pointerEvents = 'none';
    dot.style.zIndex = '99999';
    dot.style.transform = 'translate(-50%, -50%) scale(1)';
    dot.style.transition =
      'transform 450ms cubic-bezier(0.22, 1, 0.36, 1), opacity 450ms ease';

    document.body.appendChild(dot);

    requestAnimationFrame(() => {
      dot.style.transform = `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0.2)`;
      dot.style.opacity = '0';
    });

    setTimeout(() => dot.remove(), 480);
  }
}
