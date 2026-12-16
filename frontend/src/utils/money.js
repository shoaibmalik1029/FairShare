/**
 * Money helpers: backend stores integer paisa; UI displays "Rs. 1,200.00".
 */

export function formatPaisa(paisa) {
  const value = Number(paisa) || 0;
  const sign = value < 0 ? '-' : '';
  const formatted = (Math.abs(value) / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}Rs. ${formatted}`;
}

export function formatSignedPaisa(paisa) {
  const value = Number(paisa) || 0;
  if (value > 0) return `+${formatPaisa(value)}`;
  return formatPaisa(value);
}

export function formatCompactRs(paisa) {
  const rupees = Math.round((Number(paisa) || 0) / 100);
  if (rupees >= 1000) {
    const k = rupees / 1000;
    const label = Number.isInteger(k) ? String(k) : k.toFixed(1).replace(/\.0$/, '');
    return `Rs. ${label}k`;
  }
  return `Rs. ${rupees.toLocaleString('en-US')}`;
}

export function rupeesToPaisa(rupeesInput) {
  const num = Number(rupeesInput);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function paisaToRupees(paisa) {
  const value = Number(paisa) || 0;
  return (value / 100).toFixed(2);
}
