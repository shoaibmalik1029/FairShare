const path = require('path');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

// Load environment variables from backend/.env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const { connectDB } = require('../config/db');
const {
  User,
  Household,
  Expense,
  Settlement,
  ActivityLog,
} = require('../models');

/**
 * Splits an integer paisa amount equally among users.
 * Any remainder paisa from integer division is distributed 1 paisa at a time
 * to the first few users so that the shares sum EXACTLY to `amount`.
 */
function buildEqualSplits(amount, userIds) {
  const count = userIds.length;
  const baseShare = Math.floor(amount / count);
  const remainder = amount % count;

  return userIds.map((userId, index) => ({
    userId,
    share: baseShare + (index < remainder ? 1 : 0),
  }));
}

/**
 * Splits an integer paisa amount by percentage weights (e.g. [50, 30, 20]).
 * Percentages must sum to 100. Any rounding remainder is assigned to the last user
 * so that the integer paisa shares sum EXACTLY to `amount`.
 */
function buildPercentageSplits(amount, entries) {
  let allocated = 0;

  return entries.map((entry, index) => {
    const isLast = index === entries.length - 1;
    const share = isLast
      ? amount - allocated
      : Math.floor((amount * entry.percent) / 100);
    allocated += share;

    return {
      userId: entry.userId,
      share,
    };
  });
}

/**
 * Returns a Date object `daysAgo` days before now.
 */
function daysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(12, 0, 0, 0);
  return d;
}

async function seedDatabase() {
  try {
    await connectDB();

    // 1. Clear all existing collections so seeding is repeatable
    console.log('[Seed] Clearing existing collections...');
    await Promise.all([
      User.deleteMany({}),
      Household.deleteMany({}),
      Expense.deleteMany({}),
      Settlement.deleteMany({}),
      ActivityLog.deleteMany({}),
    ]);

    // 2. Create 3 demo users with bcrypt-hashed password "Password123"
    console.log('[Seed] Creating 3 demo users...');
    const passwordHash = await bcrypt.hash('Password123', 10);

    const [demo1, demo2, demo3] = await User.insertMany([
      {
        name: 'Ayesha Khan',
        email: 'demo1@example.com',
        passwordHash,
      },
      {
        name: 'Bilal Ahmed',
        email: 'demo2@example.com',
        passwordHash,
      },
      {
        name: 'Sara Raza',
        email: 'demo3@example.com',
        passwordHash,
      },
    ]);

    const memberIds = [demo1._id, demo2._id, demo3._id];

    // 3. Create 1 household "Flat 12" with invite code ABC123
    console.log('[Seed] Creating household "Flat 12"...');
    const household = await Household.create({
      name: 'Flat 12',
      inviteCode: 'ABC123',
      autoApprove: false,
      adminId: demo1._id,
      members: [
        { userId: demo1._id, role: 'admin', joinedAt: daysAgo(95) },
        { userId: demo2._id, role: 'member', joinedAt: daysAgo(94) },
        { userId: demo3._id, role: 'member', joinedAt: daysAgo(93) },
      ],
      joinRequests: [],
      budgets: [
        { category: 'Rent', monthlyLimit: 6000000 }, // Rs. 60,000.00
        { category: 'Groceries', monthlyLimit: 2500000 }, // Rs. 25,000.00
        { category: 'Utilities', monthlyLimit: 1500000 }, // Rs. 15,000.00
        { category: 'Internet', monthlyLimit: 500000 }, // Rs. 5,000.00
        { category: 'Food', monthlyLimit: 1200000 }, // Rs. 12,000.00
        { category: 'Transport', monthlyLimit: 600000 }, // Rs. 6,000.00
        { category: 'Entertainment', monthlyLimit: 500000 }, // Rs. 5,000.00
        { category: 'Other', monthlyLimit: 400000 }, // Rs. 4,000.00
      ],
    });

    // 4. Create 15 realistic expenses over the last 3 months (all amounts in integer paisa)
    console.log('[Seed] Creating 15 expenses...');
    const expensesData = [
      // ~3 months ago
      {
        title: 'Monthly Apartment Rent (Month 1)',
        amount: 6000000, // Rs. 60,000.00
        category: 'Rent',
        paidBy: demo1._id,
        splitType: 'equal',
        splits: buildEqualSplits(6000000, memberIds),
        date: daysAgo(85),
        createdBy: demo1._id,
        note: 'Paid to landlord via bank transfer',
      },
      {
        title: 'Fiber Internet Bill (Month 1)',
        amount: 450000, // Rs. 4,500.00
        category: 'Internet',
        paidBy: demo2._id,
        splitType: 'equal',
        splits: buildEqualSplits(450000, memberIds),
        date: daysAgo(80),
        createdBy: demo2._id,
        note: '50 Mbps unlimited fiber',
      },
      {
        title: 'Weekly Supermarket Groceries',
        amount: 845000, // Rs. 8,450.00
        category: 'Groceries',
        paidBy: demo3._id,
        splitType: 'equal',
        splits: buildEqualSplits(845000, memberIds),
        date: daysAgo(74),
        createdBy: demo3._id,
        note: 'Rice, oil, veggies, milk, bread',
      },
      {
        title: 'Electricity Bill (Month 1)',
        amount: 1120000, // Rs. 11,200.00
        category: 'Utilities',
        paidBy: demo1._id,
        splitType: 'percentage',
        splits: buildPercentageSplits(1120000, [
          { userId: demo1._id, percent: 40 },
          { userId: demo2._id, percent: 30 },
          { userId: demo3._id, percent: 30 },
        ]),
        date: daysAgo(68),
        createdBy: demo1._id,
        note: 'Master room AC weighted at 40%',
      },
      {
        title: 'Pizza Night & Drinks',
        amount: 360000, // Rs. 3,600.00
        category: 'Food',
        paidBy: demo2._id,
        splitType: 'custom',
        splits: [
          { userId: demo1._id, share: 100000 },
          { userId: demo2._id, share: 140000 },
          { userId: demo3._id, share: 120000 },
        ],
        date: daysAgo(62),
        createdBy: demo2._id,
        note: 'Custom split based on slices ordered',
      },

      // ~2 months ago
      {
        title: 'Monthly Apartment Rent (Month 2)',
        amount: 6000000, // Rs. 60,000.00
        category: 'Rent',
        paidBy: demo1._id,
        splitType: 'equal',
        splits: buildEqualSplits(6000000, memberIds),
        date: daysAgo(55),
        createdBy: demo1._id,
        note: 'Month 2 rent transfer',
      },
      {
        title: 'Gas & Water Charges',
        amount: 325000, // Rs. 3,250.00
        category: 'Utilities',
        paidBy: demo3._id,
        splitType: 'equal',
        splits: buildEqualSplits(325000, memberIds),
        date: daysAgo(49),
        createdBy: demo3._id,
        note: 'Monthly gas and water tank bill',
      },
      {
        title: 'Bulk Pantry & Cleaning Supplies',
        amount: 675000, // Rs. 6,750.00
        category: 'Groceries',
        paidBy: demo2._id,
        splitType: 'percentage',
        splits: buildPercentageSplits(675000, [
          { userId: demo1._id, percent: 34 },
          { userId: demo2._id, percent: 33 },
          { userId: demo3._id, percent: 33 },
        ]),
        date: daysAgo(43),
        createdBy: demo2._id,
        note: 'Detergent, dish soap, spices, tea',
      },
      {
        title: 'Shared Ride to Airport',
        amount: 240000, // Rs. 2,400.00
        category: 'Transport',
        paidBy: demo1._id,
        splitType: 'custom',
        splits: [
          { userId: demo1._id, share: 120000 },
          { userId: demo2._id, share: 120000 },
          { userId: demo3._id, share: 0 },
        ],
        date: daysAgo(37),
        createdBy: demo1._id,
        note: 'Ayesha and Bilal shared cab',
      },
      {
        title: 'Streaming & Board Game Night',
        amount: 195000, // Rs. 1,950.00
        category: 'Entertainment',
        paidBy: demo3._id,
        splitType: 'equal',
        splits: buildEqualSplits(195000, memberIds),
        date: daysAgo(32),
        createdBy: demo3._id,
        note: 'Movie rental and snacks',
      },

      // ~1 month ago / current month
      {
        title: 'Monthly Apartment Rent (Month 3)',
        amount: 6000000, // Rs. 60,000.00
        category: 'Rent',
        paidBy: demo1._id,
        splitType: 'equal',
        splits: buildEqualSplits(6000000, memberIds),
        date: daysAgo(25),
        createdBy: demo1._id,
        note: 'Current month rent',
      },
      {
        title: 'Fiber Internet Bill (Month 3)',
        amount: 450000, // Rs. 4,500.00
        category: 'Internet',
        paidBy: demo2._id,
        splitType: 'equal',
        splits: buildEqualSplits(450000, memberIds),
        date: daysAgo(19),
        createdBy: demo2._id,
        note: 'Monthly fiber internet renewal',
      },
      {
        title: 'Fresh Fruits, Meat & Dairy',
        amount: 780000, // Rs. 7,800.00
        category: 'Groceries',
        paidBy: demo3._id,
        splitType: 'custom',
        splits: [
          { userId: demo1._id, share: 280000 },
          { userId: demo2._id, share: 250000 },
          { userId: demo3._id, share: 250000 },
        ],
        date: daysAgo(14),
        createdBy: demo3._id,
        note: 'Extra protein items for Ayesha',
      },
      {
        title: 'Takeout Biryani & Kebabs',
        amount: 420000, // Rs. 4,200.00
        category: 'Food',
        paidBy: demo2._id,
        splitType: 'percentage',
        splits: buildPercentageSplits(420000, [
          { userId: demo1._id, percent: 30 },
          { userId: demo2._id, percent: 40 },
          { userId: demo3._id, percent: 30 },
        ]),
        date: daysAgo(8),
        createdBy: demo2._id,
        note: 'Weekend dinner order',
      },
      {
        title: 'Kitchen Sink Plumber Repair',
        amount: 250000, // Rs. 2,500.00
        category: 'Other',
        paidBy: demo1._id,
        splitType: 'equal',
        splits: buildEqualSplits(250000, memberIds),
        date: daysAgo(3),
        createdBy: demo1._id,
        note: 'Replaced leaking pipe valve',
      },
    ];

    const expenses = await Expense.create(
      expensesData.map((exp) => ({
        ...exp,
        householdId: household._id,
      }))
    );

    // 5. Create 3 settlements
    console.log('[Seed] Creating 3 settlements...');
    const settlements = await Settlement.create([
      {
        householdId: household._id,
        fromUser: demo2._id,
        toUser: demo1._id,
        amount: 2000000, // Rs. 20,000.00
        note: 'Month 1 rent share bank transfer',
        date: daysAgo(78),
      },
      {
        householdId: household._id,
        fromUser: demo3._id,
        toUser: demo1._id,
        amount: 2000000, // Rs. 20,000.00
        note: 'Month 2 rent settlement',
        date: daysAgo(50),
      },
      {
        householdId: household._id,
        fromUser: demo2._id,
        toUser: demo1._id,
        amount: 1500000, // Rs. 15,000.00
        note: 'Partial settlement for Month 2 & 3',
        date: daysAgo(15),
      },
    ]);

    // 6. Create 10 activity log entries
    console.log('[Seed] Creating 10 activity log entries...');
    await ActivityLog.create([
      {
        householdId: household._id,
        userId: demo1._id,
        action: 'HOUSEHOLD_CREATED',
        refType: 'Household',
        refId: household._id,
        message: 'Ayesha Khan created household "Flat 12"',
      },
      {
        householdId: household._id,
        userId: demo2._id,
        action: 'MEMBER_JOINED',
        refType: 'Member',
        refId: demo2._id,
        message: 'Bilal Ahmed joined Flat 12',
      },
      {
        householdId: household._id,
        userId: demo3._id,
        action: 'MEMBER_JOINED',
        refType: 'Member',
        refId: demo3._id,
        message: 'Sara Raza joined Flat 12',
      },
      {
        householdId: household._id,
        userId: demo1._id,
        action: 'EXPENSE_ADDED',
        refType: 'Expense',
        refId: expenses[0]._id,
        message: 'Ayesha Khan added "Monthly Apartment Rent (Month 1)" (Rs. 60,000.00)',
      },
      {
        householdId: household._id,
        userId: demo2._id,
        action: 'SETTLEMENT_RECORDED',
        refType: 'Settlement',
        refId: settlements[0]._id,
        message: 'Bilal Ahmed paid Ayesha Khan Rs. 20,000.00',
      },
      {
        householdId: household._id,
        userId: demo1._id,
        action: 'EXPENSE_ADDED',
        refType: 'Expense',
        refId: expenses[5]._id,
        message: 'Ayesha Khan added "Monthly Apartment Rent (Month 2)" (Rs. 60,000.00)',
      },
      {
        householdId: household._id,
        userId: demo3._id,
        action: 'SETTLEMENT_RECORDED',
        refType: 'Settlement',
        refId: settlements[1]._id,
        message: 'Sara Raza paid Ayesha Khan Rs. 20,000.00',
      },
      {
        householdId: household._id,
        userId: demo2._id,
        action: 'SETTLEMENT_RECORDED',
        refType: 'Settlement',
        refId: settlements[2]._id,
        message: 'Bilal Ahmed paid Ayesha Khan Rs. 15,000.00',
      },
      {
        householdId: household._id,
        userId: demo3._id,
        action: 'EXPENSE_ADDED',
        refType: 'Expense',
        refId: expenses[12]._id,
        message: 'Sara Raza added "Fresh Fruits, Meat & Dairy" (Rs. 7,800.00)',
      },
      {
        householdId: household._id,
        userId: demo1._id,
        action: 'EXPENSE_ADDED',
        refType: 'Expense',
        refId: expenses[14]._id,
        message: 'Ayesha Khan added "Kitchen Sink Plumber Repair" (Rs. 2,500.00)',
      },
    ]);

    console.log('[Seed] Done! Inserted:');
    console.log('  - Users:        3');
    console.log('  - Households:   1 ("Flat 12", code: ABC123)');
    console.log(`  - Expenses:     ${expenses.length}`);
    console.log(`  - Settlements:  ${settlements.length}`);
    console.log('  - ActivityLogs: 10');

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('[Seed] Failed:', error);
    await mongoose.connection.close();
    process.exit(1);
  }
}

seedDatabase();
