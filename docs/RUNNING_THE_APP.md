# Running Connected

This guide starts the Connected application locally (Next.js, MongoDB Atlas, Stripe).

> Connected uses **Next.js 16**. Start with `npm run dev`. LiveKit and Socket.IO are **not** part of this product.

## 1. Prerequisites

- Node.js **20 LTS** or newer
- npm
- A MongoDB Atlas cluster
- A Stripe account in **test mode** (for bookings/payouts)
- Optional: Stripe CLI for local webhooks
- Optional: Vercel Blob for profile image uploads

```bash
node --version
npm --version
```

## 2. Install

```bash
npm install --legacy-peer-deps
```

## 3. Environment

```bash
cp .env.example .env
```

Minimum:

```env
DATABASE_URL="mongodb+srv://..."
AUTH_SECRET="..."
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Stripe (bookings):

```env
STRIPE_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
```

Optional uploads:

```env
BLOB_READ_WRITE_TOKEN="vercel_blob_rw_..."
```

Generate `AUTH_SECRET`:

```bash
openssl rand -base64 32
```

## 4. Database

```bash
npx prisma db push
npx prisma generate
npm run db:migrate-connected
npm run db:indexes
```

## 5. Start

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Stripe webhooks (second terminal):

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

## 6. First-use flow

1. Sign up as a **Provider** (offer knowledge) → onboarding → set price + Stripe Connect on dashboard.
2. Sign up as a **Member** (discover people) in another browser → onboarding.
3. Member opens **Discover People**, chooses someone, **Book a Meeting**, pays with test card `4242 4242 4242 4242`.

## 7. Admin

```bash
npm run admin:grant -- admin@example.com
```

Sign out and back in.

## 8. Verify

```bash
npx prisma validate
npm run lint
npm run build
curl http://localhost:3000/api/health
```

## Common problems

| Problem | Fix |
| --- | --- |
| DB / login fails | Check `DATABASE_URL` and Atlas IP allowlist; rerun `npx prisma db push`. |
| Env ignored | Restart `npm run dev` after editing `.env`. |
| Stripe payments fail | Use test keys and keep `stripe listen` running. |
| Peer dependency install error | Use `npm install --legacy-peer-deps`. |

## Production

See [DEPLOYMENT.md](./DEPLOYMENT.md), [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md), and [CONNECTED_MIGRATION.md](./CONNECTED_MIGRATION.md).
