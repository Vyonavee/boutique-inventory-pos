# Boutique Inventory & POS

A stock, sales and credit tracker built for small boutiques in Nairobi. It replaces the notebook and the WhatsApp threads with one app that works on a phone and a laptop at the till or at home.

**Live app:** https://boutique-inventory-pos.vercel.app/

![Sell screen](docs/screenshots/sell.png)

## Why I built it

Boutique owners sell the same clothes in several sizes and colours, give credit to regular customers, and take payment in cash and M-Pesa. Most track all of this in a notebook, so they lose sight of what is in stock, who owes them money and what they actually earn. This app tracks stock per size and colour, records every sale and repayment, and gives the owner a clear daily picture, while keeping costs and profit hidden from staff.

## Features

**Products and stock**
- Products with sizes and colours, each tracked separately, with product photos (compressed in the browser before upload)
- Search by name, size, colour or code, filter by category, see low-stock items at a glance
- Record deliveries in one batch, correct counts with a reason (damaged, lost, found), and see a full history of every change to stock

**Selling**
- Touch-friendly product tiles, a size and colour picker, discounts for bargaining
- Pay by cash (with change calculator), M-Pesa (code recorded) or credit with a deposit
- Customers can be added in the middle of a sale
- Receipts and payment reminders open in WhatsApp with the message already written

**Customers and credit**
- Who owes what, with a statement of every sale and repayment
- Record repayments in cash or M-Pesa; repayments can never exceed the balance owed

**Reports (owner only)**
- Sales, profit and average sale for today, yesterday, the last 7 days, this or last month, or any dates
- Daily sales chart, how customers paid, best sellers, colours that sell, what needs restocking, and total credit owed

**Staff**
- Two roles: owners see everything, attendants can sell, add customers and look up stock
- New sign-ups wait for the owner's approval, and accounts can be switched off at any time
- The shop can never be left without an active owner

## Screenshots

| Sign in | Products | Reports |
|---|---|---|
| ![Sign in](docs/screenshots/sign-in.png) | ![Products](docs/screenshots/products.png) | ![Reports](docs/screenshots/reports.png) |

| Sell on a phone | Customers and credit |
|---|---|
| ![Sell on a phone](docs/screenshots/sell-mobile.png) | ![Customers](docs/screenshots/customers.png) |

## Tech stack

- **Frontend:** React, TypeScript, Vite, React Router, lucide-react icons, hand-written CSS
- **Backend:** Supabase (PostgreSQL, Auth, Storage, Row Level Security)
- **Hosting:** Vercel

## How it works

A few design decisions worth knowing about:

- **Stock is a ledger, not a number someone edits.** Every change (delivery, sale, adjustment) is a row in `stock_movements`, and a database trigger keeps each size and colour's count up to date. Any count can be traced back to what caused it.
- **Sales happen in one safe database function.** `create_sale` locks the items, checks stock, takes prices from the database (never from the browser), saves the sale and its items together, and refuses to oversell, even if two attendants sell the last piece at the same moment.
- **Security is enforced in the database, not just the screens.** Row Level Security protects every table. Buying prices live in an owner-only table, the cost saved with each sale cannot be read from the app, and direct inserts into sales are blocked. A switched-off account is locked out by the database itself.
- **Reports are computed in SQL.** One owner-only function adds up sales, profit, daily totals and best sellers, so the browser never downloads raw sales data.
- **Credit balances are derived, not stored.** A view works out each customer's balance from their sales and repayments, so the figure can never drift out of date.

## Getting started

### What you need

- Node.js 20 or newer
- A free [Supabase](https://supabase.com) project

### 1. Clone and install

```bash
git clone https://github.com/Vyonavee/boutique-inventory-pos.git
cd boutique-inventory-pos
npm install
```

### 2. Add your Supabase keys

Copy `.env.example` to `.env.local` and fill in the two values from **Project Settings → API**:

```
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

Use only the public anon (publishable) key. Never put the `service_role` key in this project.

### 3. Set up the database

In the Supabase **SQL Editor**, run the files in the `supabase` folder **in this order**:

| File | What it sets up |
|---|---|
| `schema.sql` | Tables, stock triggers and the first security rules |
| `002_variant_active.sql` | Lets a size or colour be removed without losing history |
| `003_product_photos.sql` | Storage for product photos |
| `004_create_sale.sql` | The safe sale function |
| `005_customers_credit.sql` | Customer repayments and balances |
| `006_sales_report.sql` | The owner-only report function |
| `007_staff.sql` | Staff approval, switching accounts off, last-owner protection |
| `008_security.sql` | Private buying prices and sales only through `create_sale` |

### 4. Configure sign-in

In Supabase **Authentication**:
- **URL Configuration:** add `http://localhost:5173` as the Site URL, and add `http://localhost:5173/reset-password` (and your deployed address plus `/reset-password`) to the Redirect URLs
- **Email provider:** while developing, switch off *Confirm email* to avoid the built-in email rate limit

### 5. Run it

```bash
npm run dev
```

Open http://localhost:5173 and create an account. **The first account becomes the owner.** Later accounts wait on a "not active yet" screen until the owner approves them under **Staff**.

Set the shop's name in `src/brand.ts`.

## Roles

| | Owner | Attendant |
|---|---|---|
| Sell, add customers, record repayments | Yes | Yes |
| View products and stock levels | Yes | Yes |
| Add or edit products, record deliveries | Yes | No |
| See buying prices, profit and reports | Yes | No |
| Manage staff | Yes | No |

## Project structure

```
src/
  auth/         sign-in state, route guards, the "not active yet" gate
  components/   layout, dialogs and forms
  lib/          Supabase client and helpers (money, stock, receipts, date ranges, photos)
  pages/        one file per screen
supabase/       SQL files, run in order
```

## Roadmap

- A shareable customer catalogue with photos, prices and colours in stock
- Automatic M-Pesa payments with the Daraja STK push (today the M-Pesa code is typed in)
- A photo for each colour of a product
- Barcode or QR labels and scanning at the till
- Expenses, so reports can show net profit as well as gross profit
- Custom SMTP for reliable password-reset emails
- Automated tests

## Author

Built by Vyona Njeri as a holiday project.
[GitHub](https://github.com/Vyonavee) | [LinkedIn](www.linkedin.com/in/vyona-njeri-68aa4029a)