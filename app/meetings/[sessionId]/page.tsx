import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { CalendarDays, MapPin, Shield } from "lucide-react";
import Button from "@/components/ui/button";
import { formatCents, BOOKING_CURRENCY } from "@/lib/money";
import BookingActionButtons from "@/components/booking/BookingActionButtons";
import ReviewForm from "@/components/booking/ReviewForm";
import ReportUserButton from "@/components/moderation/ReportUserButton";
import StatusBadge from "@/components/ui/StatusBadge";
import BookingMessageThread from "@/components/booking/BookingMessageThread";

interface MeetingDetailsPageProps { params: Promise<{ sessionId: string }> }
const CONFIRMED_STATUSES = new Set(["CONFIRMED", "PAID", "COMPLETED", "REFUND_PENDING", "REFUNDED", "NO_SHOW", "DISPUTED"]);

export default async function MeetingDetailsPage({ params }: MeetingDetailsPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { sessionId } = await params;
  const booking = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!booking) notFound();
  const viewer = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, role: true, accountStatus: true } });
  if (!viewer || viewer.accountStatus !== "ACTIVE") redirect("/login");
  const isParticipant = viewer.id === booking.memberId || viewer.id === booking.providerId;
  const isAdmin = viewer.role === "ADMIN";
  if (!isParticipant && !isAdmin) notFound();
  const canSeePrivate = isAdmin || (CONFIRMED_STATUSES.has(booking.status) && ["AUTHORIZED", "RELEASED", "PAID", "REFUNDED", "PARTIALLY_REFUNDED"].includes(booking.paymentStatus));

  const [member, provider, location, reviews] = await Promise.all([
    prisma.user.findUnique({ where: { id: booking.memberId }, select: { id: true, name: true, image: true, contactPhone: true, contactWhatsApp: true, email: true } }),
    prisma.user.findUnique({ where: { id: booking.providerId }, select: { id: true, name: true, image: true, contactPhone: true, contactWhatsApp: true, email: true } }),
    booking.meetingLocationId ? prisma.meetingLocation.findUnique({ where: { id: booking.meetingLocationId } }) : Promise.resolve(null),
    prisma.review.findMany({ where: { sessionId: booking.id }, select: { reviewerId: true } }),
  ]);
  if (!member || !provider) notFound();
  const bookingMessages = canSeePrivate && isParticipant
    ? await prisma.bookingMessage.findMany({
        where: { sessionId: booking.id },
        orderBy: { createdAt: "asc" },
        take: 100,
        select: { id: true, senderId: true, body: true, createdAt: true },
      })
    : [];
  const other = viewer.id === booking.memberId ? provider : member;
  const viewerRole = viewer.id === booking.providerId ? "PROVIDER" : "MEMBER" as const;
  const canReview = booking.status === "COMPLETED" && isParticipant && !reviews.some((review) => review.reviewerId === viewer.id) && !isAdmin;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-7 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Meeting Details</p>
        <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">{booking.meetingRef}</h1><StatusBadge status={booking.status} /></div>
        <p className="text-base leading-6 text-zinc-600">Your payment is <span className="font-semibold text-zinc-800">{booking.paymentStatus.replaceAll("_", " ").toLowerCase()}</span>. Keep this reference handy if you need support.</p>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-4"><div><p className="text-sm font-bold text-zinc-500">Meeting with</p><p className="mt-1 text-xl font-extrabold text-zinc-900">{other.name}</p></div><p className="rounded-full bg-[#e5f1ef] px-3 py-1 text-sm font-bold text-[#174b51]">Physical meeting</p></div>
        <dl className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-[#f8f7f4] px-4 text-base">
          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between"><dt className="font-semibold text-zinc-600">Topic</dt><dd className="font-bold text-zinc-900">{booking.topic ?? "—"}</dd></div>
          <div className="flex gap-2 py-3"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#1d5c63]" aria-hidden="true" /><div className="flex flex-1 flex-col gap-1 sm:flex-row sm:justify-between"><dt className="font-semibold text-zinc-600">Date & time</dt><dd className="font-bold text-zinc-900 sm:text-right">{booking.scheduledAt?.toLocaleString() ?? "—"}{booking.durationMinutes ? ` · ${booking.durationMinutes} min` : ""}</dd></div></div>
          {(booking.totalAmountCents ?? booking.priceCents) && <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between"><dt className="font-semibold text-zinc-600">Total paid</dt><dd className="font-bold text-zinc-900">{formatCents(booking.totalAmountCents ?? booking.priceCents ?? 0, booking.currency || BOOKING_CURRENCY)}</dd></div>}
        </dl>
      </section>

      {canSeePrivate ? (
        <section className="flex flex-col gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-5 sm:p-6">
          <h2 className="text-xl font-extrabold text-emerald-950">Confirmed meeting information</h2>
          {location && <p className="flex gap-2 text-base font-semibold text-emerald-950"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span>{location.name}<br />{location.address}, {location.city}</span></p>}
          {booking.meetingDetails && <p className="whitespace-pre-wrap text-base leading-6 text-emerald-950">{booking.meetingDetails}</p>}
          <div className="grid gap-2 border-t border-emerald-300 pt-3 text-base font-semibold text-emerald-950"><p className="font-extrabold">Contact (share carefully)</p>{other.contactPhone && <p>Phone: {other.contactPhone}</p>}{other.contactWhatsApp && <p>WhatsApp: {other.contactWhatsApp}</p>}{isAdmin && <p>Email: {other.email}</p>}{!other.contactPhone && !other.contactWhatsApp && <p>No private phone/WhatsApp on file. Coordinate via Connected notifications.</p>}</div>
        </section>
      ) : (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5 sm:p-6"><h2 className="text-xl font-extrabold text-amber-950">Private details locked</h2><p className="mt-2 text-base leading-6 text-amber-950">Venue address and contact information appear after payment is confirmed.</p>{["PENDING", "PENDING_PAYMENT"].includes(booking.status) && viewer.id === booking.memberId && <Button href={`/payments/${booking.id}`} className="mt-4" size="lg">Complete payment</Button>}</section>
      )}

      {canSeePrivate && isParticipant && <BookingMessageThread sessionId={booking.id} viewerId={viewer.id} initialMessages={bookingMessages.map((message) => ({ id: message.id, senderId: message.senderId, senderName: message.senderId === member.id ? member.name : provider.name, body: message.body, createdAt: message.createdAt.toISOString() }))} />}

      <section className="flex gap-3 rounded-2xl border border-[#c8dfdc] bg-[#e5f1ef] p-5"><Shield className="h-6 w-6 shrink-0 text-[#174b51]" aria-hidden="true" /><div><h2 className="text-xl font-extrabold text-zinc-900">Meeting Safety Tips</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-zinc-700"><li>Meet in the approved public location.</li><li>Let someone you trust know where you are going.</li><li>Do not share home addresses or banking details.</li><li>Leave if you feel unsafe — cancel and report in Connected.</li></ul></div></section>

      {isParticipant && <div className="flex flex-col flex-wrap gap-3 sm:flex-row"><BookingActionButtons sessionId={booking.id} status={booking.status} paymentStatus={booking.paymentStatus} scheduledAt={booking.scheduledAt} endsAt={booking.endsAt} durationMinutes={booking.durationMinutes} viewerRole={viewerRole} /><ReportUserButton sessionId={booking.id} reportedUserId={other.id} reportedUserName={other.name} /><Button href="/dashboard" variant="outline">Back to dashboard</Button></div>}
      {canReview && <ReviewForm sessionId={booking.id} otherPersonName={other.name} />}
      {isAdmin && <p className="text-sm font-semibold text-zinc-500">Viewing as admin. <Link href="/admin/sessions" className="underline">Admin meetings</Link></p>}
    </main>
  );
}
