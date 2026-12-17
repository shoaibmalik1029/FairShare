const express = require('express');
const { protect } = require('../middleware/auth');
const { sendSuccess } = require('../utils/response');

const router = express.Router();

const FALLBACK_RATES_TO_PKR = {
  PKR: 1,
  USD: 278,
  SAR: 74.1,
  EUR: 302,
  GBP: 355,
  AED: 75.7,
};

let cache = {
  ratesToPkr: FALLBACK_RATES_TO_PKR,
  fetchedAt: 0,
  source: 'fallback',
};

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

/**
 * GET /api/exchange-rates
 * Returns exchange rates to PKR (1 unit of currency = X PKR), cached for 6 hours.
 */
router.get('/', protect, async (req, res) => {
  const now = Date.now();
  if (now - cache.fetchedAt < SIX_HOURS_MS && cache.source === 'live') {
    return sendSuccess(res, 'Exchange rates fetched (cached)', {
      base: 'PKR',
      ratesToPkr: cache.ratesToPkr,
      source: cache.source,
    });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch('https://open.er-api.com/v6/latest/PKR', {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (resp.ok) {
      const json = await resp.json();
      const r = json?.rates || {};
      const nextRates = {
        PKR: 1,
        USD: r.USD ? Number((1 / r.USD).toFixed(2)) : FALLBACK_RATES_TO_PKR.USD,
        SAR: r.SAR ? Number((1 / r.SAR).toFixed(2)) : FALLBACK_RATES_TO_PKR.SAR,
        EUR: r.EUR ? Number((1 / r.EUR).toFixed(2)) : FALLBACK_RATES_TO_PKR.EUR,
        GBP: r.GBP ? Number((1 / r.GBP).toFixed(2)) : FALLBACK_RATES_TO_PKR.GBP,
        AED: r.AED ? Number((1 / r.AED).toFixed(2)) : FALLBACK_RATES_TO_PKR.AED,
      };
      cache = { ratesToPkr: nextRates, fetchedAt: now, source: 'live' };
    }
  } catch {
    // Keep fallback rates silently when offline
  }

  return sendSuccess(res, 'Exchange rates fetched', {
    base: 'PKR',
    ratesToPkr: cache.ratesToPkr,
    source: cache.source,
  });
});

module.exports = router;
