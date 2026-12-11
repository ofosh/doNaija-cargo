import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";

/**
 * The gateway seam for wallet top-ups — deliberately two-phase:
 *   1. initialize — open a pending transaction, return where to send the user.
 *   2. verify     — ask the gateway what actually happened to that reference.
 * Crediting is NEVER driven by what the client reports.
 *
 * verify() resolves to one of:
 *   { status: "success", reference, amountNgn, authorization? }
 *   { status: "pending" | "failed", reference, reason }
 */

const PAYSTACK_API = "https://api.paystack.co";
const KOBO = 100;

export class PaystackProvider {
  constructor(secretKey, callbackUrl) {
    this.secretKey = secretKey;
    this.callbackUrl = callbackUrl;
  }

  async call(path, init = {}) {
    const response = await fetch(`${PAYSTACK_API}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body) {
      throw new Error(body?.message ?? `Paystack ${path} failed with HTTP ${response.status}`);
    }
    return body;
  }

  async initialize({ userId, email, amountNgn, reference }) {
    const body = await this.call("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email,
        amount: Math.round(amountNgn * KOBO),
        currency: "NGN",
        reference,
        callback_url: this.callbackUrl,
        metadata: { userId },
      }),
    });
    if (!body.status || !body.data) throw new Error(body.message || "Paystack declined to initialize.");
    return { reference: body.data.reference, authorizationUrl: body.data.authorization_url };
  }

  async verify(reference) {
    const body = await this.call(`/transaction/verify/${encodeURIComponent(reference)}`);
    if (!body.status || !body.data) {
      return { status: "failed", reference, reason: body.message || "Unknown transaction." };
    }
    const { status, amount, currency, gateway_response: gatewayResponse } = body.data;
    if (status !== "success") {
      return {
        status: status === "ongoing" || status === "pending" ? "pending" : "failed",
        reference,
        reason: gatewayResponse ?? `Transaction status: ${status}`,
      };
    }
    if (currency !== "NGN") return { status: "failed", reference, reason: `Unexpected currency ${currency}.` };

    const auth = body.data.authorization;
    const authorization =
      auth?.authorization_code && auth.last4
        ? {
            authorizationCode: auth.authorization_code,
            last4: auth.last4,
            brand: auth.card_type ?? "card",
            expMonth: auth.exp_month ?? "",
            expYear: auth.exp_year ?? "",
            ...(auth.bank ? { bank: auth.bank } : {}),
            reusable: auth.reusable === true,
          }
        : undefined;

    return { status: "success", reference, amountNgn: amount / KOBO, authorization };
  }

  /** Returns the reference for a validly-signed charge.success event, else null. */
  parseWebhook(rawBody, signature) {
    if (!signature || !Buffer.isBuffer(rawBody)) return null;
    const expected = createHmac("sha512", this.secretKey).update(rawBody).digest("hex");
    const given = Buffer.from(signature, "utf8");
    const mine = Buffer.from(expected, "utf8");
    if (given.length !== mine.length || !timingSafeEqual(given, mine)) return null;

    let event;
    try {
      event = JSON.parse(rawBody.toString("utf8"));
    } catch {
      return null;
    }
    if (event.event !== "charge.success") return null;
    return event.data?.reference ?? null;
  }
}

/**
 * Local development without Paystack keys. Sends the browser to the client's
 * own /payment/complete page and reports every payment as successful for the
 * amount recorded against the reference. Never selected in production.
 */
export class MockProvider {
  async initialize({ reference }) {
    return {
      reference,
      authorizationUrl: `${config.clientUrl}/payment/complete?reference=${encodeURIComponent(reference)}&mock=1`,
    };
  }

  async verify(reference) {
    // amountNgn 0 = "use the amount stored on the top-up record".
    return { status: "success", reference, amountNgn: 0 };
  }

  parseWebhook() {
    return null;
  }
}

let provider = null;

export function getPaymentProvider() {
  if (provider) return provider;
  if (config.paystackSecret) {
    provider = new PaystackProvider(config.paystackSecret, config.paystackCallbackUrl);
  } else {
    if (config.isProduction) throw new Error("PAYSTACK_SECRET_KEY must be set in production.");
    provider = new MockProvider();
  }
  return provider;
}
