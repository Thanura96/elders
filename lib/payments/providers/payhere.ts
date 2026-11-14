import { createHash } from "crypto";
import {
  centsToGatewayAmount,
  gatewayAmountToCents,
} from "@/lib/money";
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

function payhereCheckoutUrl() {
  const mode = (process.env.PAYHERE_MODE ?? "sandbox").toLowerCase();
  return mode === "live"
    ? "https://www.payhere.lk/pay/checkout"
    : "https://sandbox.payhere.lk/pay/checkout";
}

function requirePayHereConfig() {
  const merchantId = process.env.PAYHERE_MERCHANT_ID?.trim();
  const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET?.trim();
  if (!merchantId || !merchantSecret) {
    throw new PaymentGatewayError(
      "PayHere is not configured. Add PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET.",
      "NOT_CONFIGURED"
    );
  }
  return { merchantId, merchantSecret };
}

function md5Upper(value: string) {
  return createHash("md5").update(value).digest("hex").toUpperCase();
}

/** PayHere checkout hash: MD5(merchant_id + order_id + amount + currency + MD5(secret)). */
export function payhereCheckoutHash(input: {
  merchantId: string;
  orderId: string;
  amount: string;
  currency: string;
  merchantSecret: string;
}) {
  const secretHash = md5Upper(input.merchantSecret);
  return md5Upper(
    `${input.merchantId}${input.orderId}${input.amount}${input.currency.toUpperCase()}${secretHash}`
  );
}

/** PayHere notify signature verification. */
export function payhereNotifyHash(input: {
  merchantId: string;
  orderId: string;
  amount: string;
  currency: string;
  statusCode: string;
  merchantSecret: string;
}) {
  const secretHash = md5Upper(input.merchantSecret);
  return md5Upper(
    `${input.merchantId}${input.orderId}${input.amount}${input.currency.toUpperCase()}${input.statusCode}${secretHash}`
  );
}

function asString(value: unknown) {
  if (value == null) return "";
  return String(value);
}

export class PayHereGateway implements PaymentGateway {
  readonly name = "PAYHERE" as const;

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const { merchantId, merchantSecret } = requirePayHereConfig();
    const currency = input.currency.toUpperCase();
    if (currency !== "LKR") {
      throw new PaymentGatewayError(
        `PayHere checkout requires LKR (received ${currency}).`,
        "CREATE_FAILED"
      );
    }
    const amount = centsToGatewayAmount(input.amountCents);
    const hash = payhereCheckoutHash({
      merchantId,
      orderId: input.orderId,
      amount,
      currency,
      merchantSecret,
    });

    const formFields: Record<string, string> = {
      merchant_id: merchantId,
      return_url: input.returnUrl,
      cancel_url: input.cancelUrl,
      notify_url: input.notifyUrl,
      order_id: input.orderId,
      items: input.description.slice(0, 255),
      currency,
      amount,
      first_name: input.customer.name.split(/\s+/)[0] || "Member",
      last_name: input.customer.name.split(/\s+/).slice(1).join(" ") || "Connected",
      email: input.customer.email,
      phone: input.customer.phone || "0000000000",
      address: "Connected",
      city: "Colombo",
      country: "Sri Lanka",
      hash,
      custom_1: input.bookingId,
      custom_2: input.metadata?.bookingReference ?? "",
    };

    return {
      provider: "PAYHERE",
      orderId: input.orderId,
      formAction: payhereCheckoutUrl(),
      formFields,
    };
  }

  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
    const { merchantId, merchantSecret } = requirePayHereConfig();
    const payload = input.payload;
    const orderId = asString(payload.order_id);
    const paymentId = asString(payload.payment_id);
    const amount = asString(payload.payhere_amount);
    const currency = asString(payload.payhere_currency || "LKR").toUpperCase();
    const statusCode = asString(payload.status_code);
    const receivedHash = asString(payload.md5sig).toUpperCase();

    const expected = payhereNotifyHash({
      merchantId,
      orderId,
      amount,
      currency,
      statusCode,
      merchantSecret,
    });

    if (!orderId || !receivedHash || receivedHash !== expected) {
      return {
        ok: false,
        orderId,
        externalId: paymentId,
        amountCents: 0,
        currency: currency.toLowerCase(),
        status: "FAILED",
        eventId: paymentId ? `payhere:${paymentId}:${statusCode}` : `payhere:invalid:${Date.now()}`,
        raw: payload,
      };
    }

    let amountCents = 0;
    try {
      amountCents = gatewayAmountToCents(amount);
    } catch {
      amountCents = 0;
    }

    let status: VerifyPaymentResult["status"] = "FAILED";
    if (statusCode === "2") status = "SUCCEEDED";
    else if (statusCode === "0") status = "PENDING";
    else if (statusCode === "-1") status = "CANCELED";
    else status = "FAILED";

    return {
      ok: status === "SUCCEEDED",
      orderId,
      externalId: paymentId,
      amountCents,
      currency: currency.toLowerCase(),
      status,
      // payment_id is supplied by PayHere for completed payments. Scope the
      // fallback to order_id as well, so a malformed-but-signed callback never
      // shares an idempotency key with another booking.
      eventId: `payhere:${paymentId || `order:${orderId}`}:${statusCode}`,
      raw: payload,
    };
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentResult> {
    const appId = process.env.PAYHERE_APP_ID?.trim();
    const appSecret = process.env.PAYHERE_APP_SECRET?.trim();
    if (!appId || !appSecret) {
      return {
        ok: false,
        error:
          "PayHere refund API is not configured. Add PAYHERE_APP_ID and PAYHERE_APP_SECRET, or process the refund in the PayHere dashboard and mark it manually.",
      };
    }

    const mode = (process.env.PAYHERE_MODE ?? "sandbox").toLowerCase();
    const tokenUrl =
      mode === "live"
        ? "https://www.payhere.lk/merchant/v1/oauth/token"
        : "https://sandbox.payhere.lk/merchant/v1/oauth/token";
    const refundUrl =
      mode === "live"
        ? "https://www.payhere.lk/merchant/v1/payment/refund"
        : "https://sandbox.payhere.lk/merchant/v1/payment/refund";

    try {
      const basic = Buffer.from(`${appId}:${appSecret}`).toString("base64");
      const tokenRes = await fetch(tokenUrl, {
        method: "POST",
        headers: {
          Authorization: `Basic ${basic}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "grant_type=client_credentials",
      });
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        return { ok: false, error: "Unable to authenticate with PayHere refund API.", raw: tokenJson };
      }

      const refundRes = await fetch(refundUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          payment_id: Number(input.externalId) || input.externalId,
          description: input.reason ?? "Connected booking cancellation",
        }),
      });
      const refundJson = (await refundRes.json()) as {
        status?: number;
        msg?: string;
        data?: string;
      };
      if (!refundRes.ok || refundJson.status !== 1) {
        return {
          ok: false,
          error: refundJson.msg ?? "PayHere refund failed.",
          raw: refundJson,
        };
      }
      return {
        ok: true,
        refundId: asString(refundJson.data) || `payhere-refund-${input.orderId}`,
        raw: refundJson,
      };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "PayHere refund failed.",
      };
    }
  }

  async getTransaction(externalId: string): Promise<GatewayTransaction | null> {
    if (!externalId) return null;
    return {
      externalId,
      status: "PENDING",
      amountCents: 0,
      currency: "lkr",
    };
  }
}

export function isPayHereConfigured() {
  return Boolean(
    process.env.PAYHERE_MERCHANT_ID?.trim() && process.env.PAYHERE_MERCHANT_SECRET?.trim()
  );
}
