import { CalendarDays, Clock3, CreditCard, UserRound } from "lucide-react";
import BookingActionButtons from "@/components/booking/BookingActionButtons";
import ReviewForm from "@/components/booking/ReviewForm";
import { formatCurrency, PLATFORM_COMMISSION_RATE } from "@/lib/stripe";

interface BookingSessionCardProps {
  booking: {
    id: string;
    topic: string | null;
    price: number | null;
    scheduledAt: Date | null;
    status: "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED";
    paymentStatus: "PENDING" | "AUTHORIZED" | "RELEASED" | "FAILED" | "REFUNDED" | "NOT_REQUIRED";
  };
  otherPersonName: string;
  viewerRole: "MEMBER" | "PROVIDER";
  interactive?: boolean;
  canReview?: boolean;
}

const statusStyles = {
  PENDING: "bg-amber-100 text-amber-950 border-amber-700",
  CONFIRMED: "bg-blue-100 text-blue-950 border-blue-700",
  COMPLETED: "bg-green-100 text-green-950 border-green-700",
  CANCELLED: "bg-zinc-200 text-zinc-700 border-zinc-500",
};

const paymentLabels = {
  PENDING: "Payment pending",
  AUTHORIZED: "Payment authorized",
  RELEASED: "Payment released",
  FAILED: "Payment needs attention",
  REFUNDED: "Payment cancelled",
  NOT_REQUIRED: "No payment required",
};

export default function BookingSessionCard({
  booking,
  otherPersonName,
  viewerRole,
  interactive = false,
  canReview = false,
}: BookingSessionCardProps) {
  const price = booking.price ?? 0;
  const canCancel = interactive && ["PENDING", "CONFIRMED"].includes(booking.status);
  const canComplete =
    interactive &&
    viewerRole === "PROVIDER" &&
    booking.status === "CONFIRMED" &&
    booking.scheduledAt !== null &&
    booking.scheduledAt <= new Date();

  return (
    <article className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700 flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-950 flex items-center justify-center shrink-0">
            <UserRound className="w-6 h-6 text-blue-800 dark:text-blue-300" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xl font-black text-zinc-950 dark:text-zinc-50">{otherPersonName}</h3>
            <p className="text-lg font-bold text-zinc-700 dark:text-zinc-300">{booking.topic ?? "Conversation"}</p>
          </div>
        </div>
        <span className={`self-start px-3 py-1 rounded-full text-sm font-extrabold border-2 ${statusStyles[booking.status]}`}>
          {booking.status.charAt(0) + booking.status.slice(1).toLowerCase()}
        </span>
      </div>

      {booking.scheduledAt && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-base font-semibold text-zinc-700 dark:text-zinc-300">
          <p className="flex items-center gap-2"><CalendarDays className="w-5 h-5 text-blue-800 dark:text-blue-300" aria-hidden="true" />{booking.scheduledAt.toLocaleDateString(undefined, { dateStyle: "full" })}</p>
          <p className="flex items-center gap-2"><Clock3 className="w-5 h-5 text-blue-800 dark:text-blue-300" aria-hidden="true" />{booking.scheduledAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}</p>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-3 border-t-2 border-zinc-200 dark:border-zinc-700">
        <p className="flex items-center gap-2 text-lg font-black text-zinc-950 dark:text-zinc-50">
          <CreditCard className="w-5 h-5 text-amber-700" aria-hidden="true" />
          {formatCurrency(price)}
          {viewerRole === "PROVIDER" && price > 0 && (
            <span className="text-sm font-bold text-zinc-500 dark:text-zinc-400">· You receive {formatCurrency(price * (1 - PLATFORM_COMMISSION_RATE))}</span>
          )}
        </p>
        <p className="text-sm font-extrabold text-zinc-500 dark:text-zinc-400">{paymentLabels[booking.paymentStatus]}</p>
      </div>

      <BookingActionButtons
        sessionId={booking.id}
        status={booking.status}
        canComplete={canComplete}
        canCancel={canCancel}
      />
      {canReview && <ReviewForm sessionId={booking.id} />}
    </article>
  );
}
