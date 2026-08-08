import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import PaymentForm from "@/components/payment/PaymentForm";
import Button from "@/components/ui/button";
import { formatCurrency } from "@/lib/stripe";
import { hasCapability } from "@/lib/capabilities";

interface PaymentPageProps {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ payment?: string }>;
}

export default async function PaymentPage({ params, searchParams }: PaymentPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!hasCapability(session.user, "MEMBER") && session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const { sessionId } = await params;
  const { payment } = await searchParams;
  const booking = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!booking || !booking.scheduledAt || booking.memberId !== session.user.id) notFound();

  const provider = await prisma.user.findUnique({
    where: { id: booking.providerId },
    select: { name: true },
  });
  const amount = booking.price ?? 0;

  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-10 flex flex-col gap-7">
      <div className="flex flex-col gap-2 text-left">
        <p className="text-lg font-extrabold text-amber-800 dark:text-amber-300">STEP 2 OF 2</p>
        <h1 className="text-4xl sm:text-5xl font-black text-blue-900 dark:text-blue-400">Secure payment</h1>
        <p className="text-xl font-bold text-zinc-600 dark:text-zinc-400">
            Authorize payment for your meeting with {provider?.name ?? "your provider"}.
        </p>
      </div>

      <section className="p-7 rounded-3xl bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700 flex flex-col gap-6">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-lg">
          <div><dt className="font-bold text-zinc-500">Topic</dt><dd className="font-black text-zinc-950 dark:text-zinc-50">{booking.topic}</dd></div>
          <div><dt className="font-bold text-zinc-500">When</dt><dd className="font-black text-zinc-950 dark:text-zinc-50">{booking.scheduledAt.toLocaleString()}</dd></div>
          <div><dt className="font-bold text-zinc-500">Session total</dt><dd className="font-black text-2xl text-zinc-950 dark:text-zinc-50">{formatCurrency(amount)}</dd></div>
          <div><dt className="font-bold text-zinc-500">Payment timing</dt><dd className="font-black text-zinc-950 dark:text-zinc-50">Released after completion</dd></div>
        </dl>

        {booking.status === "PENDING" ? (
          <PaymentForm sessionId={booking.id} amountLabel={formatCurrency(amount)} />
        ) : (
          <div className="p-5 rounded-2xl border-2 border-blue-700 bg-blue-50 dark:bg-blue-950/30">
            <p className="text-xl font-black text-blue-950 dark:text-blue-100">
              {booking.status === "CONFIRMED"
                ? "Your payment is authorized and the booking is confirmed."
                : "This booking is no longer awaiting payment."}
            </p>
            {payment === "returning" && <p className="text-lg font-semibold mt-2">Your payment provider has returned you to Connected.</p>}
            <Button href="/dashboard" size="md" className="mt-4">View my sessions</Button>
          </div>
        )}
      </section>
    </main>
  );
}
