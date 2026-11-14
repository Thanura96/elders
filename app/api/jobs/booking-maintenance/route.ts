import { NextRequest, NextResponse } from "next/server";
import { releaseExpiredPaymentHolds } from "@/lib/booking-holds";
import { sendUpcomingMeetingReminders } from "@/lib/booking-reminders";

export const runtime = "nodejs";

/**
 * Call from a protected scheduler every 5–15 minutes. This endpoint refuses
 * to run unless CRON_SECRET is configured, so it cannot become a public write
 * endpoint by accident.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret) return NextResponse.json({ error: "Maintenance is not configured." }, { status: 503 });
  if (authorization !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [holds, reminders] = await Promise.all([
    releaseExpiredPaymentHolds(),
    sendUpcomingMeetingReminders(),
  ]);
  return NextResponse.json({ ok: true, releasedPaymentHolds: holds.released, remindersSent: reminders.sent });
}
