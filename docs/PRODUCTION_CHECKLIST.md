# Launch checklist

- [ ] Run `npx prisma db push` against the production Atlas cluster.
- [ ] Grant the first administrator: `npm run admin:grant -- admin@example.com`.
- [ ] Set all required environment variables from `.env.example` in Vercel and the Socket.IO host.
- [ ] Configure Stripe webhook signatures and test a destination-charge payout in test mode.
- [ ] Complete a Stripe Connect Express onboarding flow with a test expert.
- [ ] Configure Vercel Blob and verify invalid/oversized image uploads are rejected.
- [ ] Verify `/admin` redirects non-administrators and suspended/banned accounts cannot sign in.
- [ ] Test review and report workflows, including report resolution notification.
- [ ] Test keyboard-only navigation, visible focus, screen-reader labels, high contrast, and 200% zoom.
- [ ] Run `npm run build` and deploy the Socket.IO service with HTTPS/WSS.
- [ ] Enable backups, Atlas alerts, uptime checks, WAF/shared rate limiting, and secret rotation.
