# Connected — Product migration notes

**Product name:** Connected  
**Vision:** Connecting people through shared interests and meaningful real-world connections.

## What changed (Elders Connect → Connected)

| Before | After |
|--------|--------|
| Elders Connect | **Connected** |
| Role `ELDER` | Role / capability **MEMBER** |
| Role `EXPERT` | Role / capability **PROVIDER** |
| Find Experts | **Discover People** |
| Video / audio / chat (LiveKit + Socket.IO) | **Removed** — in-person meetings only |
| Instant sessions | Paid **physical meeting** bookings (Stripe) |

## Capabilities model

Users may hold one or both:

- `MEMBER` — discover people and book meetings  
- `PROVIDER` — offer knowledge/time and accept bookings  

`role` remains `MEMBER` | `PROVIDER` | `ADMIN` for primary display and admin gates.  
`capabilities: string[]` stores the flexible membership.

## Safe data migration

Existing MongoDB field names are preserved via Prisma `@map`:

- `memberId` → stored as `elderId`
- `providerId` → stored as `expertId`
- `meetingRef` → stored as `livekitRoom`

Run once after pulling this change:

```bash
npx prisma generate
npx prisma db push
npm run db:migrate-connected
npm run db:indexes
```

This updates `ELDER`→`MEMBER`, `EXPERT`→`PROVIDER`, seeds topics, and does **not** delete users.

## Removed packages / env

Removed: LiveKit, Socket.IO, custom `server.ts` (use `next dev` / `next start`).

Removed env vars: `LIVEKIT_*`, `NEXT_PUBLIC_LIVEKIT_URL`, `NEXT_PUBLIC_SOCKET_URL`.

## Navigation

Home · Discover People · Topics · My Meetings · My Profile · Availability (providers) · Admin

## Phase 2 booking stack

- Booking record remains `Session` (Mongo-compatible `@map` fields preserved).
- Human reference: `meetingRef` / `CON-YYYY-XXXXXX`.
- New models: `ProviderAvailability`, `MeetingLocation`, `PaymentTransaction`, `UserBlock`, `PlatformSettings`.
- Protected Meeting Details: `/meetings/[sessionId]`.
- Seed: `npm run db:seed-phase2`

## URL notes

Booking pages use `/bookings/[providerId]`. The previous folder name `[expertId]` was renamed; the URL path shape `/bookings/<id>` is unchanged for existing links.
