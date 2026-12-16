/**
 * End-to-end verification script for all Phase 2 backend endpoints.
 * Run while the Express server is listening:
 *   node tests/verifyEndpoints.js
 */
const assert = require('assert');

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000';

async function api(method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function run() {
  console.log(`[Verify] Testing API at ${BASE_URL}...`);

  // 1. Health
  const health = await api('GET', '/api/health');
  assert.strictEqual(health.status, 200);
  assert.strictEqual(health.json.success, true);
  assert.strictEqual(health.json.data.database, 'connected');
  console.log('✓ GET /api/health');

  // 2. Auth: register, duplicate 409, login demo1 (admin) & demo2 (member), invalid login 401, /me
  const uniqueEmail = `test_${Date.now()}@example.com`;
  const reg = await api('POST', '/api/auth/register', {
    body: { name: 'Test User', email: uniqueEmail, password: 'Password123' },
  });
  assert.strictEqual(reg.status, 201);
  assert.strictEqual(reg.json.success, true);
  assert(reg.json.data.token);
  assert.strictEqual(reg.json.data.user.passwordHash, undefined);
  const testToken = reg.json.data.token;
  const testUserId = reg.json.data.user._id;

  const dupReg = await api('POST', '/api/auth/register', {
    body: { name: 'Dup User', email: uniqueEmail, password: 'Password123' },
  });
  assert.strictEqual(dupReg.status, 409);

  const badLogin = await api('POST', '/api/auth/login', {
    body: { email: 'demo1@example.com', password: 'WrongPassword' },
  });
  assert.strictEqual(badLogin.status, 401);

  const adminLogin = await api('POST', '/api/auth/login', {
    body: { email: 'demo1@example.com', password: 'Password123' },
  });
  assert.strictEqual(adminLogin.status, 200);
  assert.strictEqual(adminLogin.json.data.user.passwordHash, undefined);
  const adminToken = adminLogin.json.data.token;
  const adminId = adminLogin.json.data.user._id;

  const memberLogin = await api('POST', '/api/auth/login', {
    body: { email: 'demo2@example.com', password: 'Password123' },
  });
  assert.strictEqual(memberLogin.status, 200);
  const memberToken = memberLogin.json.data.token;
  const memberId = memberLogin.json.data.user._id;

  const unauthMe = await api('GET', '/api/auth/me');
  assert.strictEqual(unauthMe.status, 401);

  const me = await api('GET', '/api/auth/me', { token: adminToken });
  assert.strictEqual(me.status, 200);
  assert.strictEqual(me.json.data.user.email, 'demo1@example.com');
  assert.strictEqual(me.json.data.user.passwordHash, undefined);
  console.log('✓ Auth routes (/register, /login, /me, 409, 401, no passwordHash)');

  // 3. Households: list, get, join, requests, permission checks, settings, regenerate-code, remove member, create & delete
  const myHouseholds = await api('GET', '/api/households', { token: adminToken });
  assert.strictEqual(myHouseholds.status, 200);
  assert(myHouseholds.json.data.households.length >= 1);
  const flat12 = myHouseholds.json.data.households.find(
    (h) => h.inviteCode === 'ABC123'
  );
  assert(flat12, 'Seeded household Flat 12 (ABC123) should exist');
  const hid = flat12._id;

  const detail = await api('GET', `/api/households/${hid}`, { token: memberToken });
  assert.strictEqual(detail.status, 200);
  assert.strictEqual(detail.json.data.household.myRole, 'member');

  // Test user joins Flat 12 (autoApprove=false -> pending)
  const joinReq = await api('POST', '/api/households/join', {
    token: testToken,
    body: { inviteCode: 'ABC123' },
  });
  assert.strictEqual(joinReq.status, 201);
  assert.strictEqual(joinReq.json.data.status, 'pending');
  const requestId = joinReq.json.data.requestId;

  // Duplicate join blocked -> 409
  const dupJoin = await api('POST', '/api/households/join', {
    token: testToken,
    body: { inviteCode: 'ABC123' },
  });
  assert.strictEqual(dupJoin.status, 409);

  // Member calling admin routes -> 403
  const memberRequests = await api('GET', `/api/households/${hid}/requests`, {
    token: memberToken,
  });
  assert.strictEqual(memberRequests.status, 403);

  const memberSettings = await api('PUT', `/api/households/${hid}/settings`, {
    token: memberToken,
    body: { name: 'Hacked' },
  });
  assert.strictEqual(memberSettings.status, 403);

  const memberRegen = await api(
    'POST',
    `/api/households/${hid}/regenerate-code`,
    { token: memberToken }
  );
  assert.strictEqual(memberRegen.status, 403);

  // Admin views & approves join request
  const adminRequests = await api('GET', `/api/households/${hid}/requests`, {
    token: adminToken,
  });
  assert.strictEqual(adminRequests.status, 200);

  const approveReq = await api(
    'PUT',
    `/api/households/${hid}/requests/${requestId}`,
    { token: adminToken, body: { status: 'approved' } }
  );
  assert.strictEqual(approveReq.status, 200);
  assert.strictEqual(approveReq.json.data.request.status, 'approved');

  // Admin cannot remove self -> 400
  const removeSelf = await api(
    'DELETE',
    `/api/households/${hid}/members/${adminId}`,
    { token: adminToken }
  );
  assert.strictEqual(removeSelf.status, 400);

  // Admin removes test user -> 200
  const removeTest = await api(
    'DELETE',
    `/api/households/${hid}/members/${testUserId}`,
    { token: adminToken }
  );
  assert.strictEqual(removeTest.status, 200);

  // Admin updates settings & regenerates code
  const updSettings = await api('PUT', `/api/households/${hid}/settings`, {
    token: adminToken,
    body: { name: 'Flat 12 Updated', autoApprove: true },
  });
  assert.strictEqual(updSettings.status, 200);

  const regenCode = await api('POST', `/api/households/${hid}/regenerate-code`, {
    token: adminToken,
  });
  assert.strictEqual(regenCode.status, 200);
  assert.notStrictEqual(regenCode.json.data.inviteCode, 'ABC123');

  // Create & delete temporary household
  const tempHh = await api('POST', '/api/households', {
    token: testToken,
    body: { name: 'Temp House', autoApprove: true },
  });
  assert.strictEqual(tempHh.status, 201);
  const tempHid = tempHh.json.data.household._id;

  const delTempHh = await api('DELETE', `/api/households/${tempHid}`, {
    token: testToken,
  });
  assert.strictEqual(delTempHh.status, 200);
  console.log('✓ Household routes (create, join, requests, settings, regenerate-code, remove member, delete, 403s)');

  // 4. Expenses: create equal/custom/percentage, filter/paginate, edit/delete ownership & admin override
  const eqExp = await api('POST', `/api/households/${hid}/expenses`, {
    token: memberToken,
    body: {
      title: 'Test Equal Coffee',
      amount: 10000,
      category: 'Food',
      paidBy: memberId,
      splitType: 'equal',
    },
  });
  assert.strictEqual(eqExp.status, 201);
  const eqExpId = eqExp.json.data.expense._id;
  assert.strictEqual(
    eqExp.json.data.expense.splits.reduce((s, x) => s + x.share, 0),
    10000
  );

  const pctExp = await api('POST', `/api/households/${hid}/expenses`, {
    token: adminToken,
    body: {
      title: 'Test Percentage Snack',
      amount: 10000,
      category: 'Food',
      paidBy: adminId,
      splitType: 'percentage',
      splits: [
        { userId: adminId, percentage: 50 },
        { userId: memberId, percentage: 50 },
      ],
    },
  });
  assert.strictEqual(pctExp.status, 201);
  const adminExpId = pctExp.json.data.expense._id;

  // Filter expenses
  const filteredExp = await api(
    'GET',
    `/api/households/${hid}/expenses?category=Food&search=Coffee&page=1&limit=5`,
    { token: memberToken }
  );
  assert.strictEqual(filteredExp.status, 200);
  assert(filteredExp.json.data.expenses.some((e) => e._id === eqExpId));

  // Member trying to edit/delete admin's expense -> 403
  const memberEditAdminExp = await api(
    'PUT',
    `/api/households/${hid}/expenses/${adminExpId}`,
    { token: memberToken, body: { title: 'Should Fail' } }
  );
  assert.strictEqual(memberEditAdminExp.status, 403);

  const memberDelAdminExp = await api(
    'DELETE',
    `/api/households/${hid}/expenses/${adminExpId}`,
    { token: memberToken }
  );
  assert.strictEqual(memberDelAdminExp.status, 403);

  // Member edits & deletes own expense -> 200
  const memberEditOwn = await api(
    'PUT',
    `/api/households/${hid}/expenses/${eqExpId}`,
    { token: memberToken, body: { title: 'Test Equal Coffee Updated' } }
  );
  assert.strictEqual(memberEditOwn.status, 200);

  const memberDelOwn = await api(
    'DELETE',
    `/api/households/${hid}/expenses/${eqExpId}`,
    { token: memberToken }
  );
  assert.strictEqual(memberDelOwn.status, 200);

  // Admin deletes own expense
  const adminDelExp = await api(
    'DELETE',
    `/api/households/${hid}/expenses/${adminExpId}`,
    { token: adminToken }
  );
  assert.strictEqual(adminDelExp.status, 200);
  console.log('✓ Expense routes (equal/percentage, filters/pagination, 403 ownership, PUT/DELETE)');

  // 5. Balances
  const balancesRes = await api('GET', `/api/households/${hid}/balances`, {
    token: memberToken,
  });
  assert.strictEqual(balancesRes.status, 200);
  const sumNet = balancesRes.json.data.balances.reduce((s, b) => s + b.net, 0);
  assert.strictEqual(sumNet, 0);
  console.log('✓ GET /balances (sum of nets === 0)');

  // 6. Settlements
  const selfSettle = await api('POST', `/api/households/${hid}/settlements`, {
    token: memberToken,
    body: { fromUser: memberId, toUser: memberId, amount: 5000 },
  });
  assert.strictEqual(selfSettle.status, 400);

  const settleCreate = await api('POST', `/api/households/${hid}/settlements`, {
    token: memberToken,
    body: {
      fromUser: memberId,
      toUser: adminId,
      amount: 50000,
      note: 'Verify test settlement',
    },
  });
  assert.strictEqual(settleCreate.status, 201);

  const settleList = await api('GET', `/api/households/${hid}/settlements`, {
    token: memberToken,
  });
  assert.strictEqual(settleList.status, 200);
  assert(settleList.json.data.settlements.length >= 4);
  console.log('✓ Settlement routes (POST, GET, self-settlement 400)');

  // 7. Dashboard, Budgets, CSV Export, Activity, 404
  const dashboard = await api('GET', `/api/households/${hid}/dashboard`, {
    token: memberToken,
  });
  assert.strictEqual(dashboard.status, 200);
  assert.strictEqual(dashboard.json.data.monthlyTrend.length, 6);
  assert(Array.isArray(dashboard.json.data.spendByCategory));
  assert(Array.isArray(dashboard.json.data.budgetStatus));
  assert(Array.isArray(dashboard.json.data.recentActivity));

  const memberBudgets = await api('PUT', `/api/households/${hid}/budgets`, {
    token: memberToken,
    body: { budgets: [{ category: 'Rent', monthlyLimit: 5000000 }] },
  });
  assert.strictEqual(memberBudgets.status, 403);

  const adminBudgets = await api('PUT', `/api/households/${hid}/budgets`, {
    token: adminToken,
    body: { budgets: [{ category: 'Rent', monthlyLimit: 6500000 }] },
  });
  assert.strictEqual(adminBudgets.status, 200);

  const csvRes = await api('GET', `/api/households/${hid}/export/csv`, {
    token: memberToken,
  });
  assert.strictEqual(csvRes.status, 200);
  assert(csvRes.headers.get('content-type').includes('text/csv'));
  assert(csvRes.text.includes('Title,Category,Amount'));

  const activityRes = await api(
    'GET',
    `/api/households/${hid}/activity?page=1&limit=10`,
    { token: memberToken }
  );
  assert.strictEqual(activityRes.status, 200);
  assert(activityRes.json.data.logs.length > 0);

  const notFound = await api('GET', '/api/does-not-exist', { token: adminToken });
  assert.strictEqual(notFound.status, 404);
  assert.strictEqual(notFound.json.success, false);
  console.log('✓ Dashboard, Budgets (admin 200 / member 403), CSV export, Activity, 404 handler');

  console.log('\nALL ENDPOINT CHECKS PASSED!');
}

run().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
