import type {
  CreatePaymentResult,
  GatewayTransaction,
  PaymentGateway,
  RefundPaymentResult,
  VerifyPaymentResult,
} from "@/lib/payments/types";
import { PaymentGatewayError } from "@/lib/payments/types";

/** Placeholder for future Dialog Genie integration. */
export class GenieGateway implements PaymentGateway {
  readonly name = "GENIE" as const;

  async createPayment(): Promise<CreatePaymentResult> {
    throw new PaymentGatewayError("Genie is not implemented yet.", "NOT_IMPLEMENTED");
  }

  async verifyPayment(): Promise<VerifyPaymentResult> {
    throw new PaymentGatewayError("Genie is not implemented yet.", "NOT_IMPLEMENTED");
  }

  async refundPayment(): Promise<RefundPaymentResult> {
    return { ok: false, error: "Genie is not implemented yet." };
  }

  async getTransaction(): Promise<GatewayTransaction | null> {
    return null;
  }
}
