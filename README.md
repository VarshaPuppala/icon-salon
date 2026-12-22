# ICON Salon & Tattoos: staff ordering app

A restaurant table ordering app, rebuilt for a salon: **each staff member takes the place of a table**. Built for Assignment 1 (Option B) of the Enable AI Academy Practical AI Cohort.

A customer scans the QR code at a staff member's chair, picks services from the ICON menu, and the request appears on that staff member's screen right away.

## What it does

| Who | Can do |
| --- | --- |
| Customer (no login) | Scan a QR code, choose services, follow the status, add more services, see and print the bill |
| Staff | See only their own customers, live. Move them through Waiting, In service, Done. Take payment. Add work done for walk-in customers, and see their own daily count |
| Owner | See everything, including who did which services each day. Edit the menu with prices and photos, manage staff, logins and QR cards, give discounts, view sales reports |

Extras: sales chart, CSV export for Excel, search and filters, sound alert for new requests, printable bills and QR cards.

## Stack

- React, TypeScript and Vite
- Supabase: Postgres, Auth, Realtime, Storage and Edge Functions
- Vercel for hosting

## Database

```
categories 1──* menu_items 1──* order_items *──1 orders *──1 staff 1──1 profiles (login and role)
```

- Row level security decides who can read what. Staff cannot load another person's bills even by calling the API directly.
- Orders are only changed through database functions (`place_order`, `settle_bill` and others). The phone sends service ids and quantities, and the database looks up prices and works out totals.
- Each bill line keeps a copy of the service name and price, so old bills stay the same when the menu changes.

## Run it yourself

1. Create a Supabase project and run the files in `supabase/migrations` in order.
2. Deploy both functions in `supabase/functions` with JWT verification off. Each one does its own check.
3. Add a one-time setup code: `insert into private.setup_code (code_hash) values (encode(sha256('YOUR-CODE'), 'hex'));`
4. Copy `.env.example` to `.env` and fill in your project URL and publishable key.
5. `npm install`, then `npm run dev`.
6. Open `/setup`, enter the code and create the owner login. The code stops working after that.
