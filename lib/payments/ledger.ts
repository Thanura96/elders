import type { PaymentProvider, PaymentTransactionStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { PaymentProviderName } from "@/lib/payments/types";

/**
 * Idempotent gateway ledger write. Prefer gatewayEventId for new events.
 * Returns whether this event was newly recorded.
 */
export async function recordPaymentEvent(input: {
  gatewayEventId: string;
  bookingId?: string | null;
  provider?: PaymentProviderName | PaymentProvider;
  orderId?: string | null;
  externalId?: string | null;
  refundExternalId?: string | null;
  amountCents: number;
  currency: string;
  status: PaymentTransactionStatus;
  rawType: string;
}): Promise<{ created: boolean }> {
  const gatewayEventId = input.gatewayEventId.trim();
  if (!gatewayEventId) {
    throw new Error("Payment gateway events require a non-empty idempotency key.");
  }

  try {
    await prisma.paymentTransaction.create({
      data: {
        gatewayEventId,
        bookingId: input.bookingId ?? undefined,
        provider: (input.provider ?? "PAYHERE") as PaymentProvider,
        orderId: input.orderId ?? undefined,
        externalId: input.externalId ?? undefined,
        refundExternalId: input.refundExternalId ?? undefined,
        amountCents: input.amountCents,
        currency: input.currency.toLowerCase(),
        status: input.status,
        rawType: input.rawType,
      },
    });
    return { created: true };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return { created: false };
    }
    throw error;
  }
}

export async function appendPaymentTransaction(
  data: Prisma.PaymentTransactionCreateInput
) {
  return prisma.paymentTransaction.create({ data });
}

/** Build a stable merchant order id for a booking checkout attempt. */
export function buildPaymentOrderId(bookingId: string, attempt = 0) {
  const suffix = attempt > 0 ? `-r${attempt}` : "";
  return `CON-${bookingId}${suffix}`.slice(0, 64);
}
