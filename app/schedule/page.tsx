import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import BookingSessionCard from "@/components/booking/BookingSessionCard";
import Button from "@/components/ui/button";
import { isProvider } from "@/lib/capabilities";

type BookingStatus = "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED";
type PaymentStatus = "PENDING" | "AUTHORIZED" | "RELEASED" | "FAILED" | "REFUNDED" | "NOT_REQUIRED";

export default async function SchedulePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!isProvider(session.user)) redirect("/dashboard");

  const bookings = await prisma.session.findMany({
    where: { providerId: session.user.id, scheduledAt: { not: null } },
    orderBy: { scheduledAt: "asc" },
  });
  const memberIds = bookings.map((booking) => booking.memberId);
  const members = await prisma.user.findMany({
    where: { id: { in: memberIds } },
    select: { id: true, name: true },
  });
  const memberNames = new Map(members.map((member) => [member.id, member.name]));

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 flex flex-col gap-7">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="flex flex-col gap-2"><h1 className="text-4xl sm:text-5xl font-black text-blue-900 dark:text-blue-400">My schedule</h1><p className="text-xl font-bold text-zinc-600 dark:text-zinc-400">Your paid sessions, payment authorization, and release actions.</p></div>
        <Button href="/dashboard" variant="outline" size="md">Back to dashboard</Button>
      </div>
      {bookings.length ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {bookings.map((booking) => (
            <BookingSessionCard
              key={booking.id}
              booking={{
                id: booking.id,
                topic: booking.topic,
                price: booking.price,
                scheduledAt: booking.scheduledAt,
                status: booking.status as BookingStatus,
                paymentStatus: booking.paymentStatus as PaymentStatus,
              }}
              otherPersonName={memberNames.get(booking.memberId) ?? "Member"}
              viewerRole="PROVIDER"
              interactive
            />
          ))}
        </div>
      ) : (
        <div className="p-10 rounded-3xl border-3 border-dashed border-zinc-300 text-center flex flex-col items-center gap-4"><span className="text-5xl" aria-hidden="true">📅</span><p className="text-xl font-bold text-zinc-500">No paid sessions are scheduled yet.</p></div>
      )}
    </main>
  );
}
