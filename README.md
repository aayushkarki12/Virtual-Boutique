# Orvane, a virtual boutique

An online shop you walk through. Scroll from the shopfront past the featured pieces, handbag shelves, jewellery cases and watch wall. Click a piece to pick it up, put it in the trolley, pay, and watch the receipt print.

Built with Next.js, React, TypeScript, Tailwind, Three.js (React Three Fiber), GSAP, Lenis, Postgres and Stripe.

## Set up

You need Node 20.9 or newer and Postgres running.

```sh
npm install
cp .env.example .env.local   # then fill it in
npm run db:setup             # creates the database, tables and sample catalogue
npm run dev                  # http://localhost:3000
```

For production: `npm run build`, then `npm start`. Serve it over HTTPS.

### Make yourself an admin

Register on the site, then run `npm run make-admin -- you@example.com`. The Admin link appears in the header.

## Environment variables

| Name | Needed | What it is |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | for cards | `pk_test_...`, safe in the browser |
| `STRIPE_SECRET_KEY` | for cards | `sk_test_...`, only used on the server |
| `STRIPE_WEBHOOK_SECRET` | recommended live | Confirms payments even if the customer closes the page |

For the webhook, point Stripe at `/api/stripe/webhook`.

## Test cards

Any future expiry and any security code.

| Number | Result |
|---|---|
| 4242 4242 4242 4242 | Paid |
| 4000 0000 0000 0002 | Declined |
| 4000 0025 0000 3155 | Asks for bank verification |

Sample discount codes: `WELCOME10`, and `ATELIER15` on orders of $1,000 or more.

## Where things are

| Path | What it holds |
|---|---|
| `src/components/boutique` | The 3D store. `layout.ts` decides what stands where, `Boutique.tsx` has the scroll-driven walk |
| `src/components/product` | The close-up, product cards, filters |
| `src/components/store` | Trolley, cart panel, header, shared state |
| `src/components/checkout` | Checkout, animated payment card, printing receipt |
| `src/components/admin` | Back office |
| `src/lib` | Server code: catalogue, cart, orders, accounts |
| `db` | Migrations and sample catalogue |

## How payment works

The server prices the order from the database, holds the stock and creates a Stripe payment. After the customer pays, the server asks Stripe whether the full amount arrived. Only then is the order marked paid and the animation shown. Unpaid orders are cancelled after 30 minutes and their stock is released.
