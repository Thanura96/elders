import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AvailabilityQuerySchema } from "@/lib/validations/booking";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const providerId =
    request.nextUrl.searchParams.get("providerId") ||
    request.nextUrl.searchParams.get("expertId");

  const parsed = AvailabilityQuerySchema.safeParse({
    providerId,
    date: request.nextUrl.searchParams.get("date"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "A valid person and date are required." }, { status: 400 });
  }

  const id = parsed.data.providerId || parsed.data.expertId!;
  const start = new Date(`${parsed.data.date}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || start.toISOString().slice(0, 10) !== parsed.data.date) {
    return NextResponse.json({ error: "Choose a valid date." }, { status: 400 });
  }
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);

  const slots = await prisma.bookingSlot.findMany({
    where: {
      providerId: id,
      scheduledAt: { gte: start, lt: end },
    },
    select: { scheduledAt: true },
    orderBy: { scheduledAt: "asc" },
  });

  return NextResponse.json({
    bookedTimes: slots.map((slot) => slot.scheduledAt.toISOString()),
  });
}
