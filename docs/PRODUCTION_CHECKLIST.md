# Connected production checklist

## Data and deployment

- [ ] Back up the production MongoDB Atlas cluster, then run `npx prisma db push` and `npm run db:indexes`. Do not use destructive collection resets.
- [ ] Set `NEXT_PUBLIC_APP_URL` to the canonical custom HTTPS domain accepted by PayHere.
- [ ] Set PayHere live credentials only in production; use sandbox credentials in staging.
- [ ] Set a high-entropy `CRON_SECRET` and configure a protected scheduler to call `GET /api/jobs/booking-maintenance` every 5–15 minutes with `Authorization: Bearer <CRON_SECRET>`.
- [ ] Confirm the PayHere notify URL is publicly reachable on the same canonical domain.
- [ ] Enable Atlas backups, alerts, uptime checks, WAF/shared rate limiting, audit-log retention, and regular secret rotation.

## Critical user journeys

- [ ] A person can use one account to **discover and book** someone, then enable **Offer Meetings** without creating another account.
- [ ] An incomplete offer profile is not visible in Discover People.
- [ ] A published profile requires a bio, topics, private contact, meeting area, live offer, approved venue, and availability.
- [ ] A booking can only use a venue selected by that provider.
- [ ] Booking availability respects timezone, minimum notice, booking window, buffers, blackout dates, and occupied slots.
- [ ] An unpaid booking releases its occupied slots after the 20-minute payment hold.
- [ ] A browser payment return waits for verified PayHere webhook confirmation and never treats the return URL as proof of payment.
- [ ] Both participants must acknowledge attendance after the meeting ends; payout cannot be marked paid until the 48-hour safety window ends.
- [ ] Confirmed participants can coordinate in the booking message thread; no public profile exposes phone, WhatsApp, email, or exact address.
- [ ] Test cancellation/refund, no-show reporting, blocking, report resolution, and manual payout actions with sandbox data.

## Policy and operations

- [ ] Replace the starter privacy, terms, cancellation, and safety pages with final approved Sri Lankan legal copy, data-controller details, support contact, retention rules, and account-deletion process.
- [ ] Confirm marketplace payment and provider-payout responsibilities with PayHere, finance, and legal advisers before live payouts.
- [ ] Define a named on-call owner and response targets for payment exceptions, safety reports, disputes, and late gateway payments.
- [ ] Test keyboard-only navigation, screen-reader labels, 200% zoom, mobile touch targets, and plain-language copy with representative users.

## Verification

- [ ] Run `npm run lint`, `npm test`, and `npm run build` from the `elders` directory.
- [ ] Rehearse the release in staging with PayHere sandbox and a scheduler token before touching live credentials.
