# Shared Household Budget — Backend API

REST API for **Shared Household Budget** built with Node.js, Express, Mongoose, JWT authentication, and bcrypt.

## Key Design Rules
- **Integer Paisa:** All monetary amounts (`amount`, `share`, `monthlyLimit`, `net`) are stored and returned as integer paisa (`Rs. 1,200.00 = 120000`).
- **Dynamic Balances:** Balances are **never** stored in the database. They are computed fresh on every request from expenses and settlements.
- **Consistent Response Shape:** Every JSON endpoint returns:
  ```json
  { "success": true, "message": "...", "data": { ... } }
  ```
- **No Sensitive Fields:** `passwordHash` is never returned in any response.

---

## Environment Variables (`backend/.env`)

Copy `.env.example` to `.env` and fill in your values:

| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | Port for Express server | `5000` |
| `MONGO_URI` | MongoDB connection string (local or Atlas M0) | `mongodb://localhost:27017/household_budget` |
| `JWT_SECRET` | Secret key for signing JWTs | `your_long_random_secret` |
| `JWT_EXPIRES_IN` | Token expiration | `7d` |
| `CLIENT_URL` | Allowed CORS origin(s), comma-separated | `http://localhost:5173` |

---

## Setup & Scripts

```bash
cd backend
npm install
npm run seed   # Clears collections and seeds demo data
npm run dev    # Starts server with nodemon
npm start      # Starts server with node
npm test       # Runs Jest unit tests
```

### Seeded Demo Accounts
- **Admin:** `demo1@example.com` / `Password123` (Household: **Flat 12**, Invite Code: `ABC123`)
- **Member:** `demo2@example.com` / `Password123`
- **Member:** `demo3@example.com` / `Password123`

---

## API Endpoints

All protected endpoints require header:
`Authorization: Bearer <token>`

### Health
- `GET /api/health` — Returns API & database connection status.

### Auth (`/api/auth`)
- `POST /api/auth/register` — `{ name, email, password }` → `201 { user, token }` (`409` on duplicate email)
- `POST /api/auth/login` — `{ email, password }` → `200 { user, token }`
- `GET /api/auth/me` *(Protected)* — Returns `{ user }`

### Households (`/api/households`, all protected)
- `POST /api/households` — `{ name, autoApprove? }` → `201 { household }` (creator becomes admin, unique 6-char `inviteCode`)
- `GET /api/households` — Lists households you belong to
- `POST /api/households/join` — `{ inviteCode }` → joins immediately if `autoApprove: true`, otherwise creates a pending request (`409` if already a member or pending)
- `GET /api/households/:id` *(Member)* — Household details with populated members (`name`, `email`, `role`)
- `GET /api/households/:id/requests` *(Admin)* — List join requests
- `PUT /api/households/:id/requests/:requestId` *(Admin)* — `{ status: "approved" | "rejected" }`
- `POST /api/households/:id/regenerate-code` *(Admin)* — Generates a new 6-char invite code
- `PUT /api/households/:id/settings` *(Admin)* — `{ name?, autoApprove? }`
- `DELETE /api/households/:id/members/:userId` *(Admin)* — Removes member (`400` if admin tries to remove self)
- `DELETE /api/households/:id` *(Admin)* — Deletes household and all its expenses, settlements, and activity logs

### Expenses (`/api/households/:id/expenses`, member-protected)
- `POST /api/households/:id/expenses`
  ```json
  {
    "title": "Weekly Groceries",
    "amount": 450000,
    "category": "Groceries",
    "paidBy": "<userId>",
    "splitType": "equal",
    "splits": [{ "userId": "<userId>" }],
    "date": "2026-12-16",
    "note": "Optional note"
  }
  ```
  - `splitType: "equal"`: `splits` optional (defaults to all members); distributes leftover paisa so shares sum to `amount`.
  - `splitType: "custom"`: `splits: [{ userId, share }]` (shares must sum to `amount`).
  - `splitType: "percentage"`: `splits: [{ userId, percentage }]` (percentages must sum to `100`, largest-remainder rounding).
- `GET /api/households/:id/expenses` — Query params: `page`, `limit`, `startDate`, `endDate`, `category`, `member`, `search`.
- `PUT /api/households/:id/expenses/:expenseId` — Admin can edit any; member only their own.
- `DELETE /api/households/:id/expenses/:expenseId` — Admin can delete any; member only their own.

### Balances (`/api/households/:id/balances`, member-protected)
- `GET /api/households/:id/balances` — Returns `{ balances: [{ userId, name, net }], simplifiedDebts: [{ from, to, amount }] }`.

### Settlements (`/api/households/:id/settlements`, member-protected)
- `POST /api/households/:id/settlements` — `{ fromUser, toUser, amount, note?, date? }` (`amount > 0`, both members, `fromUser !== toUser`)
- `GET /api/households/:id/settlements` — List settlements sorted by date desc.

### Dashboard, Budgets, CSV & Activity (`/api/households/:id`, member-protected)
- `GET /api/households/:id/dashboard` — `{ myNet, totalSpendThisMonth, spendByCategory, monthlyTrend, recentActivity, budgetStatus }`
- `PUT /api/households/:id/budgets` *(Admin)* — `{ budgets: [{ category, monthlyLimit }] }`
- `GET /api/households/:id/export/csv` — Downloads all household expenses as CSV.
- `GET /api/households/:id/activity` — Paginated activity log (`?page=1&limit=20`).
