# InvoiceFlow — Online Invoice & Payment Tracker

A full-stack web app for managing clients, invoices, and payments. Built with React + Vite + Tailwind on the frontend and Node.js + Express + Prisma (SQLite) on the backend.

## Features

- **Auth**: Sign up, log in, log out (JWT + bcrypt), protected routes, password reset
- **Clients**: Add, edit, delete, and search clients
- **Invoices**:
  - Auto-incrementing invoice numbers (configurable prefix)
  - Multiple line items (description, quantity, rate, tax %)
  - Auto-calculated subtotal, tax, discount, and total
  - Statuses: Draft, Sent, Partially Paid, Paid, Overdue (overdue auto-detected)
  - Edit, duplicate, delete
  - Print and download as PDF
- **Payments**: Record payments (Cash/UPI/Bank/Card), partial payments, auto-updated balance/status, per-invoice history
- **Dashboard**: KPI cards, monthly revenue chart, recent invoices/payments, overdue alerts
- **Invoice list**: Filter by status/client/date range, search, sort, pagination
- **Reports**: Export invoices and payments to CSV
- **Settings**: Business name/logo/address, currency (default INR ₹), default tax %, invoice prefix
- **UI**: Responsive layout, sidebar navigation, dark/light mode, toasts, confirmations, form validation

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Recharts, Axios
- **Backend**: Node.js, Express
- **Database**: SQLite via Prisma
- **Auth**: JWT (jsonwebtoken) + bcryptjs

## Project Structure

```text
payment-tracker/
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── api/            # Axios client
│   │   ├── components/     # Layout, Sidebar, Modal, etc.
│   │   ├── context/        # Auth & Theme contexts
│   │   ├── pages/          # App pages
│   │   └── utils/          # Formatting helpers
│   ├── index.html
│   └── package.json
├── server/                 # Express backend
│   ├── prisma/
│   │   ├── schema.prisma   # Database schema
│   │   ├── seed.js         # Sample data
│   │   └── dev.db          # SQLite DB (created after setup)
│   ├── src/
│   │   ├── config/         # Prisma client
│   │   ├── controllers/    # Route handlers
│   │   ├── middleware/     # Auth & error handling
│   │   ├── routes/         # API routes
│   │   ├── utils/          # Helpers
│   │   └── index.js        # Server entry
│   ├── .env.example
│   └── package.json
├── package.json            # Root convenience scripts
└── README.md
```

## Prerequisites

- Node.js 18+ (tested with Node 20+)
- npm

## Setup & Run

### 1. Install dependencies

From the project root:

```bash
npm install
npm run install:all
```

Or install separately:

```bash
cd server && npm install
cd ../client && npm install
```

### 2. Configure environment

The server includes a ready-to-use `.env` for local development. If you need to customize it, copy the example:

```bash
cp server/.env.example server/.env
```

`server/.env` values:

```env
PORT=5000
DATABASE_URL="file:./dev.db"
JWT_SECRET="change-this-to-a-long-random-secret"
CLIENT_ORIGIN="http://localhost:5173"
```

### 3. Set up the database (migrate + seed)

```bash
npm run setup --prefix server
```

This runs Prisma generate, creates the SQLite database/migration, and seeds sample data.

### 4. Start the app

Run both frontend and backend together from the root:

```bash
npm run dev
```

Or run them in separate terminals:

```bash
# Terminal 1
cd server
npm run dev

# Terminal 2
cd client
npm run dev
```

### 5. Open the app

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api

## Demo Login

After seeding:

- **Email:** `demo@example.com`
- **Password:** `password123`

New users can also register from `/signup`. Every account has its own clients,
invoices, payments, and settings; data is always filtered by the logged-in user.

## Password Reset

Use the **Forgot password?** link on the login page. In development (when
`NODE_ENV` is not `production`), the API returns a reset token/link and the UI
displays a **Reset password now** button, because no email provider is
configured. To enable real email delivery, send the generated reset URL through
your email service in `server/src/controllers/authController.js` and leave
`NODE_ENV=production` so the token is never returned to the browser.

Reset tokens are random, stored as SHA-256 hashes, expire after 30 minutes, and
are cleared after a successful password change.

## Available Scripts

### Root
- `npm run install:all` — install server and client dependencies
- `npm run setup` — install deps + set up DB + seed
- `npm run dev` — run server and client together
- `npm run dev:server` — run backend only
- `npm run dev:client` — run frontend only
- `npm run seed` — seed sample data

### Server (`/server`)
- `npm run dev` — start API with nodemon
- `npm start` — start API with node
- `npm run setup` — prisma generate + migrate + seed
- `npm run seed` — seed sample data
- `npm run prisma:studio` — open Prisma Studio

### Client (`/client`)
- `npm run dev` — start Vite dev server
- `npm run build` — production build
- `npm run preview` — preview production build

## API Overview

Base URL: `/api`

- `POST /auth/signup` — register
- `POST /auth/login` — login
- `POST /auth/forgot-password` — request a password reset link
- `POST /auth/reset-password` — reset password with a valid token
- `GET /auth/me` — current user
- `GET/POST/PUT/DELETE /clients`
- `GET/POST/PUT/DELETE /invoices`
- `POST /invoices/:id/duplicate`
- `POST /invoices/:id/mark-sent`
- `GET/POST/DELETE /payments`
- `GET /dashboard` — dashboard stats
- `GET/PUT /settings`
- `GET /reports/invoices.csv`
- `GET /reports/payments.csv`

## Notes

- Overdue status is auto-detected when an invoice is not paid and its due date has passed.
- Draft invoices cannot accept payments (mark them as Sent first).
- CSV exports are authenticated; the UI downloads them via the API using your session token.
- PDF download uses client-side generation; the Print button also works for "Save as PDF".

## License

MIT (for demo/educational use).
