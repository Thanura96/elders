# Production deployment

## 1. Database and schema

Create a MongoDB Atlas replica-set cluster. Add its connection string as `DATABASE_URL`, then apply the schema and indexes:

```bash
npx prisma db push
npx prisma generate
```

MongoDB uses `db push`; Prisma's relational migration workflow is not available for this datasource.

## 2. Vercel frontend

Deploy the Next.js app to Vercel and configure every value from `.env.example`. Set `NEXT_PUBLIC_APP_URL` to the canonical HTTPS URL. Add `BLOB_READ_WRITE_TOKEN` to enable validated image uploads.

The app sets security headers in `next.config.ts`. Confirm Stripe's domains, LiveKit's WebSocket endpoint, and Vercel Blob image URLs are allowed by your final CSP.

## 3. Stripe and LiveKit

- Point Stripe Connect webhooks to `/api/webhooks/stripe` and enable the documented events in `docs/PHASES.md`.
- Use separate Stripe test and live keys.
- Restrict LiveKit Cloud API keys and rotate them regularly.

## 4. Socket.IO server

Vercel serverless functions are not suitable for a long-lived custom Socket.IO server. Deploy this repository's `server.ts` to a Docker VPS/container service with `docker compose up -d --build`, or run Socket.IO as a dedicated service. Put it behind HTTPS/WSS, set `NEXT_PUBLIC_SOCKET_URL` on the Vercel frontend to that public URL, and configure a sticky-session-capable proxy if multiple replicas are used.

## 5. Rate limiting and monitoring

The application has a process-local rate limiter for sensitive actions. For horizontally scaled production, enable equivalent shared limits in a WAF or API gateway (for example, Vercel Firewall/edge controls, Cloudflare, or Redis-backed limits). Monitor Stripe webhook failures, Socket.IO disconnects, LiveKit errors, and MongoDB Atlas alerts.
