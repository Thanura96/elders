# Connected Phase 3 — Sri Lanka payment architecture

## 1. Stripe components removed

- Packages: `stripe`, `@stripe/stripe-js`, `@stripe/react-stripe-js`
- Routes: `/api/stripe/**`, `/api/webhooks/stripe`
- Connect onboarding UI and APIs
- PaymentIntent / destination-charge / application-fee flow
- Stripe Elements checkout UI
- Stripe env vars (`STRIPE_*`) from `.env.example` and runtime checks

Legacy Mongo-compatible fields were **kept** (not deleted):

- `User.stripeAccountId`, `User.stripeOnboardingComplete`
- `Session.stripePaymentIntentId`
- `PaymentTransaction.stripeEventId`, `stripePaymentIntentId`, `stripeCheckoutSessionId`, `stripeRefundId`
- Notification type `STRIPE_ONBOARDING` (enum value retained)

## 2. Payment architecture changes

- Generic gateway interface: `createPayment`, `verifyPayment`, `refundPayment`, `getTransaction`
- Providers: `PAYHERE` (default), `WEBXPAY` / `GENIE` (stubs), `MANUAL`
- Booking/payment code talks only to `@/lib/payments`
- PayHere checkout form redirect + server notify at `/api/webhooks/payhere`
- Booking confirmation only after **server-side** hash verification + amount check
- Money model is **fee-on-top**:
  - Provider price `300000` + 10% fee `30000` = member total `330000`
  - Provider earnings = full list price
- Currency default: **LKR**
- Completion creates a **manual** `ProviderPayout` (`PENDING`); no automatic transfers

## 3. Database changes

Additive schema only (`npx prisma db push` required on deploy):

- Enums: `PaymentProvider`, `ProviderPayoutStatus`
- `Session`: `paymentProvider`, `paymentOrderId`, `paymentExternalId`
- `PaymentTransaction`: gateway fields (`provider`, `gatewayEventId`, `orderId`, `externalId`, `refundExternalId`)
- Model: `ProviderPayout`
- Defaults: `PlatformSettings.currency = lkr`, `platformFeeBps = 1000`

**No destructive database changes were performed.** Collections were not dropped. Legacy `@map` fields were not renamed.

## 4. Environment variable changes

Removed (unused):

- `STRIPE_SECRET_KEY`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- `STRIPE_WEBHOOK_SECRET`

Added:

- `PAYMENT_PROVIDER` (default `PAYHERE`)
- `BOOKING_CURRENCY` (default `lkr`)
- `PLATFORM_FEE_BPS` (default `1000`)
- `PAYHERE_MODE` (`sandbox` | `live`)
- `PAYHERE_MERCHANT_ID`
- `PAYHERE_MERCHANT_SECRET`
- Optional: `PAYHERE_APP_ID`, `PAYHERE_APP_SECRET` (refund API)
- Optional: `MIN_PROVIDER_PRICE_CENTS`

No PayHere secrets are exposed to the client.

## 5. Dependencies removed

- `stripe`
- `@stripe/stripe-js`
- `@stripe/react-stripe-js`

## 6. Tests added / updated

`tests/booking-core.test.ts` now covers:

- Fee-on-top split (`300000` → total `330000`)
- Gateway amount conversion
- PayHere checkout/notify hash helpers
- Payment order ids
- Gateway refund cancellation policy (paid vs unpaid)
- Existing booking/privacy/status tests

Results: **18 tests passed**

## 7. Security findings

- Payment success is never trusted from the browser return URL alone
- PayHere notify verifies MD5 signature server-side
- Amount mismatch blocks confirmation
- Ledger writes are idempotent via `gatewayEventId`
- Cancel refunds are claim-locked; duplicate refund ledger rows are guarded
- Admin payout actions require `requireAdmin()`
- CSP `form-action` allows PayHere hostnames for checkout POST

## 8. Build results

| Check | Result |
| --- | --- |
| `npx prisma validate` | Pass |
| `npx prisma generate` | Pass |
| `npm test` | Pass (18) |
| `npm run lint` | Pass |
| `npm run build` | Pass |

## 9. Remaining blockers

1. Fill PayHere sandbox/live merchant credentials in `.env`
2. Run `npx prisma db push` against Atlas (network/IP allowlist must work)
3. Expose a public HTTPS notify URL for local/dev (`NEXT_PUBLIC_APP_URL` + tunnel)
4. Optional: configure `PAYHERE_APP_*` for automated refunds (otherwise refund via PayHere dashboard + support)
5. Update existing `PlatformSettings` row currency to `lkr` if an old `usd` row exists
6. Manual UAT: Member pay → notify confirm → complete meeting → Admin mark payout paid

## 10. Production readiness

**READY WITH CONDITIONS**

Conditions: PayHere credentials + public notify URL + successful `prisma db push` + end-to-end sandbox payment UAT.

Confirm: **No destructive database changes were performed.**
