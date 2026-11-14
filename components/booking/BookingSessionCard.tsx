import Link from "next/link";
import { CalendarDays, Clock3, CreditCard, UserRound } from "lucide-react";
import BookingActionButtons from "@/components/booking/BookingActionButtons";
import ReviewForm from "@/components/booking/ReviewForm";
import { formatCurrency, formatCents } from "@/lib/money";
import StatusBadge from "@/components/ui/StatusBadge";

interface BookingSessionCardProps {
  booking: {
    id: string;
    meetingRef?: string | null;
    topic: string | null;
    price: number | null;
    priceCents?: number | null;
    totalAmountCents?: number | null;
    providerEarningsCents?: number | null;
    currency?: string | null;
    scheduledAt: Date | null;
    endsAt?: Date | null;
    durationMinutes?: number | null;
    status: string;
    paymentStatus: string;
  };
  otherPersonName: string;
  viewerRole: "MEMBER" | "PROVIDER";
  interactive?: boolean;
  canReview?: boolean;
}

const paymentLabels: Record<string, string> = {
  PENDING: "Payment pending",
  PAID: "Paid",
  AUTHORIZED: "Payment authorized",
  RELEASED: "Payment released",
  FAILED: "Payment needs attention",
  REFUNDED: "Refunded",
  PARTIALLY_REFUNDED: "Partially refunded",
  NOT_REQUIRED: "No payment required",
};

export default function BookingSessionCard({
  booking,
  otherPersonName,
  viewerRole,
  interactive = false,
  canReview = false,
}: BookingSessionCardProps) {
  const cents =
    booking.totalAmountCents ??
    booking.priceCents ??
    (booking.price != null ? Math.round(booking.price * 100) : 0);
  const earnings = booking.providerEarningsCents ?? booking.priceCents ?? cents;

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#e5f1ef]">
            <UserRound className="h-6 w-6 text-[#1d5c63]" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xl font-extrabold text-zinc-900">{otherPersonName}</h3>
            <p className="text-base font-semibold text-zinc-700">{booking.topic ?? "Meeting"}</p>
            {booking.meetingRef && (
              <p className="text-sm font-bold text-zinc-500">{booking.meetingRef}</p>
            )}
          </div>
        </div>
        <StatusBadge status={booking.status} className="self-start" />
      </div>

      {booking.scheduledAt && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-base font-semibold text-zinc-700">
          <p className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-[#1d5c63]" aria-hidden="true" />
            {booking.scheduledAt.toLocaleDateString(undefined, { dateStyle: "full" })}
          </p>
          <p className="flex items-center gap-2">
            <Clock3 className="w-5 h-5 text-[#1d5c63]" aria-hidden="true" />
            {booking.scheduledAt.toLocaleTimeString(undefined, {
              hour: "numeric",
              minute: "2-digit",
              timeZoneName: "short",
            })}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-lg font-black text-zinc-950">
          <CreditCard className="w-5 h-5 text-[#c66d3d]" aria-hidden="true" />
          {cents > 0 ? formatCents(cents, booking.currency ?? "lkr") : formatCurrency(0)}
          {viewerRole === "PROVIDER" && cents > 0 && (
            <span className="text-sm font-bold text-zinc-500">
              · You receive {formatCents(earnings, booking.currency ?? "lkr")}
            </span>
          )}
        </p>
        <p className="text-sm font-extrabold text-zinc-500">
          {paymentLabels[booking.paymentStatus] ?? booking.paymentStatus}
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href={`/meetings/${booking.id}`}
          className="rounded text-base font-bold text-[#174b51] underline underline-offset-4 focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
        >
          Meeting Details
        </Link>
      </div>

      {interactive && (
        <BookingActionButtons
          sessionId={booking.id}
          status={booking.status}
          paymentStatus={booking.paymentStatus}
          scheduledAt={booking.scheduledAt}
          endsAt={booking.endsAt}
          durationMinutes={booking.durationMinutes}
          viewerRole={viewerRole}
        />
      )}
      {canReview && <ReviewForm sessionId={booking.id} otherPersonName={otherPersonName} />}
    </article>
  );
}
