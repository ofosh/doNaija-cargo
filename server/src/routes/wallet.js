import { Router } from "express";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { PaymentMethod, User, WalletTopup } from "../models/index.js";
import { requireAuth } from "../middleware/auth.js";
import { badRequest, forbidden, HttpError, isNonEmptyString, notFound, unavailable } from "../lib/errors.js";
import { getPaymentProvider } from "../payments/index.js";
import { emitToUser } from "../lib/realtime.js";

export const walletRouter = Router();

const MIN_TOPUP_NGN = 100;
const MAX_TOPUP_NGN = 1_000_000;

/**
 * Credit a verified top-up exactly once. Paystack retries webhooks and the
 * app also verifies when the browser returns — both can land together. The
 * `credited` flag flips false→true in one conditional update, so only one
 * caller ever wins the right to add to the balance.
 */
async function creditVerifiedTopUp(reference) {
  const claimed = await WalletTopup.findOneAndUpdate(
    { _id: reference, credited: false, verifiedAmountNgn: { $gt: 0 } },
    { credited: true, status: "success", creditedAt: new Date() },
    { new: true },
  );

  if (!claimed) {
    const topup = await WalletTopup.findById(reference).lean();
    if (!topup) throw notFound(`Unknown top-up reference ${reference}.`);
    const user = await User.findById(topup.owner).select("wallet").lean();
    return { balance: user?.wallet?.balance ?? 0, alreadyCredited: true };
  }

  // Credit what the GATEWAY confirmed, not what was requested.
  const user = await User.findByIdAndUpdate(
    claimed.owner,
    { $inc: { "wallet.balance": claimed.verifiedAmountNgn } },
    { new: true },
  );
  emitToUser(claimed.owner, "wallet");
  return { balance: user.wallet.balance, alreadyCredited: false };
}

/** Ask the gateway what happened, record it, then credit. */
async function verifyAndCredit(reference) {
  const topup = await WalletTopup.findById(reference);
  if (!topup) throw notFound(`Unknown top-up reference ${reference}.`);

  if (topup.credited) {
    const user = await User.findById(topup.owner).select("wallet").lean();
    return { balance: user?.wallet?.balance ?? 0, alreadyCredited: true };
  }

  const result = await getPaymentProvider().verify(reference);

  if (result.status !== "success") {
    topup.status = result.status;
    topup.failureReason = result.reason;
    await topup.save();
    throw new HttpError(result.status === "pending" ? 503 : 402, result.reason, result.status === "pending" ? "unavailable" : "aborted");
  }

  // The mock provider reports 0 — fall back to the amount we recorded.
  const verifiedAmountNgn = result.amountNgn > 0 ? result.amountNgn : topup.amountNgn;
  await WalletTopup.updateOne({ _id: reference, credited: false }, { verifiedAmountNgn, verifiedAt: new Date() });

  // Save the reusable card token (never a card number).
  if (result.authorization?.reusable) {
    const { authorizationCode, last4, brand, expMonth, expYear, bank, reusable } = result.authorization;
    await PaymentMethod.findOneAndUpdate(
      { owner: topup.owner, authorizationCode },
      { $set: { last4, brand, expMonth, expYear, bank, reusable, lastUsedAt: new Date() } },
      { upsert: true },
    )
      .then(() => emitToUser(topup.owner, "paymentMethods"))
      .catch((error) => console.warn("Could not save payment method", error));
  }

  return creditVerifiedTopUp(reference);
}

// ---------------------------------------------------------------------------

walletRouter.get("/", requireAuth, async (req, res) => {
  const user = await User.findById(req.user._id).select("wallet").lean();
  res.json({ wallet: user?.wallet ?? null });
});

/** Step 1: open a transaction with the gateway. */
walletRouter.post("/topups", requireAuth, async (req, res) => {
  const amount = req.body?.amount;
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    throw badRequest("amount must be a positive number.");
  }
  if (amount < MIN_TOPUP_NGN || amount > MAX_TOPUP_NGN) {
    throw badRequest(`amount must be between ₦${MIN_TOPUP_NGN.toLocaleString()} and ₦${MAX_TOPUP_NGN.toLocaleString()}.`);
  }

  const reference = `DNC-${Date.now()}-${randomUUID().slice(0, 8)}`;
  // Record intent BEFORE contacting the gateway, so a fast webhook still finds it.
  await WalletTopup.create({ _id: reference, owner: req.user._id, amountNgn: amount });

  try {
    const init = await getPaymentProvider().initialize({
      userId: String(req.user._id),
      email: req.user.email,
      amountNgn: amount,
      reference,
    });
    res.status(201).json({ reference: init.reference, authorizationUrl: init.authorizationUrl });
  } catch (error) {
    await WalletTopup.updateOne(
      { _id: reference },
      { status: "failed", failureReason: error instanceof Error ? error.message : "Gateway error." },
    );
    throw unavailable("Could not reach the payment gateway. Please try again.");
  }
});

/** Step 2: called when the user comes back from checkout. */
walletRouter.post("/topups/:reference/verify", requireAuth, async (req, res) => {
  const { reference } = req.params;
  if (!isNonEmptyString(reference)) throw badRequest("reference is required.");
  const topup = await WalletTopup.findById(reference).lean();
  if (!topup) throw notFound("Unknown reference.");
  // A reference is not a capability: confirm it belongs to the caller.
  if (String(topup.owner) !== String(req.user._id)) throw forbidden("That top-up belongs to another account.");

  const { balance } = await verifyAndCredit(reference);
  res.json({ balance, reference });
});

/**
 * Paystack webhook — the authoritative credit path. Authenticated by HMAC
 * signature over the RAW body (mounted with express.raw in index.js).
 */
walletRouter.post("/paystack-webhook", async (req, res) => {
  const reference = getPaymentProvider().parseWebhook(req.body, req.get("x-paystack-signature"));
  if (!reference) return res.status(200).send("ignored");

  try {
    await verifyAndCredit(reference);
    res.status(200).send("ok");
  } catch (error) {
    // 200 for permanent failures so Paystack stops retrying; 500 for transient ones.
    if (error instanceof HttpError && ["not-found", "aborted"].includes(error.code)) {
      return res.status(200).send("ignored");
    }
    console.error(`Webhook crediting failed for ${reference}`, error);
    res.status(500).send("error");
  }
});

// --- Saved cards -----------------------------------------------------------

walletRouter.get("/payment-methods", requireAuth, async (req, res) => {
  const methods = await PaymentMethod.find({ owner: req.user._id }).sort({ lastUsedAt: -1 });
  res.json({ methods });
});

walletRouter.delete("/payment-methods/:id", requireAuth, async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) {
    await PaymentMethod.deleteOne({ _id: req.params.id, owner: req.user._id });
    emitToUser(req.user._id, "paymentMethods");
  }
  res.json({ ok: true });
});
