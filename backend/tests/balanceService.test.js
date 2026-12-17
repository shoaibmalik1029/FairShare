const { computeBalances, simplifyDebts } = require('../src/services/balanceService');
const { calculateSplits } = require('../src/utils/money');

const members = [
  { userId: 'u1', name: 'Ayesha' },
  { userId: 'u2', name: 'Bilal' },
  { userId: 'u3', name: 'Sara' },
];
const memberIds = members.map((m) => m.userId);

describe('Balance Engine & Split Calculations', () => {
  test('1. Equal split among 3 members (divisible amount)', () => {
    // Ayesha pays Rs. 300.00 (30000 paisa) split equally
    const splits = calculateSplits(30000, 'equal', [], memberIds);
    expect(splits).toEqual([
      { userId: 'u1', share: 10000 },
      { userId: 'u2', share: 10000 },
      { userId: 'u3', share: 10000 },
    ]);

    const { balances, simplifiedDebts } = computeBalances(
      members,
      [{ amount: 30000, paidBy: 'u1', splits }],
      []
    );

    expect(balances).toEqual([
      { userId: 'u1', name: 'Ayesha', net: 20000 },
      { userId: 'u2', name: 'Bilal', net: -10000 },
      { userId: 'u3', name: 'Sara', net: -10000 },
    ]);
    expect(simplifiedDebts).toEqual([
      {
        from: { userId: 'u2', name: 'Bilal' },
        to: { userId: 'u1', name: 'Ayesha' },
        amount: 10000,
      },
      {
        from: { userId: 'u3', name: 'Sara' },
        to: { userId: 'u1', name: 'Ayesha' },
        amount: 10000,
      },
    ]);
  });

  test('2. Custom uneven split', () => {
    // Bilal pays Rs. 500.00 (50000 paisa): u1=25000, u2=15000, u3=10000
    const splits = calculateSplits(
      50000,
      'custom',
      [
        { userId: 'u1', share: 25000 },
        { userId: 'u2', share: 15000 },
        { userId: 'u3', share: 10000 },
      ],
      memberIds
    );

    const { balances, simplifiedDebts } = computeBalances(
      members,
      [{ amount: 50000, paidBy: 'u2', splits }],
      []
    );

    expect(balances).toEqual([
      { userId: 'u1', name: 'Ayesha', net: -25000 },
      { userId: 'u2', name: 'Bilal', net: 35000 },
      { userId: 'u3', name: 'Sara', net: -10000 },
    ]);
    expect(simplifiedDebts).toEqual([
      {
        from: { userId: 'u1', name: 'Ayesha' },
        to: { userId: 'u2', name: 'Bilal' },
        amount: 25000,
      },
      {
        from: { userId: 'u3', name: 'Sara' },
        to: { userId: 'u2', name: 'Bilal' },
        amount: 10000,
      },
    ]);
  });

  test('3. Percentage split (50% / 30% / 20%)', () => {
    // Sara pays Rs. 1,000.00 (100000 paisa)
    const splits = calculateSplits(
      100000,
      'percentage',
      [
        { userId: 'u1', percentage: 50 },
        { userId: 'u2', percentage: 30 },
        { userId: 'u3', percentage: 20 },
      ],
      memberIds
    );
    expect(splits).toEqual([
      { userId: 'u1', share: 50000 },
      { userId: 'u2', share: 30000 },
      { userId: 'u3', share: 20000 },
    ]);

    const { balances } = computeBalances(
      members,
      [{ amount: 100000, paidBy: 'u3', splits }],
      []
    );

    expect(balances).toEqual([
      { userId: 'u1', name: 'Ayesha', net: -50000 },
      { userId: 'u2', name: 'Bilal', net: -30000 },
      { userId: 'u3', name: 'Sara', net: 80000 },
    ]);
  });

  test('4. Settlement reduces and clears a debt', () => {
    const expenses = [
      {
        amount: 30000,
        paidBy: 'u1',
        splits: [
          { userId: 'u1', share: 10000 },
          { userId: 'u2', share: 10000 },
          { userId: 'u3', share: 10000 },
        ],
      },
    ];
    // Bilal pays Ayesha Rs. 60.00 (partial) and Sara pays Ayesha Rs. 100.00 (full)
    const settlements = [
      { fromUser: 'u2', toUser: 'u1', amount: 6000 },
      { fromUser: 'u3', toUser: 'u1', amount: 10000 },
    ];

    const { balances, simplifiedDebts } = computeBalances(
      members,
      expenses,
      settlements
    );

    expect(balances).toEqual([
      { userId: 'u1', name: 'Ayesha', net: 4000 },
      { userId: 'u2', name: 'Bilal', net: -4000 },
      { userId: 'u3', name: 'Sara', net: 0 },
    ]);
    expect(simplifiedDebts).toEqual([
      {
        from: { userId: 'u2', name: 'Bilal' },
        to: { userId: 'u1', name: 'Ayesha' },
        amount: 4000,
      },
    ]);
  });

  test('5. Circular debts simplify to zero or minimal transfers', () => {
    // u1 pays 10000 for u2; u2 pays 10000 for u3; u3 pays 10000 for u1 -> pure cycle cancels out
    const cycleExpenses = [
      {
        amount: 10000,
        paidBy: 'u1',
        splits: [{ userId: 'u2', share: 10000 }],
      },
      {
        amount: 10000,
        paidBy: 'u2',
        splits: [{ userId: 'u3', share: 10000 }],
      },
      {
        amount: 10000,
        paidBy: 'u3',
        splits: [{ userId: 'u1', share: 10000 }],
      },
    ];

    const cycleResult = computeBalances(members, cycleExpenses, []);
    expect(cycleResult.balances.every((b) => b.net === 0)).toBe(true);
    expect(cycleResult.simplifiedDebts).toEqual([]);

    // Asymmetric chain: u1 -> u2 (10000), u2 -> u3 (15000) => simplifies to u1 -> u3 (10000), u2 -> u3 (5000)
    const chainSimplified = simplifyDebts([
      { userId: 'u1', name: 'Ayesha', net: -10000 },
      { userId: 'u2', name: 'Bilal', net: -5000 },
      { userId: 'u3', name: 'Sara', net: 15000 },
    ]);
    expect(chainSimplified).toEqual([
      {
        from: { userId: 'u1', name: 'Ayesha' },
        to: { userId: 'u3', name: 'Sara' },
        amount: 10000,
      },
      {
        from: { userId: 'u2', name: 'Bilal' },
        to: { userId: 'u3', name: 'Sara' },
        amount: 5000,
      },
    ]);
  });

  test('6. Rounding with 3 people on Rs. 100.00 (10000 paisa)', () => {
    const equalSplits = calculateSplits(10000, 'equal', [], memberIds);
    expect(equalSplits).toEqual([
      { userId: 'u1', share: 3334 },
      { userId: 'u2', share: 3333 },
      { userId: 'u3', share: 3333 },
    ]);
    expect(equalSplits.reduce((s, x) => s + x.share, 0)).toBe(10000);

    const { balances, simplifiedDebts } = computeBalances(
      members,
      [{ amount: 10000, paidBy: 'u1', splits: equalSplits }],
      []
    );
    const totalNet = balances.reduce((s, b) => s + b.net, 0);
    expect(totalNet).toBe(0);
    expect(balances).toEqual([
      { userId: 'u1', name: 'Ayesha', net: 6666 },
      { userId: 'u2', name: 'Bilal', net: -3333 },
      { userId: 'u3', name: 'Sara', net: -3333 },
    ]);
    expect(simplifiedDebts.reduce((s, t) => s + t.amount, 0)).toBe(6666);
  });

  test('7. Pending and rejected settlements do not affect balances; confirmed ones do', () => {
    const expenses = [
      {
        amount: 30000,
        paidBy: 'u1',
        splits: [
          { userId: 'u1', share: 10000 },
          { userId: 'u2', share: 10000 },
          { userId: 'u3', share: 10000 },
        ],
      },
    ];

    const settlements = [
      { fromUser: 'u2', toUser: 'u1', amount: 10000, status: 'pending' },
      { fromUser: 'u3', toUser: 'u1', amount: 10000, status: 'rejected' },
      { fromUser: 'u2', toUser: 'u1', amount: 4000, status: 'confirmed' },
    ];

    const { balances, simplifiedDebts } = computeBalances(
      members,
      expenses,
      settlements
    );

    // Only u2 -> u1 (4000 confirmed) should reduce balances
    expect(balances).toEqual([
      { userId: 'u1', name: 'Ayesha', net: 16000 },
      { userId: 'u2', name: 'Bilal', net: -6000 },
      { userId: 'u3', name: 'Sara', net: -10000 },
    ]);
    expect(simplifiedDebts).toEqual([
      {
        from: { userId: 'u3', name: 'Sara' },
        to: { userId: 'u1', name: 'Ayesha' },
        amount: 10000,
      },
      {
        from: { userId: 'u2', name: 'Bilal' },
        to: { userId: 'u1', name: 'Ayesha' },
        amount: 6000,
      },
    ]);
  });
});
