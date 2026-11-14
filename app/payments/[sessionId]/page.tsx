import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import PaymentForm from "@/components/payment/PaymentForm";
import Button from "@/components/ui/button";
import { formatCents, BOOKING_CURRENCY } from "@/lib/money";
import { hasCapability } from "@/lib/capabilities";
import { CalendarDays, MapPin, ShieldCheck } from "lucide-react";
import StatusBadge from "@/components/ui/StatusBadge";
import PaymentConfirmationWaiter from "@/components/payment/PaymentConfirmationWaiter";

interface PaymentPageProps {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ payment?: string }>;
}

export default async function PaymentPage({ params, searchParams }: PaymentPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const actor = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true, capabilities: true } });
  if (!actor || (!hasCapability(actor, "MEMBER") && actor.role !== "ADMIN")) {
    redirect("/dashboard");
  }

  const { sessionId } = await params;
  const { payment } = await searchParams;
  const booking = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!booking || !booking.scheduledAt || booking.memberId !== session.user.id) notFound();

  const [provider, location] = await Promise.all([
    prisma.user.findUnique({ where: { id: booking.providerId }, select: { name: true } }),
    booking.meetingLocationId ? prisma.meetingLocation.findUnique({ where: { id: booking.meetingLocationId }, select: { name: true, city: true } }) : Promise.resolve(null),
  ]);

  const amountCents =
    booking.totalAmountCents ??
    booking.priceCents ??
    Math.round((booking.price ?? 0) * 100);
  const amountLabel = formatCents(amountCents, booking.currency || BOOKING_CURRENCY);
  const awaitingPayment = ["PENDING", "PENDING_PAYMENT"].includes(booking.status);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-7 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-3 text-left">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Secure checkout</p>
        <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">
          Secure payment
        </h1>
        <p className="text-lg leading-7 text-zinc-600 sm:text-xl">
          Review your meeting with {provider?.name ?? "your provider"}, then pay securely through PayHere.
        </p>
      </div>

      <section className="flex flex-col gap-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-bold text-zinc-500">Booking reference</p><p className="mt-1 font-extrabold text-zinc-900">{booking.meetingRef}</p></div><StatusBadge status={booking.status} /></div>
        <dl className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-[#f8f7f4] px-4">
          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between"><dt className="font-semibold text-zinc-600">Meeting with</dt><dd className="font-bold text-zinc-900">{provider?.name ?? "Provider"}</dd></div>
          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between"><dt className="font-semibold text-zinc-600">Topic</dt><dd className="font-bold text-zinc-900">{booking.topic ?? "Meeting"}</dd></div>
          <div className="flex gap-2 py-3"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#1d5c63]" aria-hidden="true" /><div className="flex flex-1 flex-col gap-1 sm:flex-row sm:justify-between"><dt className="font-semibold text-zinc-600">Date & time</dt><dd className="font-bold text-zinc-900 sm:text-right">{booking.scheduledAt.toLocaleString()}</dd></div></div>
          {location && <div className="flex gap-2 py-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1d5c63]" aria-hidden="true" /><div className="flex flex-1 flex-col gap-1 sm:flex-row sm:justify-between"><dt className="font-semibold text-zinc-600">Meeting location</dt><dd className="font-bold text-zinc-900 sm:text-right">{location.name}, {location.city}</dd></div></div>}
        </dl>
        <dl className="rounded-xl border border-[#c8dfdc] bg-[#e5f1ef] p-4 text-sm"><div className="flex justify-between gap-4"><dt className="text-zinc-700">Meeting fee</dt><dd className="font-semibold text-zinc-900">{formatCents(booking.priceCents ?? Math.round((booking.price ?? 0) * 100), booking.currency || BOOKING_CURRENCY)}</dd></div>{booking.platformFeeCents != null && <div className="mt-2 flex justify-between gap-4"><dt className="text-zinc-700">Connected fee</dt><dd className="font-semibold text-zinc-900">{formatCents(booking.platformFeeCents, booking.currency || BOOKING_CURRENCY)}</dd></div>}<div className="mt-3 flex justify-between gap-4 border-t border-[#b8d9d5] pt-3 text-lg"><dt className="font-extrabold text-zinc-900">Total</dt><dd className="font-extrabold text-[#174b51]">{amountLabel}</dd></div></dl>

        {awaitingPayment && payment === "returning" ? (
          <PaymentConfirmationWaiter />
        ) : awaitingPayment ? (
          <><PaymentForm sessionId={booking.id} amountLabel={amountLabel} /><p className="text-sm leading-6 text-zinc-600">To protect {provider?.name ?? "the provider"}&apos;s calendar, this time is released if payment is not verified within 20 minutes of reservation.</p></>
        ) : (
          <div className="rounded-xl border border-[#c8dfdc] bg-[#e5f1ef] p-5">
            <p className="text-xl font-extrabold text-zinc-900">
              {booking.status === "CONFIRMED"
                ? "Payment received and the booking is confirmed."
                : "This booking is no longer awaiting payment."}
            </p>
            {payment === "returning" && (
              <p className="text-lg font-semibold mt-2">
                If you just paid, confirmation may take a few seconds while PayHere notifies
                Connected.
              </p>
            )}
            {payment === "cancelled" && (
              <p className="text-lg font-semibold mt-2">
                Payment was cancelled. You can try again while this booking is still open.
              </p>
            )}
            <Button href={`/meetings/${booking.id}`} size="md" className="mt-4">
              View Meeting Details
            </Button>
          </div>
        )}
        <div className="flex gap-3 rounded-xl border border-stone-200 bg-[#f8f7f4] p-4 text-sm leading-6 text-zinc-700"><ShieldCheck className="h-5 w-5 shrink-0 text-[#1d5c63]" aria-hidden="true" /><p>Payment is securely processed through PayHere. Your booking is confirmed only after Connected receives verified payment confirmation.</p></div>
      </section>
    </main>
  );
}
