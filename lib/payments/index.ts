import type { PaymentGateway, PaymentProviderName } from "@/lib/payments/types";
import { PaymentGatewayError } from "@/lib/payments/types";
import { PayHereGateway, isPayHereConfigured } from "@/lib/payments/providers/payhere";
import { WebXPayGateway } from "@/lib/payments/providers/webxpay";
import { GenieGateway } from "@/lib/payments/providers/genie";
import { ManualGateway } from "@/lib/payments/providers/manual";

export type { PaymentGateway, PaymentProviderName } from "@/lib/payments/types";
export { PaymentGatewayError } from "@/lib/payments/types";
export { isPayHereConfigured } from "@/lib/payments/providers/payhere";
export {
  recordPaymentEvent,
  appendPaymentTransaction,
  buildPaymentOrderId,
} from "@/lib/payments/ledger";
/** @deprecated Prefer recordPaymentEvent */
export { recordPaymentEvent as recordStripeEvent } from "@/lib/payments/ledger";

const DEFAULT_PROVIDER: PaymentProviderName = "PAYHERE";

export function getConfiguredPaymentProvider(): PaymentProviderName {
  const raw = (process.env.PAYMENT_PROVIDER ?? DEFAULT_PROVIDER).toUpperCase();
  if (raw === "PAYHERE" || raw === "WEBXPAY" || raw === "GENIE" || raw === "MANUAL") {
    return raw;
  }
  return DEFAULT_PROVIDER;
}

export function isPaymentConfigured(provider = getConfiguredPaymentProvider()) {
  switch (provider) {
    case "PAYHERE":
      return isPayHereConfigured();
    case "MANUAL":
      return true;
    case "WEBXPAY":
    case "GENIE":
      return false;
    default:
      return false;
  }
}

export function getPaymentGateway(provider = getConfiguredPaymentProvider()): PaymentGateway {
  switch (provider) {
    case "PAYHERE":
      return new PayHereGateway();
    case "WEBXPAY":
      return new WebXPayGateway();
    case "GENIE":
      return new GenieGateway();
    case "MANUAL":
      return new ManualGateway();
    default:
      throw new PaymentGatewayError(`Unknown payment provider: ${provider}`, "NOT_CONFIGURED");
  }
}
