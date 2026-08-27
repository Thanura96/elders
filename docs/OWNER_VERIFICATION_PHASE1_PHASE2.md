# Connected — Phase 1 Cleanup & Phase 2 Delivery Report

**Purpose:** Owner verification against the Phase 1 cleanup audit prompt and the Phase 2 physical meeting booking / payment prompt.  
**Product:** Connected  
**Vision:** Connecting people through shared interests and meaningful real-world connections.  
**Date of this report:** August 2026  

> Historical Elders Connect notes remain in [`PHASES.md`](./PHASES.md). Migration details: [`CONNECTED_MIGRATION.md`](./CONNECTED_MIGRATION.md).

---

## How to use this document

1. Walk the **Acceptance checklists** with the product owner.
2. Spot-check the **Owner demo path**.
3. Confirm **what was intentionally not done** (safety constraints from the prompts).
4. Note **remaining owner actions** before production launch.

---

## Executive summary

| Phase | Prompt intent | Outcome |
|-------|---------------|---------|
| **Phase 1 cleanup** | Audit old terminology; fix obsolete UI/dead code; no destructive DB changes; no video/chat reintroduction | Done — user-facing product uses Connected / Member / Provider / Discover People / Book a Meeting |
| **Phase 2** | Production-ready **physical** meeting booking + Stripe payments, privacy, safety, admin | Done on top of existing `Session` booking stack (extended, not rebuilt) |

**Hard constraints honored in both phases**

- Did **not** rebuild the Next.js app from scratch  
- Did **not** introduce LiveKit, Socket.IO, WebRTC, video, audio, or chat  
- Did **not** delete MongoDB collections or reset the database  
- Did **not** rename Prisma `@map` legacy fields (`elderId` / `expertId` / `livekitRoom`)  

---

# Phase 1 — Cleanup audit

## Prompt goals

- Search the repo for old domain terms (Elder/Expert, LiveKit, Socket, video/chat, etc.)
- Classify remaining references (DB compatibility vs UI vs dead code)
- Fix only clearly obsolete **user-facing** copy and **dead application code**
- Pay special attention to `/bookings/[expertId]` and “your expert” / “elder” UI language
- Final UI terms: **Connected**, **Member**, **Provider**, **Discover People**, **Book a Meeting**
- Run `npx prisma validate`, `npm run lint`, `npm run build`

## What we did

### User-facing terminology

- Product name and copy aligned to **Connected**
- Roles/capabilities: **MEMBER** / **PROVIDER** (not Elder/Expert)
- Nav and discovery: **Discover People**
- Booking CTA: **Book a Meeting**
- Bookings route folder renamed: `app/bookings/[expertId]` → `app/bookings/[providerId]` (URL still `/bookings/<id>`)
- Renamed/removed expert-named UI (e.g. ExpertCard removed; Provider booking settings)

### Dead code / removed surfaces (already migrated or cleaned)

- LiveKit / Socket.IO packages and env vars  
- Custom `server.ts` chat server  
- `/video`, `/messages`, chat/video components, related API routes  
- Unused session-create stubs and obsolete notification icons for video/chat  

### Docs / ops

- Updated run/deploy docs away from LiveKit/Socket as required  
- Marked [`PHASES.md`](./PHASES.md) as historical archive  

### Verification commands (as of cleanup)

| Command | Result at cleanup |
|---------|-------------------|
| `npx prisma validate` | Pass |
| `npm run build` | Pass |
| `npm run lint` | Had pre-existing `any` lint issues at that time (later cleaned in Phase 2) |

## Remaining old terminology (intentional — do not “fix” casually)

| Reference | Why it remains |
|-----------|----------------|
| Prisma `@map("elderId")`, `@map("expertId")`, `@map("livekitRoom")` | Mongo field compatibility — renaming would break existing documents |
| `scripts/migrate-to-connected.ts` | One-time `ELDER`→`MEMBER`, `EXPERT`→`PROVIDER` migration |
| `docs/PHASES.md`, migration docs | Historical / explanatory |
| `package.json` name `"elders"` | npm package/repo name, not product UI |
| Atlas DB/user names containing “Elder” | Infrastructure credentials, not UI copy |
| Possible orphan `Message` collection in Mongo | Not deleted (prompt forbade destructive collection deletes) |

## Phase 1 acceptance checklist (owner)

- [ ] App brand reads **Connected** on home/nav/metadata  
- [ ] No user-facing **Elder** / **Expert** / **Elders Connect** in primary flows  
- [ ] Discovery labeled **Discover People**  
- [ ] Booking labeled **Book a Meeting**  
- [ ] No video call / live chat product surfaces  
- [ ] Booking URL works as `/bookings/<providerId>`  
- [ ] Owner understands legacy `@map` fields must stay until a planned DB migration  

---

# Phase 2 — Physical meeting booking & payments

## Prompt goals (condensed)

Build a production-ready **in-person** meeting platform:

1. Provider availability  
2. Physical meeting booking  
3. Stripe payment (webhook = source of truth)  
4. Stripe Connect provider payouts  
5. Platform commission  
6. Private meeting details after confirmation  
7. Approved meeting locations  
8. Cancellation + Stripe refunds  
9. Reviews  
10. Notifications (no Socket.IO)  
11. Reports / blocking / safety  
12. Admin management  
13. Security, indexes, accessibility, tests, build  

**Process followed:** audit existing code → extend `Session` (not invent a duplicate Booking model) → implement incrementally.

## Architecture decision

| Need | Choice |
|------|--------|
| Booking record | **Extend existing `Session` model** |
| Slot collision | Extend **`BookingSlot`** + server overlap checks |
| Payments | Existing Stripe Connect **destination charges** + **manual capture** |
| Fee config | `PlatformSettings` + env `PLATFORM_FEE_BPS` (not hardcoded only) |
| UI kit | Kept existing accessible components (did not replace working UI with a full shadcn rebuild) |

## Models

### Extended

- **`Session`** — booking: duration, endsAt, fee cents, location, statuses, booking reference (`meetingRef` → `CON-YYYY-XXXXXX`)  
- **`Review`** — dual reviews (`reviewerId` / `revieweeId`, unique per booking+reviewer)  
- **`Report`** — optional booking, description, target type  
- **`User`** — private contact fields, `priceCents`, timezone  
- **`BookingSlot`** — `endsAt`, duration  

### Added

- **`ProviderAvailability`** — day of week, start/end, timezone, active  
- **`MeetingLocation`** — approved public venues  
- **`PaymentTransaction`** — Stripe ledger + event idempotency  
- **`UserBlock`** — block enforcement  
- **`PlatformSettings`** — fee bps, refund policy hours/percent, currency  

## Member flow (implemented)

1. Discover People (`/explore`)  
2. View public profile (`/people/[id]`) — no private contact/email/Stripe IDs  
3. Book a Meeting (`/bookings/[providerId]`)  
4. Select topic, date, duration, **public** meeting location  
5. Review fee breakdown → **Pay & Book**  
6. Stripe authorize (`/payments/[sessionId]`)  
7. Webhook confirms → booking **CONFIRMED**  
8. **Meeting Details** (`/meetings/[sessionId]`) unlocks private venue/contact  
9. Provider marks complete → capture / release  
10. Both parties can review when **COMPLETED**  

## Provider flow (implemented)

- Set price + Stripe Connect (dashboard)  
- Weekly availability CRUD (`/schedule`)  
- See schedule / complete / cancel  
- Earnings via Connect application fee split  

## Stripe (implemented)

| Piece | Behavior |
|-------|----------|
| Payment | PaymentIntent, `capture_method: manual`, Connect destination + `application_fee_amount` |
| Source of truth | **Webhook** (not the success page alone) |
| Events | authorize (`amount_capturable_updated`), succeed, fail, cancel, `charge.refunded`, `account.updated` |
| Idempotency | `PaymentTransaction.stripeEventId` unique |
| Connect | Express onboarding + status sync |
| Refunds | Stripe refund API + webhook update (not DB-only “REFUNDED”) |

## Privacy & safety (implemented)

- Public profile DTOs / selects — no private phone/WhatsApp/email on explore/people  
- Meeting Details: only member, provider, or admin; gated until payment confirmed  
- Meeting Safety Tips on Meeting Details  
- Report user/booking; block user (excluded from discovery/booking server-side)  
- Prefer **approved public** meeting locations (admin-managed)  

## Admin (implemented / extended)

- Users, meetings, payments, reports, analytics (existing)  
- **Locations** — approve/manage venues (`/admin/locations`)  
- **Settings** — platform fee + cancellation refund policy (`/admin/settings`)  

## Key routes / actions

| Area | Paths / modules |
|------|-----------------|
| Availability | `app/actions/availability.ts`, `/schedule`, `/api/sessions/availability` |
| Booking | `app/actions/booking.ts`, `/bookings/[providerId]`, `/meetings/[sessionId]` |
| Stripe | `/api/stripe/payment-intent`, `/api/stripe/connect/*`, `/api/webhooks/stripe` |
| Policy / money | `lib/booking-policy.ts`, `lib/money.ts`, `lib/platform.ts`, `lib/availability.ts` |
| Safety | `app/actions/moderation.ts`, `lib/blocking.ts`, `lib/privacy.ts` |
| Seed | `npm run db:seed-phase2` |

## Tests & verification (Phase 2)

| Command | Result |
|---------|--------|
| `npx prisma validate` | Pass |
| `npm run lint` | Pass |
| `npm run build` | Pass |
| `npm run test` | Pass (core money / policy / overlap / booking-ref unit tests) |

**Package added:** `vitest`  

**Env documented in `.env.example`:** Stripe trio, `PLATFORM_FEE_BPS`, `FULL_REFUND_HOURS`, `LATE_CANCEL_REFUND_PERCENT`, `BOOKING_CURRENCY` — **no** LiveKit/Socket vars.

## Phase 2 acceptance checklist (owner)

1. [ ] Product name is **Connected**  
2. [ ] Inclusive (not elder-only) positioning  
3. [ ] Member / Provider terminology  
4. [ ] Discover people by shared interests  
5. [ ] Public profiles safe (no private contact)  
6. [ ] Providers define weekly availability  
7. [ ] Members book **physical** meetings  
8. [ ] Double booking blocked server-side  
9. [ ] Stripe payment works (test mode)  
10. [ ] Webhook is payment source of truth  
11. [ ] Stripe Connect for provider payouts  
12. [ ] Platform commission configurable  
13. [ ] Private info hidden before confirmation  
14. [ ] Meeting Details authorized only for participants/admin  
15. [ ] Approved meeting locations  
16. [ ] Cancellation works  
17. [ ] Stripe refunds (captured) / auth cancel (holds)  
18. [ ] Reviews after completed meetings (both sides)  
19. [ ] Reporting works  
20. [ ] Blocking works  
21. [ ] Admin locations + settings work  
22. [ ] No LiveKit  
23. [ ] No Socket.IO  
24. [ ] No video/audio/chat product  
25. [ ] Sensitive data protected on public routes  
26. [ ] PaymentTransaction ledger for auditability  
27. [ ] Critical business logic has unit tests  
28. [ ] Prisma validate passes  
29. [ ] Lint passes  
30. [ ] Production build passes  

---

# Owner demo path (recommended)

### A. One-time local DB setup

```bash
npx prisma generate
npx prisma db push
npm run db:migrate-connected   # if roles not yet migrated
npm run db:indexes
npm run db:seed-phase2         # locations + platform settings
npm run dev
```

Configure Stripe test keys + `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.

### B. Happy path

1. Sign up as **Provider** → onboarding → set price → Connect Stripe → add availability windows  
2. Sign up as **Member** (second browser) → Discover People → open profile → **Book a Meeting**  
3. Choose topic / date / duration / public location → review fees → pay with test card `4242…`  
4. Confirm webhook moved booking to confirmed  
5. Open **Meeting Details** — private venue visible  
6. After start time, provider marks meeting complete  
7. Both leave reviews  
8. Optional: cancel/refund, report, block, admin location/settings  

---

# What was intentionally out of scope / deferred

| Item | Notes |
|------|-------|
| Full shadcn/ui install | Prompt suggested shadcn; existing accessible UI was kept to avoid replacing working surfaces |
| Email delivery | In-app notifications exist; transactional email provider not wired |
| Automated meeting reminders cron | Notification **type** exists; scheduler job not shipped |
| LKR as default currency | Stack remains Stripe currency configurable (default `usd`); UI examples can show local formatting later |
| Renaming Mongo fields off `elderId`/`expertId`/`livekitRoom` | Forbidden without a deliberate data migration |
| Deleting old `Message` collection | Forbidden by “no destructive collection deletes” |
| Atlas `db push` from CI agent | May need to be run on owner machine if Atlas network blocks the agent |

---

# Remaining production risks (owner must acknowledge)

1. Run `prisma db push` + `db:seed-phase2` against the real Atlas cluster before UAT  
2. Configure live Stripe keys, Connect, and webhook events (including `charge.refunded`)  
3. Providers cannot be booked until **price + Connect + availability + approved locations** exist  
4. Rate limiting is in-process (needs edge/WAF for multi-instance)  
5. Expand tests for webhook/IDOR e2e before large launch  
6. Collect private contact (phone/WhatsApp) in profile UI if Meeting Details should show them  

---

# Files / areas changed (high level)

**Phase 1 cleanup:** bookings folder rename, terminology/copy, dead LiveKit/Socket/video/chat removal, docs updates, env cleanup  

**Phase 2:** `prisma/schema.prisma`, booking/availability/moderation/admin actions, Stripe webhook + payment intent, Meeting Details page, availability manager, admin locations/settings, `lib/*` booking engine, `tests/booking-core.test.ts`, `.env.example`, seed script  

---

# Sign-off

| Role | Name | Date | Result |
|------|------|------|--------|
| Product owner (prompt author) | | | ☐ Approved / ☐ Changes requested |
| Engineering | | | ☐ Delivered as documented |

**Change requests / notes**

_Write owner feedback here._
