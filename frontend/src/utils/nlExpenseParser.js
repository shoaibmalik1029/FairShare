/**
 * Parses a natural-language expense string like:
 * "Paid 1200 for pizza with Ali and Sara" or "$25 uber with Bilal"
 */
export function parseNaturalLanguageExpense(
  input = '',
  members = [],
  categories = []
) {
  const text = String(input || '').trim();
  if (!text) return null;

  const lower = text.toLowerCase();

  // 1. Detect currency
  let currency = 'PKR';
  if (/\$|usd\b/i.test(text)) currency = 'USD';
  else if (/\bsar\b|\briyal/i.test(text)) currency = 'SAR';
  else if (/€|\beur\b/i.test(text)) currency = 'EUR';
  else if (/£|\bgbp\b/i.test(text)) currency = 'GBP';
  else if (/\baed\b|\bdirham/i.test(text)) currency = 'AED';

  // 2. Extract amount (first number, optionally preceded by currency symbol/code)
  const amountMatch = text.match(/(?:rs\.?|pkr|usd|sar|eur|gbp|aed|\$|€|£)?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/i);
  const amount = amountMatch
    ? amountMatch[1].replace(/,/g, '')
    : '';

  // 3. Match category by keywords or custom category name
  const keywordMap = [
    { cat: 'Rent', re: /\b(rent|lease|flat|apartment)\b/i },
    { cat: 'Groceries', re: /\b(grocer|milk|bread|eggs|veg|fruit|mart|store)\b/i },
    { cat: 'Utilities', re: /\b(electric|wapda|gas|water|bill|utility)\b/i },
    { cat: 'Internet', re: /\b(wifi|wi-fi|internet|fiber|ptcl|nayatel|stormfiber)\b/i },
    { cat: 'Food', re: /\b(pizza|burger|dinner|lunch|breakfast|food|coffee|tea|biryani|meal|restaurant)\b/i },
    { cat: 'Transport', re: /\b(uber|careem|indrive|taxi|fuel|petrol|bus|metro|ride)\b/i },
    { cat: 'Entertainment', re: /\b(movie|cinema|netflix|game|party|concert)\b/i },
  ];

  let category = '';
  for (const c of categories) {
    if (lower.includes(String(c).toLowerCase())) {
      category = c;
      break;
    }
  }
  if (!category) {
    for (const rule of keywordMap) {
      if (rule.re.test(text)) {
        category = rule.cat;
        break;
      }
    }
  }

  // 4. Match mentioned members
  const participantIds = [];
  for (const m of members) {
    const fullName = String(m.name || '').trim();
    const firstName = fullName.split(/\s+/)[0];
    if (!firstName) continue;
    const escaped = firstName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(text)) {
      participantIds.push(String(m.userId));
    }
  }

  // 5. Clean title
  let title = text
    .replace(/(?:rs\.?|pkr|usd|sar|eur|gbp|aed|\$|€|£)\s*\d+(?:,\d{3})*(?:\.\d{1,2})?/gi, '')
    .replace(/\b(paid|spent|bought|for|with|and|on)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (participantIds.length > 0) {
    for (const m of members) {
      const first = String(m.name || '').trim().split(/\s+/)[0];
      if (first) {
        const escaped = first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        title = title.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '').trim();
      }
    }
  }
  title = title.replace(/\s+/g, ' ').trim();
  if (title) {
    title = title.charAt(0).toUpperCase() + title.slice(1);
  }

  return {
    title,
    amount,
    currency,
    category,
    participantIds,
  };
}
