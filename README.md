# TripSplit

A private, mobile-first trip expense splitter (Splitwise-style, no payment gateway). Create a trip, send an invite link or QR code, add expenses, see who owes whom, record settlements.

**Open trip → add expense → done.**

## Features
- Create a trip, invite by link / QR / Web Share; join with just a name (no sign-up). "That's me" lets someone re-enter from a new phone.
- Expenses with **Equal / Exact / Percentage / Shares** splits, categories, dates; edit, soft-delete, restore; search + filters (member, payer, category, date range, amount).
- Per-person balances in natural language ("You owe Guru ₹475.03"), personal member pages, debt **simplification** (toggle), partial settlements, settlement history (edit/delete).
- Activity feed, statistics, CSV + PDF export, WhatsApp-style summary text.
- PWA (installable, offline shell, offline banner), dark mode, 320px-wide layouts, accessible dialogs.
- Optional "Pay via UPI" link (opens the UPI app; nothing is processed).

## Stack
| Part | Tech |
|---|---|
| Backend | Python, FastAPI, Pydantic |
| Storage | **JSON file** (no database yet) behind a single `Store` class |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Tests | pytest (backend), vitest (frontend money/split helpers) |

## Run locally (Windows / macOS / Linux)
Requires Python 3.10+ and Node 20+.

```bash
# 1. backend  (http://localhost:8000, API docs at /docs and /redoc)
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
python -m scripts.seed          # optional: loads the Beach Night example, prints its invite link
python -m uvicorn app.main:app --reload --port 8000

# 2. frontend (http://localhost:5173, proxies /api to :8000)
cd frontend
npm install
npm run dev
```
Windows shortcut: double-click `start-dev.bat`.

To try it on your phone on the same Wi-Fi, open `http://<your-PC-IP>:5173` (set `APP_URL=http://<your-PC-IP>:5173` before starting the backend so printed links match).

### Tests
```bash
cd backend && pytest          # 42 tests: split, balances, settlement, API, permissions
cd frontend && npm test       # money parsing / formatting / split preview
```

### Environment variables (see `.env.example`)
`ENVIRONMENT`, `APP_URL`, `DATA_FILE`, `SECRET_KEY` (**required in production**), `CORS_ORIGINS`, `INVITE_DEFAULT_DAYS`, `UPI_ENABLED`, `FRONTEND_DIST`.

### Data
Everything lives in one JSON file (`backend/data/tripsplit.json` by default). Reset it with `python -m scripts.reset_dev_db`. Writes are atomic (temp file + rename) and serialized with a lock.

## Production
The backend can serve the built frontend itself (single deployment):
```bash
cd frontend && npm ci && npm run build          # creates frontend/dist
cd ../backend && ENVIRONMENT=production SECRET_KEY=<long random> APP_URL=https://your.domain DATA_FILE=/persistent/tripsplit.json \
  uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Optional Docker: `docker compose up --build` (needs `SECRET_KEY` in `.env`; written but not tested where this was generated).

**Important — JSON storage vs Vercel:** Vercel (and most free tiers) have no persistent disk, so a JSON file will be lost on redeploy/restart. For Vercel/Render/Fly you must either mount a persistent volume (Render disk, Fly volume) **or** replace `backend/app/repositories/json_store.py` with a database implementation (Postgres/SQLite). All services talk only to that class, so it is the one file to swap. Static frontend on Vercel + API elsewhere also works: set `VITE_API_URL` at build time and `CORS_ORIGINS` on the API.

## Architecture
```
backend/app/
  api/            routes (trips, ledger), auth/rate-limit dependencies, response views
  services/       split_service, balance_service, settlement_service  <- pure financial logic
                  expense_service (expenses + settlements), trip_service, summary_service (stats/exports)
  repositories/   json_store.py  (swap for a DB here)
  schemas/        Pydantic request models
  security.py     signed anonymous device tokens, invite tokens
frontend/src/     pages/ components/ layouts/ hooks/ services/ utils/ types/
```
Financial logic lives only on the backend; the frontend's split preview is display-only and the server recomputes and validates everything.

### Balance algorithm
All money is integer paise. For each member: `net = paid − share + payments_sent − payments_received`, summed over non-deleted expenses and settlements. `net > 0` → should receive, `< 0` → owes. The sum over a trip is always exactly 0 (asserted on every read and covered by tests). Expense shares are stored per expense so history stays auditable.

### Split rounding
`floor(amount × weight / total)` for each person, then leftover paise go one each to the largest fractional remainders (ties → first listed). ₹100 / 3 → 33.34, 33.33, 33.33. Percentages are basis points (20% = 2000).

### Settlement algorithm
Greedy and deterministic: repeatedly pay the largest creditor from the largest debtor `min(debt, credit)` until zero (ties by member id). It is a presentation layer; accounting balances are never altered. With "Simplify debts" OFF, direct pairwise debts are shown (opposite directions netted). Recording a payment adds a separate settlement record (never an expense), and partial payments simply leave the remainder owed.

### Auth / security
No passwords: each device gets an HMAC-signed bearer token (`Authorization: Bearer …`, kept in localStorage), so CSRF doesn't apply. Every trip endpoint verifies the token **and** membership of that specific trip; expenses/settlements are authorized through their own trip. Invite tokens are 128-bit random, regenerable, optionally expiring; join endpoints are rate-limited. Real login can replace `security.py` later.

## API (full interactive docs at `/docs`)
`POST/GET /api/trips` · `GET/PATCH/DELETE /api/trips/{id}` · `POST /api/trips/{id}/archive|unarchive` · `POST /api/trips/{id}/invite/regenerate` · `POST /api/trips/{id}/members` · `DELETE /api/trips/{id}/members/{mid}` · `GET /api/join/{token}` · `POST /api/join/{token}[/claim]` · `GET/POST /api/trips/{id}/expenses` · `GET/PUT/DELETE /api/expenses/{id}` · `POST /api/expenses/{id}/restore` · `GET /api/trips/{id}/balances` · `GET/POST /api/trips/{id}/settlements` · `PUT/DELETE /api/settlements/{id}` · `GET /api/trips/{id}/activity|stats|summary-text|export.csv|export.pdf`.
Errors: `{"error": {"code": "INVALID_SPLIT", "message": "Split amounts must add up to ₹720.00."}}`. POSTs accept an `Idempotency-Key` header to avoid duplicates on double-taps/retries.

## Known limitations
- JSON file storage (single process, no concurrent writers; see Production note).
- Offline: app shell and last-loaded screens work and an offline banner shows, but changes are **not** queued — adding an expense needs a connection.
- Identity is per-device; clearing browser data loses the token (use the invite link → "That's me"). Anyone holding the invite link can claim a name — fine for friends, not for strangers.
- Settlement overpay protection compares against current suggestions/direct debts; "Record it anyway" overrides.
- Members who appear in expenses/payments can't be removed.
- Single currency per trip; no receipts/OCR/recurring expenses (by design).

## Troubleshooting
- *Blank page / API errors in dev*: make sure the backend is running on :8000.
- *"Session expired"*: open the invite link and tap your name.
- *PDF shows "Rs" instead of ₹*: no suitable system font found; install DejaVu Sans / Arial.
- *Port in use*: change `--port` / `server.port` in `vite.config.ts`.
