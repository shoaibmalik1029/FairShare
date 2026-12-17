const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Mechanical odometer-style number display where each digit rolls vertically.
 */
export default function OdometerNumber({
  value = 0,
  formatter = (v) => String(v),
}) {
  const formatted = formatter(Number(value) || 0);

  return (
    <span className="inline-flex items-baseline tabular-nums">
      {formatted.split('').map((ch, idx) => {
        if (ch >= '0' && ch <= '9') {
          const digit = Number(ch);
          return (
            <span
              key={`d-${idx}`}
              className="relative inline-block h-[1.25em] overflow-hidden align-bottom"
            >
              <span
                className="flex flex-col transition-transform duration-500 ease-out"
                style={{ transform: `translateY(-${digit * 10}%)` }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="h-[1.25em] leading-[1.25em]">
                    {d}
                  </span>
                ))}
              </span>
            </span>
          );
        }
        return (
          <span key={`c-${idx}`} className="inline-block">
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        );
      })}
    </span>
  );
}
