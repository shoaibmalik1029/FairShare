# Fairshare — Shared Household Budget

A full-stack web application that lets roommates manage shared expenses, dynamic balances, simplified debts, settlements, monthly category budgets, and expense history.

Built 100% with free, open-source technologies — no paid APIs, no OAuth, and no email/SMS dependencies.

---

## Features
- **Authentication:** JWT-based Register & Login with bcrypt password hashing and auto-logout on 401.
- **Households & Roles:**
  - Create a household (creator becomes **Admin**) with a unique 6-character invite code.
  - Join via invite code with admin approval or optional **Auto-approve** toggle.
  - Admin controls: approve/reject join requests, copy/regenerate invite code, remove members, set monthly budgets, and edit/delete any expense.
  - Member controls: add expenses, view balances/history, record settlements, and edit/delete their own expenses.
- **Exact Integer Paisa Money Engine:** All monetary values are stored as integer paisa (no floating-point rounding drift) and formatted as `Rs. 1,200.00`.
- **Flexible Expense Splits:** Equal (with participant selection), Custom (live remaining-to-assign counter), and Percentage (live 100% validator with largest-remainder rounding).
- **Dynamic Balance Engine:** Balances are **never stored** — they are computed fresh on every request from expenses and settlements, with greedy debt simplification.
- **Dashboard & Analytics:** Net balance & monthly spend cards, category pie chart, 6-month bar chart, budget-exceeded warnings, and recent activity feed.
- **History, Export & Audit Trail:** Filterable/paginated expense list, one-click CSV export, settlement history, paginated activity log, and persistent light/dark mode.

---

## Tech Stack
- **Database:** MongoDB (Local or free Atlas M0) + Mongoose
- **Backend:** Node.js, Express, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `morgan`, Jest
- **Frontend:** React (Vite), React Router, Axios, Tailwind CSS, Recharts, `react-hot-toast`, `lucide-react`

---

## Getting Started

### 1. Install Dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure Environment Variables
- **Backend (`backend/.env`):** Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI`, `JWT_SECRET`, `PORT=5000`, `CLIENT_URL=http://localhost:5173`.
- **Frontend (`frontend/.env`):** Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL=http://localhost:5000/api`.

### 3. Seed Demo Data
```bash
cd backend
npm run seed
```
This creates **Flat 12** (invite code: `ABC123`), 3 demo users, 15 expenses over the last 3 months, 3 settlements, and 10 activity logs.

### 4. Run Backend & Frontend
```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

### 5. Run Backend Unit Tests
```bash
cd backend
npm test
```

### 6. Uptime Ping (Render Free Tier)
Point an UptimeRobot HTTP monitor (every 5 minutes) to `GET /api/health` on your deployed Render backend URL to keep the service awake and track `uptimeSeconds`.

---

## Demo Credentials
| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `demo1@example.com` | `Password123` |
| **Member** | `demo2@example.com` | `Password123` |
| **Member** | `demo3@example.com` | `Password123` |

Household Invite Code: `ABC123` (**Flat 12**)
