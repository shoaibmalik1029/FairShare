const { computeNextRunDate } = require('../src/services/recurringService');

describe('Recurring Expense Scheduling', () => {
  test('computes next daily run date', () => {
    const start = new Date('2026-03-10T00:00:00.000Z');
    const next = computeNextRunDate(start, 'daily');
    expect(next.toISOString().slice(0, 10)).toBe('2026-03-11');
  });

  test('computes next weekly run date', () => {
    const start = new Date('2026-03-10T00:00:00.000Z');
    const next = computeNextRunDate(start, 'weekly');
    expect(next.toISOString().slice(0, 10)).toBe('2026-03-17');
  });

  test('computes next monthly run date clamped to dayOfMonth (1-28)', () => {
    const start = new Date(2026, 2, 15); // March 15, 2026
    const next = computeNextRunDate(start, 'monthly', 31);
    expect(next.getMonth()).toBe(3); // April
    expect(next.getDate()).toBe(28);
  });
});
