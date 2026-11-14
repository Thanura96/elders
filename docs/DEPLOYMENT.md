# Production deployment

## 1. Database and schema

Create a MongoDB Atlas replica-set cluster. Set `DATABASE_URL`, then:

```bash
npx prisma generate
npx prisma db push
npm run db:migrate-connected
npm run db:indexes
```

MongoDB uses `db push` (not SQL migrations). Do not drop collections. `npm run db:indexes`
creates the partial unique indexes for optional legacy/payment identifiers; run it
after every schema push and before accepting payment webhooks.

## 2. Vercel frontend

Deploy the Next.js app to Vercel and configure values from `.env.example`. Set `NEXT_PUBLIC_APP_URL` to the canonical HTTPS URL. Add `BLOB_READ_WRITE_TOKEN` for profile uploads.

Confirm PayHere checkout domains and Vercel Blob image hosts are allowed by CSP in `next.config.ts`.

## 3. PayHere

- Set `PAYMENT_PROVIDER=PAYHERE`, `BOOKING_CURRENCY=lkr`, and PayHere merchant credentials.
- Point PayHere notify URL to `/api/webhooks/payhere` on your public HTTPS origin.
- Use sandbox credentials for staging; live credentials only in production.
- Provider payouts are manual via **Admin → Payouts** (no Connect transfers).

## 4. Booking maintenance scheduler

Set `CRON_SECRET` to a long random value. Configure your scheduler (Vercel Cron, GitHub Actions, or an operations scheduler) to call:

```text
GET https://your-canonical-domain/api/jobs/booking-maintenance
Authorization: Bearer <CRON_SECRET>
```

every 5–15 minutes. This releases unpaid 20-minute booking holds and sends in-app reminders for meetings in the next 24 hours. The endpoint returns `503` until `CRON_SECRET` is set and never accepts an unauthenticated maintenance run.

## 5. Rate limiting and monitoring

The app has process-local rate limits on sensitive actions. For horizontal scale, add shared WAF/edge limits. Monitor PayHere notify failures and MongoDB Atlas alerts.
