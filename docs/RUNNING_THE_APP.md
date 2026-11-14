# Running Connected

This guide starts the Connected application locally (Next.js, MongoDB Atlas, PayHere).

> Connected uses **Next.js 16**. Start with `npm run dev`. LiveKit, Socket.IO, and Stripe are **not** part of this product.

## 1. Prerequisites

- Node.js **20 LTS** or newer
- npm
- A MongoDB Atlas cluster
- A PayHere merchant account (**sandbox** for local testing)
- Optional: Vercel Blob for profile image uploads

```bash
node --version
npm --version
```

## 2. Install

```bash
npm install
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
PAYMENT_PROVIDER="PAYHERE"
BOOKING_CURRENCY="lkr"
PLATFORM_FEE_BPS="1000"
PAYHERE_MODE="sandbox"
PAYHERE_MERCHANT_ID="..."
PAYHERE_MERCHANT_SECRET="..."
```

PayHere notify URL (configure in PayHere dashboard / checkout payload):

`https://YOUR_PUBLIC_HOST/api/webhooks/payhere`

For local notify testing, expose the app with a tunnel (ngrok, Cloudflare Tunnel, etc.) and set `NEXT_PUBLIC_APP_URL` to that HTTPS URL. Restart `npm run dev`, then open the tunnel URL in the browser. The configured host is the only tunnel origin allowed for development HMR and Server Actions.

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

## 6. First-use flow

1. Sign up as a **Provider** → onboarding → set meeting price (LKR) on dashboard + availability.
2. Sign up as a **Member** in another browser → onboarding (add phone).
3. Member opens **Discover People**, chooses someone, **Book a Meeting**, pays via PayHere.
4. After the meeting is completed, an **Admin** marks the provider payout as paid under **Admin → Payouts**.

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
npm test
curl http://localhost:3000/api/health
```

## Common problems

| Problem | Fix |
| --- | --- |
| DB / login fails | Check `DATABASE_URL` and Atlas IP allowlist; rerun `npx prisma db push`. |
| Env ignored | Restart `npm run dev` after editing `.env`. |
| PayHere payments fail | Confirm sandbox merchant id/secret, LKR currency, and a publicly reachable notify URL. |
| Booking blocked | Provider needs a price ≥ LKR 100 and payments must be configured. |

## Production

See [DEPLOYMENT.md](./DEPLOYMENT.md), [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md), and [PHASE3_PAYMENTS_REPORT.md](./PHASE3_PAYMENTS_REPORT.md).
