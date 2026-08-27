# Production deployment

## 1. Database and schema

Create a MongoDB Atlas replica-set cluster. Set `DATABASE_URL`, then:

```bash
npx prisma db push
npx prisma generate
npm run db:migrate-connected
npm run db:indexes
```

MongoDB uses `db push` (not SQL migrations). Do not drop collections.

## 2. Vercel frontend

Deploy the Next.js app to Vercel and configure values from `.env.example`. Set `NEXT_PUBLIC_APP_URL` to the canonical HTTPS URL. Add `BLOB_READ_WRITE_TOKEN` for profile uploads.

Confirm PayHere checkout domains and Vercel Blob image hosts are allowed by CSP in `next.config.ts`.

## 3. PayHere

- Set `PAYMENT_PROVIDER=PAYHERE`, `BOOKING_CURRENCY=lkr`, and PayHere merchant credentials.
- Point PayHere notify URL to `/api/webhooks/payhere` on your public HTTPS origin.
- Use sandbox credentials for staging; live credentials only in production.
- Provider payouts are manual via **Admin → Payouts** (no Connect transfers).

## 4. Rate limiting and monitoring

The app has process-local rate limits on sensitive actions. For horizontal scale, add shared WAF/edge limits. Monitor PayHere notify failures and MongoDB Atlas alerts.
