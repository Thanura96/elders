# Elders Connect — Progress Documentation (Phase 1 & Phase 2)

> **Historical archive.** The live product is now **Connected** (Member / Provider, in-person meetings).
> See [CONNECTED_MIGRATION.md](./CONNECTED_MIGRATION.md) and [RUNNING_THE_APP.md](./RUNNING_THE_APP.md) for current terminology and setup.
> This file documents the earlier Elders Connect phases and still mentions LiveKit/Socket.IO/Expert language for history only.

**Project:** Elders Connect (legacy name)  
**Goal:** Help isolated elders connect with experts or like-minded people to discuss favorite topics  
**Status:** Superseded by Connected migration  

---

## Product vision

A production-ready web platform where:

1. Users sign up as **Elder** or **Expert**
2. They complete a profile (bio + topics)
3. Elders browse and find experts by topic
4. They communicate via **video**, **audio**, **real-time chat**, and **notifications**

---

## Tech stack (as implemented)

| Layer | Technology |
|--------|------------|
| Framework | Next.js 16 (App Router) — spec said 15; project uses 16 |
| Language | TypeScript |
| Styling | Tailwind CSS + custom elder-friendly UI components |
| Database | MongoDB Atlas via Prisma ORM |
| Auth | NextAuth v5 (Credentials + JWT) |
| Forms | React Hook Form + Zod |
| Passwords | bcryptjs |
| Video/Audio | LiveKit Cloud |
| Real-time chat | Socket.IO (custom Node server) |
| Server logic | Server Actions + API routes |

---

# Phase 1 — Foundation, Auth, Profiles & Discovery

### Goal

Build the architecture, authentication, onboarding, and Explore page so elders can sign up, complete profiles, and browse experts by topic.

### Acceptance criteria — status

| Criteria | Status |
|----------|--------|
| User can sign up | Done |
| User can login | Done |
| User can complete onboarding | Done |
| User profile saves correctly | Done |
| Elder can browse experts by topic | Done |

---

### 1. Project architecture

```
app/
  (auth)/login/
  (auth)/signup/
  onboarding/
  explore/
  dashboard/
  api/auth/[...nextauth]/
components/
  ui/          (button, input, toast)
  forms/       (AuthForm, TopicSelector)
  cards/       (ExpertCard, EmptyState)
  AppNavbar.tsx
lib/
  auth.ts
  auth.config.ts
  prisma.ts
  validations/auth.ts
hooks/
types/
middleware.ts
prisma/schema.prisma
```

---

### 2. Configuration

- Prisma client singleton (`lib/prisma.ts`)
- MongoDB Atlas via `DATABASE_URL`
- NextAuth secret via `AUTH_SECRET`
- Environment variables for DB + auth

---

### 3. Prisma schema (Phase 1)

```prisma
enum Role { ELDER | EXPERT }

model User {
  id, name, email, password, role,
  bio?, topics[], image?,
  createdAt, updatedAt
}
```

---

### 4. Authentication

| Feature | Implementation |
|---------|----------------|
| Email/password signup | `app/actions/auth.ts` → `signUpAction` |
| Login | `loginAction` |
| Password hashing | bcryptjs (cost 12) |
| Session management | NextAuth JWT (`lib/auth.ts`, `lib/auth.config.ts`) |
| Protected routes | Middleware + page-level `auth()` checks |
| Role selection | Elder / Expert on signup |

**Middleware behavior:**

- Guests cannot access `/explore`, `/dashboard`, `/onboarding`
- Incomplete profiles are redirected to `/onboarding`
- Logged-in users on `/login` or `/signup` are redirected away

---

### 5. Onboarding

- Bio (Zod-validated, min length)
- Multi-select topics: History, Gardening, Religion, Travel, Music
- Profile image **placeholder** (real upload deferred)
- Session JWT updated after save so middleware sees completed profile

---

### 6. Explore page

- Shows users with role `EXPERT` and a non-null bio
- Topic filter via URL (`/explore?topic=History`)
- Expert profile cards
- Loading skeleton + error boundary
- Empty state when no experts match

---

### 7. Reusable components (Phase 1)

| Component | Purpose |
|-----------|---------|
| `AuthForm` | Login + signup |
| `TopicSelector` | Multi-select topics |
| `ExpertCard` | Expert profile display |
| `EmptyState` | Friendly empty UI |
| `AppNavbar` | Minimal navigation |

---

### 8. Elder-focused UI

- Large typography
- Large buttons / touch targets
- High contrast (blue / amber palette)
- Minimal navigation
- Simple language
- Responsive layout
- Accessibility focus (ARIA, focus rings, alerts)

---

### 9. UX quality

- Loading states (`explore/loading.tsx`)
- Error boundaries (`explore/error.tsx`)
- Form validation (Zod + RHF)
- Toast notifications

---

### Phase 1 user journey

```
Landing → Sign up (Elder/Expert) → Login
       → Onboarding (bio + topics)
       → Explore (browse experts by topic)
       → Dashboard (view own profile)
```

**Gap at end of Phase 1:** browse-only — no way to contact an expert yet.

---

# Phase 2 — Communication (Video, Audio, Chat, Notifications)

### Goal

Allow elders and experts to communicate through video calls, audio calls, real-time chat, and notifications.

### Acceptance criteria — status

| Criteria | Status |
|----------|--------|
| Two users can join same room | Done |
| Audio works | Done (LiveKit) |
| Video works | Done (LiveKit) |
| Chat works instantly | Done (Socket.IO) |
| Messages persist | Done (MongoDB) |
| Reconnect automatically | Done (Socket.IO + LiveKit) |

---

### 1. New Prisma models (Phase 2)

| Model | Purpose |
|-------|---------|
| `Session` | Links elder + expert; LiveKit room; VIDEO / AUDIO / CHAT; PENDING / ACTIVE / ENDED |
| `Message` | Chat messages tied to a session |
| `Notification` | Invites, new messages, session ended |

---

### 2. LiveKit video/audio

| Task | Implementation |
|------|----------------|
| Env vars | `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `LIVEKIT_URL`, `NEXT_PUBLIC_LIVEKIT_URL` |
| Token generation | `/api/livekit/token` |
| Secure room access | Only session elder/expert can get a token |
| Join validation | Session must exist, not ENDED, user must be a participant |
| Room UI | `/video/[sessionId]` |

**Call controls:**

- Camera on/off
- Mute/unmute
- Leave call (large button)
- Connection indicators
- Permission guidance (denied / unavailable / unsupported)

---

### 3. Socket.IO chat

| Task | Implementation |
|------|----------------|
| Custom server | `server.ts` (Next.js + Socket.IO) |
| Client | `lib/socket.ts` + `hooks/useSocket.ts` |
| Room joining | `join-session` event |
| Real-time messaging | `send-message` / `message` events |
| Persistence | Messages saved to MongoDB on send |
| Typing | Typing indicator events |
| Online status | Per-session online user list |
| Auto-reconnect | Infinite reconnect with backoff |

**Important:** Dev must use `npm run dev` → runs `tsx watch server.ts`. Plain `next dev` will not run Socket.IO.

---

### 4. New pages & components (Phase 2)

**Pages**

- `/video/[sessionId]` — call room + chat sidebar
- `/messages` — conversation list
- `/notifications` — alerts

**Components**

- Video: `VideoControls`, `ConnectionStatus`, `PermissionGuide`
- Chat: `ChatSidebar`, `MessageList`, `MessageInput`, `TypingIndicator`, `OnlineStatus`
- Notifications: `NotificationList`, `NotificationBell`
- Cards: `StartSessionButton` on expert cards (elders only)

**Hooks**

- `useSocket`
- `useChat`

**Server actions**

- `app/actions/session.ts` — create / end / list sessions
- `app/actions/notification.ts` — fetch / mark read

**API routes**

- `/api/livekit/token`
- `/api/messages/[sessionId]`

---

### 5. Accessibility (Phase 2)

- Large call controls
- Large leave button
- Camera/mic permission guidance
- Keyboard-friendly controls
- Screen-reader labels / live regions for status and typing

---

### 6. Error handling (Phase 2)

- Lost connection indicators + reconnect
- Permission denied guide
- Browser unsupported message
- Camera unavailable fallback (chat still usable)
- Video page loading + error boundaries

---

### Phase 2 user journey

```
Elder: Explore → Start Conversation (Video / Audio / Chat)
     → Session created → Expert notified
     → Both join /video/[sessionId]
     → LiveKit for A/V + Socket.IO chat
     → Messages saved; history reloads on reconnect
```

---

## Current folder map (Phases 1 + 2)

```
app/
  (auth)/login, signup
  onboarding/
  explore/
  dashboard/
  messages/
  notifications/
  video/[sessionId]/
  api/
    auth/[...nextauth]/
    livekit/token/
    messages/[sessionId]/
  actions/
    auth.ts, user.ts, session.ts, notification.ts
components/
  ui/, forms/, cards/
  video/, chat/, notifications/
lib/
  auth.ts, auth.config.ts, prisma.ts
  livekit.ts, socket.ts, socket-server.ts
  validations/auth.ts
hooks/
  useSocket.ts, useChat.ts
types/
  index.ts, session.ts, chat.ts, next-auth.d.ts
server.ts          ← custom Next + Socket.IO server
middleware.ts
prisma/schema.prisma
.env.example
docs/
  PHASES.md        ← this file
```

---

## Environment variables required

```env
DATABASE_URL=...
AUTH_SECRET=...

LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...
LIVEKIT_URL=wss://...
NEXT_PUBLIC_LIVEKIT_URL=wss://...
```

See `.env.example` for a template.

---

## How to run

```bash
npx prisma db push    # sync Session / Message / Notification models
npm run dev           # custom server (required for chat)
```

Production:

```bash
npm run build
npm start
```

---

## What is done vs still open

### Done

- Auth, roles, onboarding, explore
- Elder-friendly UI baseline
- Session creation between elder and expert
- Video + audio via LiveKit
- Real-time chat via Socket.IO with MongoDB persistence
- Notifications (in-app)
- Protected routes for messages, video, notifications

### Still open / deferred

- Real profile photo upload (placeholder only; mentioned as later work)
- Shared `constants/` for topics (topics still duplicated in a couple places)
- Full project README (still mostly default Next.js text)
- Phase 3 / Phase 4 (not specified yet)

---

## Suggested remaining phases (proposed; not yet specified)

| Phase | Focus |
|-------|--------|
| **3** | Deeper call UX, availability, richer session lifecycle |
| **4** | Safety (block/report), moderation, email alerts, production polish |

---

# Phase 3 — Scheduled paid sessions

### Included

- Experts can set a USD price per session and complete Stripe Connect Express onboarding.
- Elders can select an expert, one of that expert's topics, a date, and a 15-minute slot from 9:00 AM to 5:00 PM UTC.
- A `BookingSlot` compound unique index (`expertId`, `scheduledAt`) is created with the `Session` in an Atlas transaction, preventing simultaneous double bookings.
- The elder authorizes a Stripe PaymentIntent. It uses a destination charge with a 20% `application_fee_amount`; Stripe routes the other 80% to the expert's Express account when captured.
- Stripe webhooks move bookings from `PENDING` to `CONFIRMED` after authorization, and to `COMPLETED` with `RELEASED` payment after the expert completes the session.
- Dashboard, expert schedule, payment history, session cancellation, and earnings views are available.

### Required Stripe environment variables

```env
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Stripe webhook events

Register `/api/webhooks/stripe` for:

- `payment_intent.amount_capturable_updated`
- `payment_intent.succeeded`
- `payment_intent.payment_failed`
- `payment_intent.canceled`
- `account.updated`

For local testing:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

### Apply the Prisma schema

MongoDB does not support Prisma Migrate's SQL migration workflow. Apply this schema, including its indexes, with:

```bash
npx prisma db push
npx prisma generate
```

The manual-capture payment flow keeps card authorization valid by limiting scheduled bookings to the next six days. This avoids capturing a payment after Stripe's typical authorization window has expired.

---

# Phase 4 — Safety, administration, and production readiness

- `ADMIN` roles, protected `/admin` pages, account suspension/ban controls, and report resolution.
- One verified elder review per completed session, cached expert rating summaries, and review averages on expert cards.
- Session-bound user reports with private admin notifications and a moderation queue.
- Account-status enforcement at login, admin/action RBAC, authenticated Socket.IO handshakes, server-side message sanitization, CSRF origin checks, and rate limits on sensitive routes.
- Security headers, image optimization, validated Vercel Blob upload endpoint, health endpoint, pagination, and production deployment assets.

See `docs/DEPLOYMENT.md` and `docs/PRODUCTION_CHECKLIST.md` before launch.
