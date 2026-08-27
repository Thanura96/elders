import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { AvailabilityQuerySchema } from "@/lib/validations/booking";
import { listOpenSlotsForDate } from "@/lib/availability";
import { isEitherBlocked } from "@/lib/blocking";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = AvailabilityQuerySchema.safeParse({
    providerId: request.nextUrl.searchParams.get("providerId"),
    date: request.nextUrl.searchParams.get("date"),
    durationMinutes: request.nextUrl.searchParams.get("durationMinutes") ?? "60",
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "A valid person, date, and duration are required." }, { status: 400 });
  }

  if (await isEitherBlocked(session.user.id, parsed.data.providerId)) {
    return NextResponse.json({ error: "You cannot book this person." }, { status: 403 });
  }

  const durationMinutes = parsed.data.durationMinutes ?? 60;
  const { timezone, slots } = await listOpenSlotsForDate({
    providerId: parsed.data.providerId,
    dateYmd: parsed.data.date,
    durationMinutes,
  });

  return NextResponse.json({
    timezone,
    durationMinutes,
    /** ISO start times that are open for booking. */
    openSlots: slots,
    /** @deprecated kept for older clients */
    bookedTimes: [],
  });
}
