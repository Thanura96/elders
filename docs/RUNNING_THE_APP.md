# Running Elders Connect

This guide walks through everything needed to run the full local application successfully: Next.js, the custom Socket.IO server, MongoDB Atlas, LiveKit, Stripe, and admin tools.

> **Important:** This project uses **Next.js 16**. Start with `npm run dev` (standard Next.js). LiveKit and Socket.IO were removed for the Connected product (in-person meetings only).

---

## 1. Prerequisites

Install or prepare the following:

| Requirement | Notes |
| --- | --- |
| **Node.js 20 LTS** or newer | Required |
| **npm** | Comes with Node |
| **MongoDB Atlas** cluster | Free M0 tier is fine for local work |
| **LiveKit Cloud** project | Required for video/audio calls |
| **Stripe account (test mode)** | Required for bookings and payouts |
| **Stripe CLI** (optional) | Needed only to forward webhooks locally |
| **Vercel Blob** (optional) | Needed only to test secure profile image uploads |

Check versions:

```bash
node --version   # should be v20+
npm --version
```

---

## 2. Install dependencies

From the project root:

```bash
cd elders   # or your local path to this repo
npm install --legacy-peer-deps
```

`--legacy-peer-deps` is required because NextAuth’s beta peer range does not yet include Next.js 16.

The `postinstall` script runs `prisma generate` automatically.

---

## 3. Configure environment variables

### Create `.env`

```bash
cp .env.example .env
```

Open `.env` and fill in real values. **Restart `npm run dev` after every `.env` change.**

### What each group unlocks

| Variables | Without them | With them |
| --- | --- | --- |
| `DATABASE_URL` + `AUTH_SECRET` | App cannot start usefully | Sign up, login, onboarding, explore, dashboard |
| LiveKit vars | Chat-only sessions may work; video/audio fail | Video + audio calls |
| Stripe vars + webhook | Booking/payment flows fail | Paid bookings + Connect payouts |
| `BLOB_READ_WRITE_TOKEN` | Profile image upload unavailable | Secure image uploads |

---

### A. Minimum (auth, profiles, discovery)

```env
DATABASE_URL="mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/elders_connect?retryWrites=true&w=majority"
AUTH_SECRET="paste-a-long-random-secret-here"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_SOCKET_URL="http://localhost:3000"
```

Generate `AUTH_SECRET`:

```bash
openssl rand -base64 32
```

#### MongoDB Atlas setup checklist

1. Create a cluster (M0 Free is fine).
2. Create a database user (username + password).
3. Under **Network Access**, allow your current IP (or `0.0.0.0/0` for quick local testing only).
4. Click **Connect → Drivers**, copy the connection string.
5. Replace `<password>` and set a database name (for example `elders_connect`).
6. Paste into `DATABASE_URL`.

If Atlas blocks your IP, login and Prisma commands will fail with DNS/network or authentication errors.

---

### B. LiveKit (video and audio)

From [LiveKit Cloud](https://cloud.livekit.io) → your project → **Settings → Keys**:

```env
LIVEKIT_API_KEY="..."
LIVEKIT_API_SECRET="..."
LIVEKIT_URL="wss://your-project.livekit.cloud"
NEXT_PUBLIC_LIVEKIT_URL="wss://your-project.livekit.cloud"
```

`LIVEKIT_URL` and `NEXT_PUBLIC_LIVEKIT_URL` should be the same WebSocket URL for local development.

Use Chrome, Firefox, Safari, or Edge, and allow camera/microphone when the browser prompts.

---

### C. Stripe (bookings and payouts)

Use **test mode** keys from the Stripe Dashboard:

```env
STRIPE_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_SOCKET_URL="http://localhost:3000"
```

#### Local webhooks (required for payment status updates)

1. Install the [Stripe CLI](https://stripe.com/docs/stripe-cli).
2. Run `stripe login`.
3. In a **second terminal**, keep this running:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

4. Copy the printed `whsec_...` value into `STRIPE_WEBHOOK_SECRET`.
5. Restart the app after updating `.env`.

Also enable **Stripe Connect** (Express) in your Stripe account so experts can complete onboarding for payouts.

---

### D. Optional — profile image uploads

```env
BLOB_READ_WRITE_TOKEN="vercel_blob_rw_..."
```

Without this token the rest of the app still runs; only secure image upload is disabled.

---

### Complete local `.env` example

```env
# Required
DATABASE_URL="mongodb+srv://..."
AUTH_SECRET="..."
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_SOCKET_URL="http://localhost:3000"

# LiveKit (video/audio)
LIVEKIT_API_KEY="..."
LIVEKIT_API_SECRET="..."
LIVEKIT_URL="wss://your-project.livekit.cloud"
NEXT_PUBLIC_LIVEKIT_URL="wss://your-project.livekit.cloud"

# Stripe (bookings/payouts)
STRIPE_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."

# Optional
BLOB_READ_WRITE_TOKEN="vercel_blob_rw_..."
```

Optional runtime overrides (usually not needed locally):

```env
PORT=3000
HOSTNAME=localhost
```

---

## 4. Sync the database schema

With a valid `DATABASE_URL`:

```bash
npx prisma db push
npx prisma generate
npm run db:indexes
```

This project uses MongoDB, so Prisma uses `db push` (not SQL migrations).

`npm run db:indexes` creates a **partial unique index** on `stripeAccountId` so many users can exist without Stripe, while real Connect account IDs stay unique. Run it after every `prisma db push`.

If this fails:

- Re-check username, password, and cluster host in `DATABASE_URL`
- Confirm Atlas Network Access allows your IP
- Confirm the password has no unescaped special characters (URL-encode if needed)

---

## 5. Start the application

```bash
npm run dev
```

You should see something like:

```text
> Ready on http://localhost:3000
```

Then open [http://localhost:3000](http://localhost:3000).

Keep that terminal open — it runs **both** Next.js and Socket.IO.

### Optional second terminal (payments only)

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

---

## 6. Quick smoke checks after start

1. Home page loads at [http://localhost:3000](http://localhost:3000).
2. Health endpoint:

```bash
curl http://localhost:3000/api/health
```

Expected in development:

```json
{ "status": "ok" }
```

3. Sign up works (create an account).
4. Onboarding saves bio + topics.
5. Explore lists experts (after at least one expert has completed onboarding).

---

## 7. Recommended first-use flow

1. **Expert account**
   - Sign up as Expert → complete onboarding.
   - On the expert dashboard, set a session price and finish Stripe Express Connect (test mode).
2. **Elder account**
   - Use a second browser (or private window).
   - Sign up as Elder → complete onboarding.
3. **Book / start a session**
   - As elder, open **Find Experts**, choose the expert, book or start a session.
4. **Pay (if using Stripe)**
   - Use Stripe test card: `4242 4242 4242 4242`
   - Any future expiry, any CVC, any ZIP/postcode.
5. **Communicate**
   - Join the session page.
   - Allow camera/microphone.
   - Confirm video/audio and chat (use two browsers so both sides are in the room).

---

## 8. Create the first administrator

Sign up normally with the email you want as admin, then:

```bash
npm run admin:grant -- admin@example.com
```

Sign out and sign in again. **Admin** appears in the navigation and `/admin` becomes available.

---

## 9. Production-style local verify

```bash
npx prisma validate
npm run build
npm start
```

Then:

```bash
curl http://localhost:3000/api/health
```

In production mode, missing required env vars make `/api/health` return:

```json
{ "status": "misconfigured" }
```

with HTTP `503`.

---

## Common problems

| Problem | What to do |
| --- | --- |
| Chat does not connect | Use `npm run dev`, not `next dev`. Confirm `NEXT_PUBLIC_SOCKET_URL=http://localhost:3000`. |
| Login / Prisma / DB errors | Fix `DATABASE_URL`, allow your IP in Atlas Network Access, rerun `npx prisma db push`. |
| App ignores new env values | Stop the server and start `npm run dev` again after editing `.env`. |
| Video/audio fails | Set all four LiveKit variables; allow camera/mic permissions; use a modern browser. |
| `npm install` peer dependency errors | Use `npm install --legacy-peer-deps`. |
| Stripe payment unavailable | Use `sk_test_` / `pk_test_` keys and keep `stripe listen` running. |
| Stripe Connect onboarding fails | Set `NEXT_PUBLIC_APP_URL=http://localhost:3000` exactly; enable Connect Express in Stripe. |
| Webhook events never arrive | Run Stripe CLI forwarder; put the CLI `whsec_...` into `STRIPE_WEBHOOK_SECRET`. |
| Admin redirects away | Run `npm run admin:grant -- your@email.com`, then sign out and back in. |
| Image upload fails | Add `BLOB_READ_WRITE_TOKEN` (optional for normal use). |
| Port already in use | Stop the other process on 3000, or set `PORT=3001` and update `NEXT_PUBLIC_APP_URL` / `NEXT_PUBLIC_SOCKET_URL`. |

---

## Command cheat sheet

```bash
# Install
npm install --legacy-peer-deps

# Database
npx prisma db push
npx prisma generate
npm run db:indexes

# Develop (Next.js + Socket.IO)
npm run dev

# Stripe webhooks (second terminal)
stripe listen --forward-to localhost:3000/api/webhooks/stripe

# Admin
npm run admin:grant -- admin@example.com

# Build / production local
npm run build
npm start

# Health
curl http://localhost:3000/api/health
```

---

## Production deployment

For Vercel, MongoDB Atlas, Stripe, LiveKit, and a dedicated Socket.IO host, see:

- [DEPLOYMENT.md](./DEPLOYMENT.md)
- [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md)
- [PHASES.md](./PHASES.md) for feature history by phase
