# Rasoi Express

Cloud-kitchen ordering app.

| Part | Folder | Tech |
|---|---|---|
| Customer website | `/` (`src/`, `public/`) | React + Vite |
| Admin panel (kitchen staff) | `admin/` | React + Vite |
| Backend API | `backend/` | FastAPI + SQLAlchemy, PostgreSQL (SQLite for local dev) |

The admin panel lets you manage **orders, the menu (with photo upload) and the website text** without touching code.

## Quick start (local, no Docker)

**1. Backend** – http://localhost:8000 (API docs at `/docs`)
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env        # then set DATABASE_URL (PostgreSQL), JWT_SECRET (32+ chars) and BOOTSTRAP_PASSWORD
uvicorn main:app --reload
```
The first start applies the database migrations (which create the tables and the starter menu), serves the starter photos at `/media/food`, and creates the first owner account from `BOOTSTRAP_USERNAME` / `BOOTSTRAP_PASSWORD`.

**2. Admin panel** – http://localhost:5174
```bash
cd admin
npm install
npm run dev                 # /api and /media are proxied to localhost:8000
```
Sign in with the owner account (`BOOTSTRAP_USERNAME` / `BOOTSTRAP_PASSWORD`).

**3. Customer website** – http://localhost:5173
```bash
cp .env.example .env        # VITE_API_URL=http://localhost:8000
npm install
npm run dev
```
`VITE_API_URL` is the backend's address (the app adds `/api/v1` itself), and the backend's `CORS_ORIGINS` must include this site's address.
If `VITE_API_URL` is empty or the API is down, the site falls back to `public/data/rasoi-data.json`, so it never shows a blank page.

## Run with Docker (PostgreSQL + API + admin panel)
```bash
cp backend/.env.example backend/.env     # set DATABASE_URL, JWT_SECRET, BOOTSTRAP_PASSWORD, CORS_ORIGINS
docker compose up --build
```
- API: http://localhost:8000  ·  Admin panel: http://localhost:8000/admin/
- Database and uploaded photos live in the `pgdata` and `uploads` volumes.
- Build the customer website with `VITE_API_URL=https://your-api-domain npm run build` and host `dist/` on Netlify/Vercel/any static host. Add that domain to `CORS_ORIGINS`.

To serve the admin panel from FastAPI without Docker: `cd admin && npm run build` (the backend serves `admin/dist` at `/admin/`).

## What the admin panel does
- **Dashboard** – today's orders and revenue, open orders, last-7-days chart, best sellers.
- **Orders** – live list (auto-refreshes every 20 s), search by code/name/phone, filter by status, update status (one-tap *Out for delivery* on home-delivery orders) / payment / delivery person / ETA, delete. Customers see status, rider and ETA on the *Orders* tab of the website.
- **Menu** – add, edit, delete dishes; upload photos (JPG/PNG/WebP up to 3 MB); switch availability on/off (sold-out dishes disappear from the website and cannot be ordered); choose which dishes appear under "Our favourites"; sort order.
- **Website** – edit brand, tagline, contact numbers, the mobile number that receives order SMS, the UPI ID for the customer's Pay button, home banner text, benefit chips, highlight strip, order options and payment methods. "Reset to default" restores the original text.

## Customer API used by this site
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/menu` | Menu + website content + `categories` (same shape as `rasoi-data.json`, plus categories) |
| POST | `/api/v1/orders` | Place an order. Prices are recalculated on the server; sends an `Idempotency-Key` so a retry or double tap saves the order once. Rate-limited (10/min) |
| GET | `/api/v1/orders/{code}?phone=` | Order tracking: status, delivery person, ETA, items. Needs the code + the phone used to order. Rate-limited (20/min) |
| GET | `/media/...` | Dish photos |
| GET | `/health/live`, `/health/ready` | Health checks |

Order rules enforced by the server (and mirrored in the checkout form): phone 8-15 characters (digits, `+`, `-`, spaces); a delivery address of at least 5 characters for Home Delivery; the order option and payment method must be ones from `/api/v1/menu`; quantities 1-50 per dish; unavailable dishes are refused (the cart then refreshes and drops them).

The admin panel API (`/api/v1/auth`, `/categories`, `/dishes`, `/orders/{id}`, `/dashboard/stats`, `/settings`) is documented at `/docs` on the backend.

## Tests
```bash
cd backend && pip install -r requirements-dev.txt && TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/rasoi_test pytest
```

## Before going live
- Set `ENVIRONMENT=production`, a strong `JWT_SECRET`, all three `CLOUDINARY_*` values and `CORS_ORIGINS` to your real domains (no `*`); serve everything over HTTPS.
- Set `BEHIND_PROXY=true` on hosts with a proxy in front, so rate limits count each customer separately.
- Rate limits are in-memory per process; set `REDIS_URL` if you run several servers.
- Next features: phone-OTP customer login, Razorpay payments (verify webhooks on the server), multiple admin accounts, automatic server-side SMS (MSG91 / Twilio) and push notifications.
