const AppError = require('./appError');

/**
 * Formats integer paisa as "Rs. 1,200.00" (or "-Rs. 1,200.00" for negatives).
 */
function formatPaisa(paisa) {
  const value = Number(paisa) || 0;
  const sign = value < 0 ? '-' : '';
  const absRupees = (Math.abs(value) / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}Rs. ${absRupees}`;
}

/**
 * Computes and validates integer paisa splits for an expense so that
 * the resulting shares ALWAYS sum EXACTLY to `amount`.
 *
 * @param {number} amount - Total expense amount in integer paisa (> 0)
 * @param {'equal'|'custom'|'percentage'} splitType
 * @param {Array} splitsInput - Optional for 'equal'; required for 'custom' and 'percentage'
 * @param {string[]} memberIds - Allowed household member userId strings
 * @returns {Array<{ userId: string, share: number }>}
 */
function calculateSplits(amount, splitType, splitsInput, memberIds) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new AppError('Amount must be a positive integer in paisa', 400);
  }

  const memberSet = new Set(memberIds.map((id) => String(id)));

  if (splitType === 'equal') {
    // If caller provides specific participants, validate them; otherwise split among all members
    let targetIds;
    if (Array.isArray(splitsInput) && splitsInput.length > 0) {
      targetIds = splitsInput.map((item) =>
        typeof item === 'string' ? item : String(item.userId)
      );
      if (new Set(targetIds).size !== targetIds.length) {
        throw new AppError('Duplicate users in equal split', 400);
      }
      for (const uid of targetIds) {
        if (!memberSet.has(uid)) {
          throw new AppError('All split users must be household members', 400);
        }
      }
    } else {
      targetIds = Array.from(memberSet);
    }

    if (targetIds.length === 0) {
      throw new AppError('At least one split participant is required', 400);
    }

    const baseShare = Math.floor(amount / targetIds.length);
    const remainder = amount % targetIds.length;

    return targetIds.map((userId, idx) => ({
      userId,
      share: baseShare + (idx < remainder ? 1 : 0),
    }));
  }

  if (!Array.isArray(splitsInput) || splitsInput.length === 0) {
    throw new AppError(`Splits array is required for ${splitType} split`, 400);
  }

  const seenUsers = new Set();
  for (const item of splitsInput) {
    const uid = String(item.userId || '');
    if (!memberSet.has(uid)) {
      throw new AppError('All split users must be household members', 400);
    }
    if (seenUsers.has(uid)) {
      throw new AppError('Duplicate users are not allowed in splits', 400);
    }
    seenUsers.add(uid);
  }

  if (splitType === 'custom') {
    let sum = 0;
    const result = splitsInput.map((item) => {
      const share = Number(item.share);
      if (!Number.isInteger(share) || share < 0) {
        throw new AppError(
          'Custom split shares must be non-negative integers in paisa',
          400
        );
      }
      sum += share;
      return { userId: String(item.userId), share };
    });

    if (sum !== amount) {
      throw new AppError(
        `Custom split shares (${sum}) must sum exactly to total amount (${amount})`,
        400
      );
    }
    return result;
  }

  if (splitType === 'percentage') {
    let pctSum = 0;
    const entries = splitsInput.map((item) => {
      const pct = Number(
        item.percentage !== undefined ? item.percentage : item.percent
      );
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        throw new AppError(
          'Percentages must be numbers between 0 and 100',
          400
        );
      }
      pctSum += pct;
      return { userId: String(item.userId), pct };
    });

    if (Math.abs(pctSum - 100) > 1e-6) {
      throw new AppError(
        `Percentages must sum to 100 (received ${pctSum})`,
        400
      );
    }

    // Largest-remainder method (Hamilton method) for exact integer paisa rounding
    const rawShares = entries.map((e, idx) => {
      const exact = (amount * e.pct) / 100;
      const floorVal = Math.floor(exact);
      return {
        idx,
        userId: e.userId,
        share: floorVal,
        fraction: exact - floorVal,
      };
    });

    const allocated = rawShares.reduce((s, r) => s + r.share, 0);
    let leftover = amount - allocated;

    // Distribute leftover paisa to entries with the largest fractional remainders
    const byFraction = [...rawShares].sort((a, b) => b.fraction - a.fraction);
    for (let i = 0; i < leftover; i += 1) {
      byFraction[i].share += 1;
    }

    // Restore original order
    rawShares.sort((a, b) => a.idx - b.idx);
    return rawShares.map(({ userId, share }) => ({ userId, share }));
  }

  throw new AppError(`Invalid splitType: ${splitType}`, 400);
}

module.exports = { formatPaisa, calculateSplits };
