export default function Card({ children, className = '', ...props }) {
  return (
    <div
      className={`glass-surface rounded-2xl p-5 transition-colors ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
