# GO BIG OR GO HOME

A gaming e-commerce store for games, consoles and gear. Prices show in naira, US dollars or pounds, and delivery is within Nigeria.

> **Status: in development.** The storefront, accounts and checkout work locally. Staff tools are only partly built, and the store is not deployed yet.

## What's built and what isn't

| Area | Status |
|---|---|
| Catalogue with categories, spec filters and live counts | Built |
| Product search (full-text, prefix and fuzzy matching) with suggestions | Built |
| Cart with prices checked on the server, synced for signed-in customers | Built |
| Accounts: sign-up, email verification, password reset, sessions, CSRF protection, rate limits | Built |
| Account area: profile, saved addresses, settings, order history | Built |
| Currencies (NGN, USD, GBP), delivery zones and discount codes | Built |
| Checkout with Paystack: signed webhooks, stock reservations, payment reconciliation | Built, tested in Paystack test mode |
| Guest order lookup and order confirmation emails | Built |
| Staff: roles and permissions, team invites, audit log, overview page | Built |
| Staff: managing products, orders and stock | Not built yet |
| Returns and disputes | Not built yet |
| Product image uploads (Cloudflare R2) | Not built yet |
| Promotional banners and seasonal themes | Not built yet |
| Privacy, terms and delivery pages | Placeholder pages only |
| Automated tests and CI | Not set up yet |
| Deployment | Not deployed yet |

## How it's put together

One repository with two apps:

- `client/`: React, TypeScript and Vite. TanStack Query for server data, Zustand for the cart and currency, React Hook Form with Zod for forms, GSAP and Motion for animation.
- `server/`: Express 5 and TypeScript. PostgreSQL through `pg` with plain SQL (numbered migration files, no ORM), Redis through `ioredis`, Zod for validation, Argon2 for passwords and Nodemailer for email.

The server follows routes → controllers → models, with each model holding its own SQL. Logic that spans several tables, like the cart, checkout and payments, lives in services. In development the client proxies `/api` to the server, so both run on one origin and session cookies just work.

**A few decisions worth knowing about:**

- **Stock is reserved when checkout starts**, not when payment lands, so two people can't pay for the last item. Reservations that are never paid for get released.
- **Paystack webhooks are verified** with an HMAC signature and a constant-time comparison before an order is touched.
- **Background jobs** (reconciling pending payments, releasing expired reservations, retrying failed confirmation emails) run through `POST /internal/jobs/run`, protected by a shared secret, so any scheduler can call them. You can also run them by hand with `npm run jobs`.
- **The catalogue is imported** from RAWG (games) and Icecat (hardware) rather than typed in by hand.

## Running it locally

You'll need Node.js, npm and Docker.

1. Start PostgreSQL, Redis and Mailpit (which catches outgoing email):

   ```bash
   docker compose up -d
   ```

2. Set up and start the server:

   ```bash
   cd server
   npm install
   cp .env.example .env    # then fill in PAYSTACK_SECRET_KEY and JOB_SECRET
   npm run migrate
   npm run seed
   npm run dev             # http://localhost:4000
   ```

3. In another terminal, start the client:

   ```bash
   cd client
   npm install
   npm run dev             # http://localhost:5173
   ```

4. Create an account in the app, then make yourself the shop owner so you can reach the staff area:

   ```bash
   cd server
   npm run make-owner -- you@example.com
   ```

Emails sent while developing show up in Mailpit at http://localhost:8025.

### Other server scripts

```bash
npm run import          # Import the catalogue from RAWG and Icecat (needs their keys in .env)
npm run check:sources   # Check the RAWG and Icecat keys work (read-only)
npm run jobs            # Run the background jobs once
npm run typecheck       # Type-check without running
```

## Environment variables

[`server/.env.example`](server/.env.example) lists every variable the server reads. The server refuses to start if `DATABASE_URL`, `REDIS_URL`, `APP_URL`, `SMTP_HOST`, `MAIL_FROM`, `JOB_SECRET` or `PAYSTACK_SECRET_KEY` is missing. Use a Paystack **test** key while developing, and never commit your real `.env`.
