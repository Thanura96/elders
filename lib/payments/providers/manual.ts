import type {
  CreatePaymentInput,
  CreatePaymentResult,
  GatewayTransaction,
  PaymentGateway,
  RefundPaymentInput,
  RefundPaymentResult,
  VerifyPaymentInput,
  VerifyPaymentResult,
} from "@/lib/payments/types";
import { PaymentGatewayError } from "@/lib/payments/types";

/**
 * Manual / offline payment provider.
 * Creates a pending checkout that an admin must confirm — no redirect gateway.
 */
export class ManualGateway implements PaymentGateway {
  readonly name = "MANUAL" as const;

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    return {
      provider: "MANUAL",
      orderId: input.orderId,
      redirectUrl: input.returnUrl,
    };
  }

  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
    const payload = input.payload;
    const orderId = String(payload.order_id ?? "");
    const externalId = String(payload.payment_id ?? `manual-${orderId}`);
    const amountCents = Number(payload.amount_cents ?? 0);
    const currency = String(payload.currency ?? "lkr").toLowerCase();
    const ok = Boolean(payload.confirmed === true || payload.status_code === "2");
    return {
      ok,
      orderId,
      externalId,
      amountCents,
      currency,
      status: ok ? "SUCCEEDED" : "FAILED",
      eventId: `manual:${externalId}`,
      raw: payload,
    };
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentResult> {
    return {
      ok: true,
      refundId: `manual-refund-${input.orderId}`,
      raw: { note: "Manual refund recorded; settle offline." },
    };
  }

  async getTransaction(externalId: string): Promise<GatewayTransaction | null> {
    if (!externalId) return null;
    throw new PaymentGatewayError("Manual getTransaction is not available.", "NOT_IMPLEMENTED");
  }
}
