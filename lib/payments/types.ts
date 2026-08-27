export type PaymentProviderName = "PAYHERE" | "WEBXPAY" | "GENIE" | "MANUAL";

export type GatewayPaymentStatus = "SUCCEEDED" | "FAILED" | "PENDING" | "CANCELED";

export interface CreatePaymentInput {
  bookingId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  customer: {
    email: string;
    name: string;
    phone?: string | null;
  };
  description: string;
  returnUrl: string;
  cancelUrl: string;
  notifyUrl: string;
  metadata?: Record<string, string>;
}

export interface CreatePaymentResult {
  provider: PaymentProviderName;
  orderId: string;
  /** Full-page redirect when the gateway returns a URL. */
  redirectUrl?: string;
  /** Auto-submit HTML form checkout (PayHere). */
  formAction?: string;
  formFields?: Record<string, string>;
  externalId?: string;
}

export interface VerifyPaymentInput {
  /** Parsed notify / callback payload. */
  payload: Record<string, unknown>;
  headers?: Headers | Record<string, string | null>;
}

export interface VerifyPaymentResult {
  ok: boolean;
  orderId: string;
  externalId: string;
  amountCents: number;
  currency: string;
  status: GatewayPaymentStatus;
  eventId: string;
  raw: unknown;
}

export interface RefundPaymentInput {
  externalId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  reason?: string;
  idempotencyKey?: string;
}

export interface RefundPaymentResult {
  ok: boolean;
  refundId?: string;
  raw?: unknown;
  error?: string;
}

export interface GatewayTransaction {
  externalId: string;
  orderId?: string;
  status: GatewayPaymentStatus;
  amountCents: number;
  currency: string;
}

export interface PaymentGateway {
  readonly name: PaymentProviderName;
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult>;
  refundPayment(input: RefundPaymentInput): Promise<RefundPaymentResult>;
  getTransaction(externalId: string): Promise<GatewayTransaction | null>;
}

export class PaymentGatewayError extends Error {
  constructor(
    message: string,
    readonly code: "NOT_CONFIGURED" | "NOT_IMPLEMENTED" | "VERIFY_FAILED" | "REFUND_FAILED" | "CREATE_FAILED" = "CREATE_FAILED"
  ) {
    super(message);
    this.name = "PaymentGatewayError";
  }
}
