export default function Loader({ label = 'Loading...', fullScreen = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 ${
        fullScreen ? 'fairshare-canvas min-h-screen' : 'py-12'
      }`}
    >
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#087F75] border-t-transparent" />
      <p className="text-sm text-[#64748B] dark:text-slate-400">{label}</p>
    </div>
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="glass-surface skeleton-shimmer rounded-2xl p-5">
      <div className="mb-3 h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="mt-2.5 h-3 w-full rounded bg-slate-200/80 dark:bg-slate-800"
        />
      ))}
    </div>
  );
}

/**
 * Smoothly hands off from shimmer skeleton to animated loaded content.
 */
export function SkeletonHandoff({ loading, skeleton, children }) {
  if (loading) return skeleton;
  return <div className="handoff-enter">{children}</div>;
}
