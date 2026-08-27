# Connected — Phase 2 Verification & Production Hardening Report

**Product:** Connected  
**Vision:** Connecting people through shared interests and meaningful real-world connections.  
**Date:** 9 August 2026  
**Scope:** Final verification + hardening of the existing implementation (no rebuild, no duplicate models, no destructive Mongo changes).

---

# 1. Executive Summary

**READY WITH CONDITIONS**

Core Phase 2 booking, Stripe authorize/capture + Connect, Meeting Details privacy, availability, locations, reviews, reports, and blocking are implemented and verified in code with passing automated checks.

Conditions before production:

1. Run `npx prisma db push` + `npm run db:seed-phase2` against Atlas (agent could not reliably reach Atlas).
2. Complete Stripe **test-mode** E2E (payment → webhook → confirm → Meeting Details → complete → refund) with real keys.
3. Decide **Stripe charge currency** for Sri Lanka (`BOOKING_CURRENCY` / PlatformSettings) — currently consistent **USD** end-to-end; do not display LKR while charging USD.
4. Deploy shared rate limiting at the edge (current limits are process-local).
5. Existing users who onboarded before this pass must add private contact phone on My Profile.

---

# 2. Verified Features

| Feature | Verified how |
|---------|----------------|
| Connected / Member / Provider terminology in app UI | Repo search; no Elder/Expert in `app/` / `components/` |
| No LiveKit / Socket.IO / video / chat deps or routes | `package.json` + route inventory |
| Prisma models present (Session, BookingSlot, ProviderAvailability, MeetingLocation, PaymentTransaction, PlatformSettings, Review, Report, UserBlock, Topic, User) | Schema inspection |
| Legacy `@map` elderId/expertId/livekitRoom retained | Schema |
| Provider availability CRUD | Actions + `/schedule` UI |
| Physical booking flow (topic/date/duration/location/review/pay) | Code path review |
| Server-side price / fee / earnings | `splitPayment` + createBooking (no client price fields) |
| Stripe PaymentIntent manual capture + Connect fee | payment-intent route |
| Webhook signature verification + PaymentTransaction idempotency | webhook route + `recordStripeEvent` |
| Meeting Details participant/admin gate | Page uses DB user role + participant IDs; unrelated users `notFound()` |
| Public profile excludes phone/WhatsApp/email/Stripe | `PUBLIC_PROFILE_SELECT` |
| Blocking enforced on discover + book + availability API | `isEitherBlocked` / exclusion IDs |
| Dual reviews after COMPLETED | moderation action + unique `[sessionId, reviewerId]` |
| Admin mutations use `requireAdmin()` | admin actions |
| `npx prisma validate` / generate / lint / build / unit tests | Commands run this pass |

---

# 3. Fixed Issues

| Problem | File(s) | Change | Reason |
|---------|---------|--------|--------|
| Overlapping bookings could race (unique only on exact start) | `prisma/schema.prisma`, `lib/booking-slots.ts`, `app/actions/booking.ts`, `lib/availability.ts` | Discrete 15-min `BookingSlot` occupancy ticks + `createMany`; unique `(providerId, scheduledAt)` | Prevent 10:00–11:00 vs 10:30–11:30 double book under concurrency |
| Cancel/refund without claim lock | `app/actions/booking.ts` | `updateMany` status claim before Stripe; refund idempotency key | Stop duplicate Stripe cancel/refund |
| PaymentIntent stuck after canceled PI | `app/api/stripe/payment-intent/route.ts` | Fresh idempotency key on retry; ACTIVE account checks | Recover payments after canceled intents |
| Contact fields never collected | `OnboardingForm`, `user.ts`, `ContactSettingsForm`, dashboard | Collect/validate/store phone (+ optional WhatsApp); require for book | COLLECT→VALIDATE→STORE→PROTECT→EXPOSE |
| Meeting Details admin via JWT only | `app/meetings/[sessionId]/page.tsx` | Reload user from DB for role/status | Stronger authorization |
| Self-booking allowed | `app/actions/booking.ts` | Reject `providerId === memberId` | Business rule |
| Suspended users could still book/pay via API | booking + payment-intent | Live `accountStatus` checks | AuthZ |
| Pre-payment review showed full street address | `BookingForm.tsx` | Show venue name + city only until confirmed | Privacy |
| Hardcoded `$` on PersonCard | `PersonCard.tsx` | `formatCents` + `BOOKING_CURRENCY` | Currency consistency |
| `account.updated` webhook re-notified | webhook route + optional `bookingId` on PaymentTransaction | Idempotent ledger per event+user | Duplicate notifications |
| Login brute force unlimited | `auth.ts` | Process-local rate limit | Hardening |
| Booking create unrated | `booking.ts` | Rate limit | Abuse control |
| Missing unit coverage for slots/status/privacy | `tests/booking-core.test.ts` | Expanded to 14 tests | Regression safety |

**Provider contact information was incomplete and has been fixed** (onboarding + profile editor + booking gates + Meeting Details exposure rules).

---

# 4. Remaining Issues

### CRITICAL
- Atlas `db push` / seed not verified from this environment — **must run on owner machine**.
- Stripe test-mode E2E not run here (no confirmed webhook delivery in this session).

### HIGH
- Process-local rate limits insufficient for multi-instance production (document + add edge WAF/shared limiter).
- Currency for Sri Lanka is a **business decision** — stack is USD-consistent; switching to LKR needs Stripe account support + `BOOKING_CURRENCY` + PlatformSettings aligned.

### MEDIUM
- Transactional email not implemented (in-app only).
- Automated meeting reminder **scheduler** not implemented (`MEETING_REMINDER` type exists only).
- Admin cancel-booking action not added (admin can view meetings; cancel remains participant-driven).
- Legacy float `price` / `pricePerSession` still written alongside cents for compatibility.
- Capture-complete path still relies on provider action + webhook; no separate admin force-complete.

### LOW
- Package name remains `"elders"` (not user-facing).
- Historical docs (`PHASES.md`) still contain old terminology by design.

---

# 5. Security Findings

| Finding | Status |
|---------|--------|
| Meeting Details IDOR (non-participant) | Mitigated (`notFound`) |
| Public profile contact leak | Mitigated (`PUBLIC_PROFILE_SELECT`) |
| Client-set price/fee/status | Mitigated (server calculates; no client status APIs) |
| Webhook signature bypass | Mitigated (`constructEvent`) |
| Duplicate webhook processing | Mitigated (`stripeEventId` unique) |
| Double refund race | Mitigated (status claim + refund idempotency key) |
| Double book overlap race | Mitigated (occupancy ticks) |
| Admin actions without server role | Mitigated (`requireAdmin`) |
| Blocked user still bookable via API | Mitigated (server checks) |
| Process-local rate limit | Documented remaining risk |
| API matcher excludes proxy auth | By design; each API uses `auth()` — verified on booking/payment |

---

# 6. Payment Findings

| Topic | Finding |
|-------|---------|
| Currency | Stored on booking; Stripe PI uses `booking.currency \|\| PlatformSettings \|\| BOOKING_CURRENCY`. Default **usd**. UI uses same helpers. |
| Payment flow | Create booking `PENDING_PAYMENT` → PaymentIntent manual capture → webhook `amount_capturable_updated` → `CONFIRMED`/`AUTHORIZED` → provider complete → capture → `COMPLETED`/`RELEASED` |
| Webhook | Signature verified; ledger idempotent; events: capturable, succeeded, failed, canceled, charge.refunded, account.updated |
| Connect | Express onboarding + status sync; destination charges + application fee |
| Platform fee | BPS via PlatformSettings / `PLATFORM_FEE_BPS`; integer `splitPayment` |
| Refunds | Stripe refund with idempotency; webhook updates; auth holds canceled |
| Idempotency | PaymentTransaction `stripeEventId`; PI create keys; refund keys |

**Stripe integration requires live test-mode verification.**

---

# 7. Privacy Findings

| Area | Finding |
|------|---------|
| Public profile | Name, bio, topics, languages, general location, rating, price, availability note — **no** phone/WhatsApp/email/Stripe |
| Meeting Details | Venue + partner contact after confirm; participants + DB-verified admin |
| Pre-pay booking review | Venue **name + city** only (full address after confirm) |
| IDOR | Unrelated user cannot open another booking’s Meeting Details |

---

# 8. Booking Findings

| Area | Finding |
|------|---------|
| Availability | DOW / start / end / timezone / active; server validates window |
| Double booking | Session overlap check + 15-min occupancy unique ticks |
| Cancellation | Policy service; optimistic status claim; Stripe cancel/refund |
| Status transitions | Documented in `lib/booking-status.ts`; complete/cancel enforce |
| Self-book | Rejected |

---

# 9. Contact Information Findings

### Provider contact information: **COMPLETE** (after this hardening pass)

Previously **INCOMPLETE** (schema fields unused).  
**Provider contact information was incomplete and has been fixed.**

| Aspect | Detail |
|--------|--------|
| Existing fields | `contactPhone`, `contactWhatsApp`, `email` (auth), `name` |
| Missing before fix | Collection UI + validation + booking gate |
| Collection | Onboarding + My Profile `ContactSettingsForm` |
| Validation | Zod + normalize (7–15 digits) |
| Storage | `User.contactPhone` / `contactWhatsApp` |
| Public exposure | **None** |
| Confirmed-booking exposure | Meeting Details to member/admin |
| Authorization | Server-side participant/admin only |
| Booking gate | Provider without phone cannot be booked |

### Member contact information: **COMPLETE** (after this hardening pass)

| Aspect | Detail |
|--------|--------|
| Existing fields | Same as provider |
| Collection | Onboarding + My Profile |
| Public exposure | **None** |
| Confirmed-booking exposure | Meeting Details to provider/admin |
| Booking gate | Member without phone cannot create booking |
| Email | Account email; admin-only on Meeting Details |

---

# 10. Notifications

| Channel | Status |
|---------|--------|
| In-app notifications | **Implemented** (booking/payment/refund/report/Connect) |
| Email | **Not implemented** |
| Automated reminders | **Not implemented** (enum only; no cron/worker) |

Documented: *"Automated reminder scheduler not implemented."*

---

# 11. Environment Variables

**Required:** `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`

**Optional:** `PLATFORM_FEE_BPS`, `FULL_REFUND_HOURS`, `LATE_CANCEL_REFUND_PERCENT`, `BOOKING_CURRENCY`, `BLOB_READ_WRITE_TOKEN`

**Removed (already absent):** LiveKit / Socket URL vars  

**Still unused at boot:** `assertProductionEnvironment` helper exists but is not forced on every request (health endpoint reports config).

Secrets are not referenced with `NEXT_PUBLIC_` for Stripe secret / webhook / DB / AUTH.

---

# 12. Dependencies

**Added (earlier Phase 2):** `vitest`  
**Removed:** none this pass (LiveKit/Socket already gone)  
**Still required:** Next, NextAuth, Prisma, Stripe, Zod, etc.

---

# 13. Database Changes

**Models modified:** `BookingSlot` (multi-tick occupancy; `sessionId` no longer unique alone), `PaymentTransaction.bookingId` optional  
**Models added this pass:** none  
**Indexes:** occupancy unique retained; `sessionId` index on slots  
**Legacy mappings retained:** `elderId`, `expertId`, `livekitRoom`

**No destructive database changes were performed.**  
Collections were not deleted. No reset commands run.

Owner must apply schema: `npx prisma db push` then `npm run db:seed-phase2`.

---

# 14. Test Results

| Check | Result |
|-------|--------|
| Prisma validation | **PASS** |
| Prisma generate | **PASS** |
| Lint | **PASS** |
| Build | **PASS** |
| Unit tests | **PASS** (14) |
| Manual UAT | **NOT RUN** (requires two browsers + Stripe listen + Atlas) |
| Stripe test | **NOT RUN** |
| MongoDB Atlas test | **NOT RUN** (connectivity from agent failed previously) |

---

# 15. Production Readiness

## READY WITH CONDITIONS

### Blockers / conditions

1. `npx prisma db push && npm run db:seed-phase2 && npm run db:indexes` on Atlas  
2. Stripe test-mode E2E + webhook events confirmed  
3. Explicit currency decision (keep USD or enable LKR in Stripe + env/settings together)  
4. Edge/shared rate limiting for multi-instance  
5. Manual UAT with Provider A / Member B / Unrelated C (IDOR + contact visibility)  
6. Existing users: save private phone on My Profile before booking  

### Explicit non-claims

- Do **not** claim email or automated reminders are live.  
- Do **not** claim Stripe/Atlas were verified in this environment.  
- Do **not** display LKR amounts unless Stripe currency is LKR.

---

## Allowed booking status transitions (reference)

See `lib/booking-status.ts`.

Typical happy path:

`PENDING_PAYMENT` → `CONFIRMED` (webhook) → `COMPLETED` (provider capture)

Cancel path:

open statuses → `CANCELLED` or `REFUND_PENDING` → `REFUNDED` (webhook)

Clients cannot set these fields directly.
