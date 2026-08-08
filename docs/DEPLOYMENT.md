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

Confirm Stripe domains and Vercel Blob image hosts are allowed by CSP in `next.config.ts`.

## 3. Stripe

- Point Connect webhooks to `/api/webhooks/stripe`.
- Use separate Stripe test and live keys.
- Enable Stripe Connect Express for provider payouts.

## 4. Rate limiting and monitoring

The app has process-local rate limits on sensitive actions. For horizontal scale, add shared WAF/edge limits. Monitor Stripe webhook failures and MongoDB Atlas alerts.
