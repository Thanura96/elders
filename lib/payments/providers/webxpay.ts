import type {
  CreatePaymentResult,
  GatewayTransaction,
  PaymentGateway,
  RefundPaymentResult,
  VerifyPaymentResult,
} from "@/lib/payments/types";
import { PaymentGatewayError } from "@/lib/payments/types";

/** Placeholder for future WebXPay integration. */
export class WebXPayGateway implements PaymentGateway {
  readonly name = "WEBXPAY" as const;

  async createPayment(): Promise<CreatePaymentResult> {
    throw new PaymentGatewayError("WebXPay is not implemented yet.", "NOT_IMPLEMENTED");
  }

  async verifyPayment(): Promise<VerifyPaymentResult> {
    throw new PaymentGatewayError("WebXPay is not implemented yet.", "NOT_IMPLEMENTED");
  }

  async refundPayment(): Promise<RefundPaymentResult> {
    return { ok: false, error: "WebXPay is not implemented yet." };
  }

  async getTransaction(): Promise<GatewayTransaction | null> {
    return null;
  }
}
