/**
 * Animated SVG checkmark that draws itself via stroke-dashoffset.
 */
export default function CheckmarkDraw({ size = 16, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path d="M5 13l4 4L19 7" className="checkmark-path" />
    </svg>
  );
}
