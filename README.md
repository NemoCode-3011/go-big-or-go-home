# GO BIG OR GO HOME

[![CI](https://github.com/NemoCode-3011/go-big-or-go-home/actions/workflows/ci.yml/badge.svg)](https://github.com/NemoCode-3011/go-big-or-go-home/actions/workflows/ci.yml)

A full-stack gaming e-commerce store for consoles, video games and gaming gear, built for customers in Nigeria. Prices show in naira, US dollars or pounds, and delivery covers all 36 states and the FCT.

**Live demo:** [gobigorgohome-eight.vercel.app](https://gobigorgohome-eight.vercel.app)

> This is a portfolio project. It's deployed and working end to end, but payments run in **Paystack test mode** and no real goods are sold or shipped. Use a [Paystack test card](https://paystack.com/docs/payments/test-payments/) to try checkout.

![GO BIG OR GO HOME](client/public/og-image.png)

Built by [Temilade Adeniyi](https://adeniyitemilade-nine.vercel.app/), Trilot Technologies.

## What it does

**For customers**

- A catalogue with categories, spec filters and live counts, imported from RAWG (games) and Icecat (hardware)
- Search with full-text, prefix and fuzzy matching, and suggestions as you type
- A cart with prices checked on the server, synced across devices for signed-in customers
- **Build your setup:** pick a console or PC part by part, with live checks that everything works together
- **AI setup suggestions:** describe what you want ("PS5 for two players, under ₦1.2m") and Google Gemini fills in the builder
- A wishlist that works signed out and follows you once you sign in
- Reviews from verified buyers only, held until staff approve them
- Accounts: sign-up, email verification, password reset, saved addresses and order history
- Checkout with Paystack, delivery zones and discount codes
- Guest order tracking through a signed link, no account needed
- After buying: cancel before it ships, finish or cancel an unpaid order, report a problem with photos, and request a return

**For staff**

- Owner, manager and support roles, with permissions checked on every request, team invites and an audit log of staff actions
- Orders: status, courier and tracking number, cancellations
- Products, images (uploaded to Cloudflare R2) and inventory
- Discount codes, homepage campaigns and curated collections
- Payment issues and refunds through Paystack's API
- A problem-report inbox with unread badges
- Returns with an inspection step: accept, restock and refund, or decline and send the item back at the customer's cost
- Review moderation
- Newsletter subscribers

## How it's put together

One repository with two apps:

- `client/`: React 19, TypeScript and Vite, styled with Tailwind CSS v4. TanStack Query for server data, Zustand for the cart and currency, React Hook Form with Zod for forms, GSAP and Motion for animation.
- `server/`: Express 5 and TypeScript. PostgreSQL through `pg` with plain SQL (numbered migration files, no ORM), Redis through `ioredis`, Zod for validation and Argon2 for passwords.

The server follows routes → controllers → models, with each model holding its own SQL. Logic that spans several tables, like the cart, checkout, payments and refunds, lives in services.

### What happens when someone pays

```mermaid
flowchart LR
  A[Checkout] --> B[Server re-prices the cart]
  B --> C[Stock locked and held 30 min]
  C --> D[Paystack checkout]
  D --> E[Webhook signature verified]
  E --> F[Amount and currency re-checked with Paystack]
  F --> G[Marked paid, exactly once]
```

- **The browser's totals are never trusted.** The server prices the cart again from the database, then locks and reserves the stock in one transaction, so two people can't pay for the last item.
- **Paystack webhooks are verified** with an HMAC SHA-512 signature and a constant-time comparison, then the payment is checked with Paystack again before the order is marked paid. A payment can only be completed once, so a repeated webhook can't send two confirmation emails.
- **Discount codes are claimed atomically** at checkout, so a code with a usage limit can't be used past it by people checking out at the same moment.
- **Background jobs** reconcile payments still pending after 30 minutes, release expired stock holds and retry failed emails. They run through `POST /internal/jobs/run`, protected by a shared secret, so any scheduler can call them.

### Build your setup, and where the AI fits

The builder has one job: never let someone buy parts that don't work together.

- **The rules are plain functions with no database**, so each one is unit-tested on its own. A console setup checks that games, controllers and accessories match the console's platform, and that a monitor suits what the console can output. A PC setup checks the processor socket against the motherboard, memory type, graphics card length against the case, and power supply headroom.
- **The server is the only judge.** Every change sends the setup to one endpoint, which answers with what fits, the reason for anything that doesn't, the total and whether it can go in the bag. The browser can't be talked into accepting a setup that doesn't fit.

```mermaid
flowchart LR
  A[Shopper's wishes] --> B[Gemini picks from in-stock options]
  B --> C[Server drops unknown ids and wrong slots]
  C --> D[Same fit rules as the manual builder]
  D --> E[Picks shown with reasons and the real total]
```

**The AI suggests, the code decides.** Gemini only sees what's in stock, and has to answer in a fixed JSON shape. Its answer is then checked like any other input: ids it made up, parts in the wrong slot and anything past a slot's limit are dropped, and the normal fit rules run. The total and the budget bar come from the server, not from the AI's summary.

Around that:

- The key stays on the server. The call is plain HTTP with a 15-second timeout.
- Five suggestions an hour per person, and a daily cap for the whole store, both counted in Redis, keep it inside Gemini's free tier.
- The shopper's text goes to Gemini as wishes only, with an instruction to ignore anything that tries to change the rules. Even if that fails, the checks above still apply.
- If Gemini is slow, down or out of quota, the shopper gets a friendly message and the manual builder keeps working.

### Other decisions worth knowing about

- **Guest orders use signed links.** An order page opens for its owner or for someone holding a short-lived signed token. Everyone else gets the same 404, so references can't be guessed.
- **Uploaded photos are resized to WebP** with `sharp`, which also strips location data from customers' photos, before they go to R2.
- **Refunds use our own reference**, so a refund can be matched and synced with Paystack even if the first response is lost.
- **Only one campaign can be live at a time**, enforced by a database constraint rather than by the app alone.

### Hosting (all on free tiers)

| Part | Service |
| --- | --- |
| Client | Vercel, which forwards `/api` to the server so session cookies stay first-party |
| Server | Render |
| PostgreSQL | Neon |
| Redis | Upstash |
| Images | Cloudflare R2 |
| Email | Brevo, over its HTTP API |

The server sleeps on Render's free plan, so the first visit after a quiet spell can take up to a minute. The site shows a notice while it wakes up.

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
   cp .env.example .env    # then fill in PAYSTACK_SECRET_KEY, JOB_SECRET and ORDER_TOKEN_SECRET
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

4. Create an account in the app, then make yourself the shop owner so you can reach the staff area at `/admin`:

   ```bash
   cd server
   npm run make-owner -- you@example.com
   ```

Emails sent while developing show up in Mailpit at http://localhost:8025. In development the client forwards `/api` to the server, so both run on one origin.

### Other server scripts

```bash
npm run import          # Import the catalogue from RAWG and Icecat (needs their keys in .env)
npm run check:sources   # Check the RAWG and Icecat keys work (read-only)
npm run images:to-r2    # Move product images to Cloudflare R2
npm run jobs            # Run the background jobs once
npm run ai:try -- "PS5 for two players under 1.2 million naira"   # Try an AI suggestion (add "pc" for a PC)
npm run typecheck       # Type-check without running
```

## Environment variables

[`server/.env.example`](server/.env.example) lists every variable the server reads. The server refuses to start without `DATABASE_URL`, `REDIS_URL`, `APP_URL`, `MAIL_FROM`, `JOB_SECRET`, `PAYSTACK_SECRET_KEY` and `ORDER_TOKEN_SECRET`.

- With `BREVO_API_KEY` set, email goes through Brevo. Without it, email goes to Mailpit over SMTP.
- Image uploads need the `R2_*` variables.
- AI suggestions need `GEMINI_API_KEY` (from Google AI Studio) and `GEMINI_MODEL`. Without the key, the feature is switched off and the builder still works.
- Use a Paystack **test** key, and never commit your real `.env`.

## Tests

83 tests run on every push through GitHub Actions, against a real PostgreSQL and Redis.
They cover the parts where mistakes cost money: checkout pricing, stock that can't be oversold
when several people buy at once, payments that complete exactly once, discount limits, refunds
that can't exceed what was paid, and returns. They also cover the setup builder's fit rules,
review eligibility, and AI suggestions (with Gemini mocked), including made-up picks being dropped.

```bash
cd server
npm test
```

- "Build your setup": choosing a console, controller and accessories together as one bundle